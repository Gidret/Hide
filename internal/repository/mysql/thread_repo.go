package mysql

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"hide-forum/internal/domain"
)

type ThreadRepo struct {
	db *sql.DB
}

func NewThreadRepo(db *sql.DB) *ThreadRepo {
	return &ThreadRepo{db: db}
}

const threadSelectColumns = `
	t.id, t.author_id, t.category_id, t.title, t.content, t.tags, t.status,
	t.scheduled_at, t.published_at, t.notify_subscribers, t.hide_contacts,
	t.allow_personal_request, t.is_pinned,
	t.views_count, t.likes_count, t.comments_count, t.reposts_count,
	t.bumped_at, t.created_at, t.updated_at,
	u.username, u.display_name, u.role_badge, u.avatar_url, u.last_seen_at,
	c.group_key, c.group_name, c.name, c.slug, c.icon,
	EXISTS(SELECT 1 FROM thread_likes tl WHERE tl.thread_id = t.id AND tl.user_id = ?) AS is_liked,
	EXISTS(SELECT 1 FROM thread_reposts tr WHERE tr.thread_id = t.id AND tr.user_id = ?) AS is_reposted,
	EXISTS(SELECT 1 FROM bookmarks bm WHERE bm.thread_id = t.id AND bm.user_id = ?) AS is_bookmarked,
	EXISTS(SELECT 1 FROM thread_subscriptions ts WHERE ts.thread_id = t.id AND ts.user_id = ?) AS is_subscribed,
	EXISTS(SELECT 1 FROM subscriptions sb WHERE sb.follower_id = ? AND sb.following_id = t.author_id) AS is_following_author,
	EXISTS(SELECT 1 FROM personal_requests pr WHERE pr.thread_id = t.id AND pr.user_id = ?) AS personal_requested
`

const threadJoins = `
	INNER JOIN users u ON u.id = t.author_id
	INNER JOIN categories c ON c.id = t.category_id
`

const threadSelectBase = `SELECT ` + threadSelectColumns + ` FROM threads t ` + threadJoins

func scanThreadDest(th *domain.Thread, rawTags *[]byte, scheduledAt, publishedAt *sql.NullTime, authorName, authorDisp, authorRole, authorAvatar *string, authorSeen *time.Time) []any {
	return []any{
		&th.ID, &th.AuthorID, &th.CategoryID, &th.Title, &th.Content, rawTags, &th.Status,
		scheduledAt, publishedAt, &th.NotifySubscribers, &th.HideContacts,
		&th.AllowPersonalRequest, &th.IsPinned,
		&th.ViewsCount, &th.LikesCount, &th.CommentsCount, &th.RepostsCount,
		&th.BumpedAt, &th.CreatedAt, &th.UpdatedAt,
		authorName, authorDisp, authorRole, authorAvatar, authorSeen,
		&th.Category.GroupKey, &th.Category.GroupName, &th.Category.Name, &th.Category.Slug, &th.Category.Icon,
		&th.IsLiked, &th.IsReposted, &th.IsBookmarked, &th.IsSubscribed, &th.IsFollowingAuthor, &th.PersonalRequested,
	}
}

func finalizeThreadScan(th *domain.Thread, rawTags []byte, scheduledAt, publishedAt sql.NullTime, authorName, authorDisp, authorRole, authorAvatar string, authorSeen time.Time) {
	th.Category.ID = th.CategoryID
	th.Tags = parseTagsJSON(rawTags)
	th.ScheduledAt = nullTimePtr(scheduledAt)
	th.PublishedAt = nullTimePtr(publishedAt)
	th.Author = buildUserSummary(th.AuthorID, authorName, authorDisp, authorRole, authorAvatar, authorSeen)
}

func scanThread(scanner rowScanner) (domain.Thread, error) {
	var (
		th                         domain.Thread
		rawTags                    []byte
		scheduledAt, publishedAt   sql.NullTime
		aName, aDisp, aRole, aAva  string
		aSeen                      time.Time
	)
	dest := scanThreadDest(&th, &rawTags, &scheduledAt, &publishedAt, &aName, &aDisp, &aRole, &aAva, &aSeen)
	if err := scanner.Scan(dest...); err != nil {
		return th, err
	}
	finalizeThreadScan(&th, rawTags, scheduledAt, publishedAt, aName, aDisp, aRole, aAva, aSeen)
	return th, nil
}

