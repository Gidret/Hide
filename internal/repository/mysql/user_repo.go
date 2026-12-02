package mysql

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"time"

	"github.com/go-sql-driver/mysql"

	"hide-forum/internal/domain"
)

type UserRepo struct {
	db *sql.DB
}

func NewUserRepo(db *sql.DB) *UserRepo {
	return &UserRepo{db: db}
}

const selectUserColumns = `
	id, username, email, password_hash, display_name, role_badge,
	bio, location, website_url, avatar_url, banner_url,
	email_notifications, last_seen_at, created_at
`

type rowScanner interface {
	Scan(dest ...any) error
}

func scanUser(scanner rowScanner) (*domain.User, error) {
	var u domain.User
	err := scanner.Scan(
		&u.ID, &u.Username, &u.Email, &u.PasswordHash, &u.DisplayName, &u.RoleBadge,
		&u.Bio, &u.Location, &u.WebsiteURL, &u.AvatarURL, &u.BannerURL,
		&u.EmailNotifications, &u.LastSeenAt, &u.CreatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	u.ComputeOnline(time.Now().UTC())
	return &u, nil
}

func (r *UserRepo) Create(ctx context.Context, user *domain.User) error {
	const query = `
		INSERT INTO users (
			username, email, password_hash, display_name, role_badge,
			bio, location, website_url, avatar_url, banner_url, email_notifications
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`
	res, err := r.db.ExecContext(
		ctx, query,
		user.Username, user.Email, user.PasswordHash, user.DisplayName, user.RoleBadge,
		user.Bio, user.Location, user.WebsiteURL, user.AvatarURL, user.BannerURL, user.EmailNotifications,
	)
	if err != nil {
		if isDuplicateErr(err) {
			var myErr *mysql.MySQLError
			if errors.As(err, &myErr) && strings.Contains(myErr.Message, "email") {
				return domain.NewValidationError("email", "Пользователь с таким email уже зарегистрирован")
			}
			return domain.NewValidationError("username", "Этот никнейм уже занят")
		}
		return err
	}
	id, err := res.LastInsertId()
	if err != nil {
		return err
	}
	user.ID = uint64(id)
	created, err := r.GetByID(ctx, user.ID)
	if err == nil {
		*user = *created
	}
	return nil
}

func (r *UserRepo) GetByID(ctx context.Context, id uint64) (*domain.User, error) {
	row := r.db.QueryRowContext(ctx, `SELECT `+selectUserColumns+` FROM users WHERE id = ?`, id)
	return scanUser(row)
}

func (r *UserRepo) GetByEmail(ctx context.Context, email string) (*domain.User, error) {
	row := r.db.QueryRowContext(ctx, `SELECT `+selectUserColumns+` FROM users WHERE LOWER(email) = LOWER(?)`, email)
	return scanUser(row)
}

func (r *UserRepo) GetByUsername(ctx context.Context, username string) (*domain.User, error) {
	row := r.db.QueryRowContext(ctx, `SELECT `+selectUserColumns+` FROM users WHERE LOWER(username) = LOWER(?)`, username)
	return scanUser(row)
}

func (r *UserRepo) UpdateProfile(ctx context.Context, user *domain.User) error {
	const query = `
		UPDATE users
		SET display_name = ?, bio = ?, location = ?, website_url = ?, avatar_url = ?, banner_url = ?
		WHERE id = ?
	`
	_, err := r.db.ExecContext(
		ctx, query,
		user.DisplayName, user.Bio, user.Location, user.WebsiteURL, user.AvatarURL, user.BannerURL, user.ID,
	)
	return err
}

func (r *UserRepo) TouchLastSeen(ctx context.Context, userID uint64) error {
	_, err := r.db.ExecContext(ctx, `UPDATE users SET last_seen_at = NOW(3) WHERE id = ?`, userID)
	return err
}

func (r *UserRepo) ToggleFollow(ctx context.Context, followerID, followingID uint64) (bool, int, error) {
	var (
		nowFollowing bool
		count        int
	)
	err := withTx(ctx, r.db, func(tx *sql.Tx) error {
		var exists int
		err := tx.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM subscriptions WHERE follower_id = ? AND following_id = ? FOR UPDATE`,
			followerID, followingID,
		).Scan(&exists)
		if err != nil {
			return err
		}

		if exists > 0 {
			if _, err := tx.ExecContext(
				ctx,
				`DELETE FROM subscriptions WHERE follower_id = ? AND following_id = ?`,
				followerID, followingID,
			); err != nil {
				return err
			}
			nowFollowing = false
		} else {
			if _, err := tx.ExecContext(
				ctx,
				`INSERT INTO subscriptions (follower_id, following_id) VALUES (?, ?)`,
				followerID, followingID,
			); err != nil {
				return err
			}
			nowFollowing = true
		}

		return tx.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM subscriptions WHERE following_id = ?`,
			followingID,
		).Scan(&count)
	})
	return nowFollowing, count, err
}

func (r *UserRepo) ListFollowerIDs(ctx context.Context, userID uint64) ([]uint64, error) {
	rows, err := r.db.QueryContext(ctx, `SELECT follower_id FROM subscriptions WHERE following_id = ?`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var ids []uint64
	for rows.Next() {
		var id uint64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

func (r *UserRepo) GetProfile(ctx context.Context, targetUsername string, viewerID uint64) (*domain.ProfileResponse, error) {
	target, err := r.GetByUsername(ctx, targetUsername)
	if err != nil {
		return nil, err
	}
	// Never expose email publicly for other users.
	isOwn := viewerID != 0 && viewerID == target.ID
	if !isOwn {
		target.Email = ""
	}

	var stats domain.ProfileStats
	const statsQuery = `
		SELECT
			(SELECT COUNT(*) FROM threads WHERE author_id = ? AND status = 'published') AS posts_count,
			(SELECT COUNT(*) FROM subscriptions WHERE following_id = ?) AS followers_count,
			(SELECT COUNT(*) FROM subscriptions WHERE follower_id = ?) AS following_count,
			(SELECT COUNT(*) FROM thread_likes tl INNER JOIN threads t ON t.id = tl.thread_id WHERE tl.user_id = ? AND t.status = 'published') AS likes_given_count,
			(SELECT COALESCE(SUM(likes_count), 0) FROM threads WHERE author_id = ? AND status = 'published') AS likes_received_count,
			(SELECT COUNT(*) FROM thread_reposts tr INNER JOIN threads t ON t.id = tr.thread_id WHERE tr.user_id = ? AND t.status = 'published') AS reposts_given_count,
			(SELECT COALESCE(SUM(reposts_count), 0) FROM threads WHERE author_id = ? AND status = 'published') AS reposts_received_count
	`
	if err := r.db.QueryRowContext(
		ctx, statsQuery,
		target.ID, target.ID, target.ID, target.ID, target.ID, target.ID, target.ID,
	).Scan(
		&stats.PostsCount,
		&stats.FollowersCount,
		&stats.FollowingCount,
		&stats.LikesGivenCount,
		&stats.LikesReceivedCount,
		&stats.RepostsGivenCount,
		&stats.RepostsReceivedCount,
	); err != nil {
		return nil, err
	}

	var isFollowing bool
	if viewerID != 0 && !isOwn {
		var c int
		if err := r.db.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM subscriptions WHERE follower_id = ? AND following_id = ?`,
			viewerID, target.ID,
		).Scan(&c); err != nil {
			return nil, err
		}
		isFollowing = c > 0
	}

	posts, err := r.listProfilePosts(ctx, target.ID, viewerID, isOwn)
	if err != nil {
		return nil, err
	}
	followers, err := r.listPeople(ctx, target.ID, viewerID, true)
	if err != nil {
		return nil, err
	}
	following, err := r.listPeople(ctx, target.ID, viewerID, false)
	if err != nil {
		return nil, err
	}
	likes, err := r.listActivityThreads(ctx, target.ID, viewerID, "thread_likes")
	if err != nil {
		return nil, err
	}
	reposts, err := r.listActivityThreads(ctx, target.ID, viewerID, "thread_reposts")
	if err != nil {
		return nil, err
	}

	return &domain.ProfileResponse{
		User:        *target,
		IsOwn:       isOwn,
		IsFollowing: isFollowing,
		Stats:       stats,
		Posts:       posts,
		Followers:   followers,
		Following:   following,
		Likes:       likes,
		Reposts:     reposts,
	}, nil
}

func (r *UserRepo) listProfilePosts(ctx context.Context, targetID, viewerID uint64, includeScheduled bool) ([]domain.Thread, error) {
	statusFilter := `t.status = 'published'`
	if includeScheduled {
		statusFilter = `t.status IN ('published', 'scheduled')`
	}
	query := threadSelectBase + `
		WHERE t.author_id = ? AND ` + statusFilter + `
		ORDER BY t.created_at DESC, t.id DESC
		LIMIT 50
	`
	args := []any{viewerID, viewerID, viewerID, viewerID, viewerID, viewerID, targetID}
	rows, err := r.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	threads := make([]domain.Thread, 0)
	for rows.Next() {
		th, err := scanThread(rows)
		if err != nil {
			return nil, err
		}
		threads = append(threads, th)
	}
	return threads, rows.Err()
}

func (r *UserRepo) listPeople(ctx context.Context, targetID, viewerID uint64, followersMode bool) ([]domain.PersonItem, error) {
	joinCondition := `INNER JOIN subscriptions s ON s.follower_id = u.id AND s.following_id = ?`
	if !followersMode {
		joinCondition = `INNER JOIN subscriptions s ON s.following_id = u.id AND s.follower_id = ?`
	}
	query := `
		SELECT
			u.id, u.username, u.display_name, u.role_badge, u.bio, u.avatar_url, u.last_seen_at,
			(SELECT COUNT(*) FROM threads t WHERE t.author_id = u.id AND t.status = 'published') AS posts_count,
			(SELECT COUNT(*) FROM subscriptions sub WHERE sub.following_id = u.id) AS followers_count,
			EXISTS(SELECT 1 FROM subscriptions vf WHERE vf.follower_id = ? AND vf.following_id = u.id) AS is_following,
			(
				EXISTS(SELECT 1 FROM subscriptions m1 WHERE m1.follower_id = ? AND m1.following_id = u.id)
				AND EXISTS(SELECT 1 FROM subscriptions m2 WHERE m2.follower_id = u.id AND m2.following_id = ?)
			) AS is_mutual
		FROM users u
		` + joinCondition + `
		ORDER BY s.created_at DESC
		LIMIT 100
	`
	rows, err := r.db.QueryContext(ctx, query, viewerID, targetID, targetID, targetID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]domain.PersonItem, 0)
	for rows.Next() {
		var (
			item     domain.PersonItem
			lastSeen time.Time
		)
		if err := rows.Scan(
			&item.ID, &item.Username, &item.DisplayName, &item.RoleBadge,
			&item.Bio, &item.AvatarURL, &lastSeen,
			&item.PostsCount, &item.FollowersCount, &item.IsFollowing, &item.IsMutual,
		); err != nil {
			return nil, err
		}
		item.IsOnline = time.Since(lastSeen) <= domain.OnlineThreshold
		items = append(items, item)
	}
	return items, rows.Err()
}

func (r *UserRepo) listActivityThreads(ctx context.Context, targetID, viewerID uint64, tableName string) ([]domain.ProfileActivityThread, error) {
	// tableName is strictly controlled internally ("thread_likes" or "thread_reposts").
	query := `
		SELECT
			act.created_at AS action_at,
			` + threadSelectColumns + `
		FROM ` + tableName + ` act
		INNER JOIN threads t ON t.id = act.thread_id
		` + threadJoins + `
		WHERE act.user_id = ? AND t.status = 'published'
		ORDER BY act.created_at DESC
		LIMIT 50
	`
	args := []any{viewerID, viewerID, viewerID, viewerID, viewerID, viewerID, targetID}
	rows, err := r.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]domain.ProfileActivityThread, 0)
	for rows.Next() {
		var actionAt time.Time
		th, err := scanThreadWithPrefix(rows, &actionAt)
		if err != nil {
			return nil, err
		}
		list = append(list, domain.ProfileActivityThread{
			Thread:   th,
			ActionAt: actionAt,
		})
	}
	return list, rows.Err()
}