func scanThreadWithPrefix(scanner rowScanner, prefixDest ...any) (domain.Thread, error) {
	var (
		th                         domain.Thread
		rawTags                    []byte
		scheduledAt, publishedAt   sql.NullTime
		aName, aDisp, aRole, aAva  string
		aSeen                      time.Time
	)
	dest := append(prefixDest, scanThreadDest(&th, &rawTags, &scheduledAt, &publishedAt, &aName, &aDisp, &aRole, &aAva, &aSeen)...)
	if err := scanner.Scan(dest...); err != nil {
		return th, err
	}
	finalizeThreadScan(&th, rawTags, scheduledAt, publishedAt, aName, aDisp, aRole, aAva, aSeen)
	return th, nil
}

func (r *ThreadRepo) Create(ctx context.Context, thread *domain.Thread, subscribeAuthor bool) error {
	return withTx(ctx, r.db, func(tx *sql.Tx) error {
		const insertThread = `
			INSERT INTO threads (
				author_id, category_id, title, content, tags, status,
				scheduled_at, published_at, notify_subscribers, hide_contacts, allow_personal_request,
				bumped_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		`
		res, err := tx.ExecContext(
			ctx, insertThread,
			thread.AuthorID, thread.CategoryID, thread.Title, thread.Content, mustTagsJSON(thread.Tags), thread.Status,
			thread.ScheduledAt, thread.PublishedAt, thread.NotifySubscribers, thread.HideContacts, thread.AllowPersonalRequest,
			thread.BumpedAt,
		)
		if err != nil {
			return err
		}
		id, err := res.LastInsertId()
		if err != nil {
			return err
		}
		thread.ID = uint64(id)

		if err := syncThreadTagsTx(ctx, tx, thread.ID, thread.Tags); err != nil {
			return err
		}

		if subscribeAuthor {
			if _, err := tx.ExecContext(
				ctx,
				`INSERT IGNORE INTO thread_subscriptions (user_id, thread_id) VALUES (?, ?)`,
				thread.AuthorID, thread.ID,
			); err != nil {
				return err
			}
		}
		return nil
	})
}

func syncThreadTagsTx(ctx context.Context, tx *sql.Tx, threadID uint64, tags []string) error {
	if _, err := tx.ExecContext(ctx, `DELETE FROM thread_tags WHERE thread_id = ?`, threadID); err != nil {
		return err
	}
	for _, tag := range tags {
		t := strings.TrimSpace(tag)
		if t == "" {
			continue
		}
		if _, err := tx.ExecContext(
			ctx,
			`INSERT IGNORE INTO thread_tags (thread_id, tag) VALUES (?, ?)`,
			threadID, t,
		); err != nil {
			return err
		}
	}
	return nil
}

func (r *ThreadRepo) GetByID(ctx context.Context, id uint64, viewerID uint64) (*domain.Thread, error) {
	query := threadSelectBase + ` WHERE t.id = ?`
	args := []any{viewerID, viewerID, viewerID, viewerID, viewerID, viewerID, id}

	row := r.db.QueryRowContext(ctx, query, args...)
	th, err := scanThread(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if th.Status == "scheduled" && viewerID != th.AuthorID {
		return nil, domain.ErrNotFound
	}
	return &th, nil
}

func (r *ThreadRepo) List(ctx context.Context, filter domain.ThreadFilter) (*domain.FeedListResponse, error) {
	if filter.Page <= 0 {
		filter.Page = 1
	}
	if filter.Limit <= 0 || filter.Limit > 50 {
		filter.Limit = 10
	}

	where := make([]string, 0, 6)
	args := make([]any, 0, 16)

	switch filter.Filter {
	case "my":
		if filter.ViewerID == 0 {
			return &domain.FeedListResponse{
				Threads: []domain.Thread{},
				Meta:    domain.FeedMeta{Page: filter.Page, Limit: filter.Limit},
			}, nil
		}
		where = append(where, `t.author_id = ?`)
		args = append(args, filter.ViewerID)
	case "bookmarks":
		if filter.ViewerID == 0 {
			return &domain.FeedListResponse{
				Threads: []domain.Thread{},
				Meta:    domain.FeedMeta{Page: filter.Page, Limit: filter.Limit},
			}, nil
		}
		where = append(where, `t.status = 'published' AND EXISTS(SELECT 1 FROM bookmarks bf WHERE bf.thread_id = t.id AND bf.user_id = ?)`)
		args = append(args, filter.ViewerID)
	default:
		where = append(where, `t.status = 'published'`)
	}

	if cat := strings.TrimSpace(filter.Category); cat != "" && strings.ToLower(cat) != "all" {
		where = append(where, `(c.slug = ? OR LOWER(c.name) = LOWER(?))`)
		args = append(args, cat, cat)
	}

	if q := strings.TrimSpace(filter.Query); q != "" {
		like := "%" + q + "%"
		where = append(where, `(t.title LIKE ? OR t.content LIKE ? OR u.username LIKE ? OR EXISTS(SELECT 1 FROM thread_tags ttq WHERE ttq.thread_id = t.id AND ttq.tag LIKE ?))`)
		args = append(args, like, like, like, like)
	}

	if author := strings.TrimSpace(filter.Author); author != "" {
		where = append(where, `LOWER(u.username) = LOWER(?)`)
		args = append(args, author)
	}

	if tag := strings.TrimSpace(filter.Tag); tag != "" {
		where = append(where, `EXISTS(SELECT 1 FROM thread_tags ttf WHERE ttf.thread_id = t.id AND LOWER(ttf.tag) = LOWER(?))`)
		args = append(args, tag)
	}

	whereSQL := strings.Join(where, " AND ")

	var total int
	countQuery := `SELECT COUNT(*) FROM threads t ` + threadJoins + ` WHERE ` + whereSQL
	if err := r.db.QueryRowContext(ctx, countQuery, args...).Scan(&total); err != nil {
		return nil, err
	}

	var myCount, bookmarkCount int
	if filter.ViewerID > 0 {
		_ = r.db.QueryRowContext(
			ctx,
			`SELECT
				(SELECT COUNT(*) FROM threads WHERE author_id = ?),
				(SELECT COUNT(*) FROM bookmarks b INNER JOIN threads bt ON bt.id = b.thread_id WHERE b.user_id = ? AND bt.status = 'published')`,
			filter.ViewerID, filter.ViewerID,
		).Scan(&myCount, &bookmarkCount)
	}

	orderBy := `t.is_pinned DESC, t.bumped_at DESC, t.id DESC`
	switch filter.Sort {
	case "old":
		orderBy = `t.created_at ASC, t.id ASC`
	case "popular":
		orderBy = `t.is_pinned DESC, (t.likes_count * 10 + t.comments_count * 5 + t.reposts_count * 8 + t.views_count * 0.1) DESC, t.bumped_at DESC, t.id DESC`
	}

	offset := (filter.Page - 1) * filter.Limit
	listQuery := threadSelectBase + ` WHERE ` + whereSQL + ` ORDER BY ` + orderBy + ` LIMIT ? OFFSET ?`
	listArgs := make([]any, 0, 6+len(args)+2)
	listArgs = append(listArgs, filter.ViewerID, filter.ViewerID, filter.ViewerID, filter.ViewerID, filter.ViewerID, filter.ViewerID)
	listArgs = append(listArgs, args...)
	listArgs = append(listArgs, filter.Limit, offset)

	rows, err := r.db.QueryContext(ctx, listQuery, listArgs...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	threads := make([]domain.Thread, 0, filter.Limit)
	threadIDs := make([]uint64, 0, filter.Limit)
	for rows.Next() {
		th, err := scanThread(rows)
		if err != nil {
			return nil, err
		}
		threads = append(threads, th)
		threadIDs = append(threadIDs, th.ID)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	if len(threadIDs) > 0 {
		previews, err := r.loadLastComments(ctx, threadIDs)
		if err != nil {
			return nil, err
		}
		for i := range threads {
			if p, ok := previews[threads[i].ID]; ok {
				threads[i].LastComment = p
			}
		}
	}

	return &domain.FeedListResponse{
		Threads: threads,
		Meta: domain.FeedMeta{
			Page:          filter.Page,
			Limit:         filter.Limit,
			Total:         total,
			HasMore:       offset+len(threads) < total,
			MyCount:       myCount,
			BookmarkCount: bookmarkCount,
		},
	}, nil
}

func (r *ThreadRepo) loadLastComments(ctx context.Context, threadIDs []uint64) (map[uint64]*domain.CommentPreview, error) {
	placeholders := make([]string, len(threadIDs))
	args := make([]any, len(threadIDs))
	for i, id := range threadIDs {
		placeholders[i] = "?"
		args[i] = id
	}

	query := fmt.Sprintf(`
		SELECT thread_id, id, content, created_at, user_id, username, display_name, role_badge, avatar_url, last_seen_at
		FROM (
			SELECT
				cm.thread_id, cm.id, cm.content, cm.created_at, cm.user_id,
				u.username, u.display_name, u.role_badge, u.avatar_url, u.last_seen_at,
				ROW_NUMBER() OVER (PARTITION BY cm.thread_id ORDER BY cm.created_at DESC, cm.id DESC) AS rn
			FROM comments cm
			INNER JOIN users u ON u.id = cm.user_id
			WHERE cm.thread_id IN (%s)
		) ranked
		WHERE rn = 1
	`, strings.Join(placeholders, ","))

	rows, err := r.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	result := make(map[uint64]*domain.CommentPreview, len(threadIDs))
	for rows.Next() {
		var (
			threadID, commentID, userID     uint64
			content, uName, uDisp, uRole, uAva string
			createdAt, uSeen                time.Time
		)
		if err := rows.Scan(
			&threadID, &commentID, &content, &createdAt, &userID,
			&uName, &uDisp, &uRole, &uAva, &uSeen,
		); err != nil {
			return nil, err
		}
		result[threadID] = &domain.CommentPreview{
			ID:        commentID,
			Content:   content,
			CreatedAt: createdAt,
			Author:    buildUserSummary(userID, uName, uDisp, uRole, uAva, uSeen),
		}
	}
	return result, rows.Err()
}

func (r *ThreadRepo) Update(ctx context.Context, thread *domain.Thread) error {
	return withTx(ctx, r.db, func(tx *sql.Tx) error {
		if _, err := tx.ExecContext(
			ctx,
			`UPDATE threads SET title = ?, content = ?, tags = ? WHERE id = ?`,
			thread.Title, thread.Content, mustTagsJSON(thread.Tags), thread.ID,
		); err != nil {
			return err
		}
		return syncThreadTagsTx(ctx, tx, thread.ID, thread.Tags)
	})
}

func (r *ThreadRepo) Delete(ctx context.Context, id uint64) error {
	res, err := r.db.ExecContext(ctx, `DELETE FROM threads WHERE id = ?`, id)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *ThreadRepo) Bump(ctx context.Context, id uint64) (time.Time, error) {
	now := time.Now().UTC()
	res, err := r.db.ExecContext(ctx, `UPDATE threads SET bumped_at = ? WHERE id = ?`, now, id)
	if err != nil {
		return time.Time{}, err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return time.Time{}, err
	}
	if affected == 0 {
		return time.Time{}, domain.ErrNotFound
	}
	return now, nil
}

func (r *ThreadRepo) ToggleLike(ctx context.Context, userID, threadID uint64) (*domain.ToggleResult, uint64, error) {
	return r.toggleThreadCounter(ctx, userID, threadID, "thread_likes", "likes_count")
}

func (r *ThreadRepo) ToggleRepost(ctx context.Context, userID, threadID uint64) (*domain.ToggleResult, uint64, error) {
	return r.toggleThreadCounter(ctx, userID, threadID, "thread_reposts", "reposts_count")
}

func (r *ThreadRepo) toggleThreadCounter(ctx context.Context, userID, threadID uint64, pivotTable, counterCol string) (*domain.ToggleResult, uint64, error) {
	var (
		res      domain.ToggleResult
		authorID uint64
	)
	err := withTx(ctx, r.db, func(tx *sql.Tx) error {
		err := tx.QueryRowContext(
			ctx,
			`SELECT author_id FROM threads WHERE id = ? AND status = 'published' FOR UPDATE`,
			threadID,
		).Scan(&authorID)
		if errors.Is(err, sql.ErrNoRows) {
			return domain.ErrNotFound
		}
		if err != nil {
			return err
		}

		var exists int
		if err := tx.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM `+pivotTable+` WHERE user_id = ? AND thread_id = ? FOR UPDATE`,
			userID, threadID,
		).Scan(&exists); err != nil {
			return err
		}

		if exists > 0 {
			if _, err := tx.ExecContext(
				ctx,
				`DELETE FROM `+pivotTable+` WHERE user_id = ? AND thread_id = ?`,
				userID, threadID,
			); err != nil {
				return err
			}
			res.Active = false
		} else {
			if _, err := tx.ExecContext(
				ctx,
				`INSERT INTO `+pivotTable+` (user_id, thread_id) VALUES (?, ?)`,
				userID, threadID,
			); err != nil {
				return err
			}
			res.Active = true
		}

		if err := tx.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM `+pivotTable+` WHERE thread_id = ?`,
			threadID,
		).Scan(&res.Count); err != nil {
			return err
		}

		_, err = tx.ExecContext(
			ctx,
			`UPDATE threads SET `+counterCol+` = ? WHERE id = ?`,
			res.Count, threadID,
		)
		return err
	})
	return &res, authorID, err
}

func (r *ThreadRepo) ToggleBookmark(ctx context.Context, userID, threadID uint64) (*domain.ToggleResult, error) {
	return r.toggleSimplePivot(ctx, userID, threadID, "bookmarks")
}

func (r *ThreadRepo) ToggleSubscribe(ctx context.Context, userID, threadID uint64) (*domain.ToggleResult, error) {
	return r.toggleSimplePivot(ctx, userID, threadID, "thread_subscriptions")
}

func (r *ThreadRepo) toggleSimplePivot(ctx context.Context, userID, threadID uint64, pivotTable string) (*domain.ToggleResult, error) {
	var res domain.ToggleResult
	err := withTx(ctx, r.db, func(tx *sql.Tx) error {
		var threadExists int
		if err := tx.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM threads WHERE id = ?`,
			threadID,
		).Scan(&threadExists); err != nil {
			return err
		}
		if threadExists == 0 {
			return domain.ErrNotFound
		}

		var exists int
		if err := tx.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM `+pivotTable+` WHERE user_id = ? AND thread_id = ? FOR UPDATE`,
			userID, threadID,
		).Scan(&exists); err != nil {
			return err
		}

		if exists > 0 {
			if _, err := tx.ExecContext(
				ctx,
				`DELETE FROM `+pivotTable+` WHERE user_id = ? AND thread_id = ?`,
				userID, threadID,
			); err != nil {
				return err
			}
			res.Active = false
		} else {
			if _, err := tx.ExecContext(
				ctx,
				`INSERT INTO `+pivotTable+` (user_id, thread_id) VALUES (?, ?)`,
				userID, threadID,
			); err != nil {
				return err
			}
			res.Active = true
		}

		return tx.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM `+pivotTable+` WHERE thread_id = ?`,
			threadID,
		).Scan(&res.Count)
	})
	return &res, err
}

func (r *ThreadRepo) RequestPersonal(ctx context.Context, userID, threadID uint64) (uint64, bool, error) {
	var (
		authorID uint64
		created  bool
	)
	err := withTx(ctx, r.db, func(tx *sql.Tx) error {
		var allow bool
		err := tx.QueryRowContext(
			ctx,
			`SELECT author_id, allow_personal_request FROM threads WHERE id = ? AND status = 'published' FOR UPDATE`,
			threadID,
		).Scan(&authorID, &allow)
		if errors.Is(err, sql.ErrNoRows) {
			return domain.ErrNotFound
		}
		if err != nil {
			return err
		}
		if !allow {
			return domain.NewValidationError("allow_personal_request", "Автор запретил запрашивать личный в этой теме")
		}
		if authorID == userID {
			return domain.NewValidationError("thread", "Нельзя запросить личный у собственной темы")
		}

		res, err := tx.ExecContext(
			ctx,
			`INSERT IGNORE INTO personal_requests (user_id, thread_id) VALUES (?, ?)`,
			userID, threadID,
		)
		if err != nil {
			return err
		}
		rowsAffected, _ := res.RowsAffected()
		created = rowsAffected > 0
		return nil
	})
	return authorID, created, err
}

func (r *ThreadRepo) RecordView(ctx context.Context, threadID uint64, userID *uint64, viewerHash string) (bool, uint, error) {
	var (
		incremented bool
		viewsCount  uint
	)
	err := withTx(ctx, r.db, func(tx *sql.Tx) error {
		var status string
		err := tx.QueryRowContext(
			ctx,
			`SELECT status, views_count FROM threads WHERE id = ? FOR UPDATE`,
			threadID,
		).Scan(&status, &viewsCount)
		if errors.Is(err, sql.ErrNoRows) {
			return domain.ErrNotFound
		}
		if err != nil {
			return err
		}
		if status != "published" {
			return nil
		}

		var uidParam any
		if userID != nil && *userID > 0 {
			uidParam = *userID
		}

		// Record into recent_views for the "Recently Viewed" strip.
		if _, err := tx.ExecContext(
			ctx,
			`INSERT INTO recent_views (viewer_hash, user_id, thread_id, viewed_at)
			 VALUES (?, ?, ?, NOW(3))
			 ON DUPLICATE KEY UPDATE viewed_at = NOW(3), user_id = COALESCE(VALUES(user_id), user_id)`,
			viewerHash, uidParam, threadID,
		); err != nil {
			return err
		}

		// Unique 24-hour window per (thread_id, viewer_hash).
		var lastViewed sql.NullTime
		err = tx.QueryRowContext(
			ctx,
			`SELECT last_viewed_at FROM thread_views WHERE thread_id = ? AND viewer_hash = ? FOR UPDATE`,
			threadID, viewerHash,
		).Scan(&lastViewed)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return err
		}

		shouldCount := errors.Is(err, sql.ErrNoRows) || time.Since(lastViewed.Time) >= 24*time.Hour
		if shouldCount {
			if _, err := tx.ExecContext(
				ctx,
				`INSERT INTO thread_views (thread_id, user_id, viewer_hash, last_viewed_at)
				 VALUES (?, ?, ?, NOW(3))
				 ON DUPLICATE KEY UPDATE last_viewed_at = NOW(3), user_id = COALESCE(VALUES(user_id), user_id)`,
				threadID, uidParam, viewerHash,
			); err != nil {
				return err
			}
			if _, err := tx.ExecContext(
				ctx,
				`UPDATE threads SET views_count = views_count + 1 WHERE id = ?`,
				threadID,
			); err != nil {
				return err
			}
			viewsCount++
			incremented = true
		}
		return nil
	})
	return incremented, viewsCount, err
}

func (r *ThreadRepo) ListRecentViews(ctx context.Context, viewerHash string, limit int) ([]domain.RecentViewItem, error) {
	if limit <= 0 || limit > 20 {
		limit = 10
	}
	const query = `
		SELECT t.id, t.title, rv.viewed_at
		FROM recent_views rv
		INNER JOIN threads t ON t.id = rv.thread_id
		WHERE rv.viewer_hash = ? AND t.status = 'published'
		ORDER BY rv.viewed_at DESC
		LIMIT ?
	`
	rows, err := r.db.QueryContext(ctx, query, viewerHash, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]domain.RecentViewItem, 0, limit)
	for rows.Next() {
		var item domain.RecentViewItem
		if err := rows.Scan(&item.ThreadID, &item.Title, &item.ViewedAt); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func (r *ThreadRepo) DeleteRecentView(ctx context.Context, viewerHash string, threadID uint64) error {
	_, err := r.db.ExecContext(
		ctx,
		`DELETE FROM recent_views WHERE viewer_hash = ? AND thread_id = ?`,
		viewerHash, threadID,
	)
	return err
}

func (r *ThreadRepo) ClearRecentViews(ctx context.Context, viewerHash string) error {
	_, err := r.db.ExecContext(ctx, `DELETE FROM recent_views WHERE viewer_hash = ?`, viewerHash)
	return err
}

func (r *ThreadRepo) PublishDueScheduled(ctx context.Context, now time.Time) ([]domain.Thread, error) {
	var published []domain.Thread
	err := withTx(ctx, r.db, func(tx *sql.Tx) error {
		rows, err := tx.QueryContext(
			ctx,
			`SELECT id, author_id, title, notify_subscribers
			 FROM threads
			 WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= ?
			 FOR UPDATE`,
			now,
		)
		if err != nil {
			return err
		}

		var ids []uint64
		for rows.Next() {
			var th domain.Thread
			if err := rows.Scan(&th.ID, &th.AuthorID, &th.Title, &th.NotifySubscribers); err != nil {
				_ = rows.Close()
				return err
			}
			published = append(published, th)
			ids = append(ids, th.ID)
		}
		if err := rows.Err(); err != nil {
			_ = rows.Close()
			return err
		}
		_ = rows.Close()

		if len(ids) == 0 {
			return nil
		}

		placeholders := make([]string, len(ids))
		args := make([]any, 0, len(ids)+2)
		args = append(args, now, now)
		for i, id := range ids {
			placeholders[i] = "?"
			args = append(args, id)
		}
		query := fmt.Sprintf(
			`UPDATE threads SET status = 'published', published_at = ?, bumped_at = ? WHERE id IN (%s)`,
			strings.Join(placeholders, ","),
		)
		_, err = tx.ExecContext(ctx, query, args...)
		return err
	})
	return published, err
}

func (r *ThreadRepo) CreateReport(ctx context.Context, report *domain.CreateReportInput, reporterID uint64) error {
	_, err := r.db.ExecContext(
		ctx,
		`INSERT INTO reports (reporter_id, target_type, target_id, reason, details) VALUES (?, ?, ?, ?, ?)`,
		reporterID, report.TargetType, report.TargetID, report.Reason, report.Details,
	)
	return err
}
