package mysql

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"hide-forum/internal/domain"
)

type CommentRepo struct {
	db *sql.DB
}

func NewCommentRepo(db *sql.DB) *CommentRepo {
	return &CommentRepo{db: db}
}

func (r *CommentRepo) Create(ctx context.Context, comment *domain.Comment) (*domain.Comment, uint64, *uint64, error) {
	var (
		threadAuthorID uint64
		parentAuthorID *uint64
		created        *domain.Comment
	)

	err := withTx(ctx, r.db, func(tx *sql.Tx) error {
		var status string
		err := tx.QueryRowContext(
			ctx,
			`SELECT author_id, status FROM threads WHERE id = ? FOR UPDATE`,
			comment.ThreadID,
		).Scan(&threadAuthorID, &status)
		if errors.Is(err, sql.ErrNoRows) || (err == nil && status != "published") {
			return domain.ErrNotFound
		}
		if err != nil {
			return err
		}

		if comment.ParentID != nil {
			var pAuthor uint64
			var pThread uint64
			err := tx.QueryRowContext(
				ctx,
				`SELECT user_id, thread_id FROM comments WHERE id = ?`,
				*comment.ParentID,
			).Scan(&pAuthor, &pThread)
			if errors.Is(err, sql.ErrNoRows) || (err == nil && pThread != comment.ThreadID) {
				return domain.NewValidationError("parent_id", "Родительский комментарий не найден в этой теме")
			}
			if err != nil {
				return err
			}
			parentAuthorID = &pAuthor
		}

		res, err := tx.ExecContext(
			ctx,
			`INSERT INTO comments (thread_id, user_id, parent_id, content) VALUES (?, ?, ?, ?)`,
			comment.ThreadID, comment.UserID, comment.ParentID, comment.Content,
		)
		if err != nil {
			return err
		}
		id, err := res.LastInsertId()
		if err != nil {
			return err
		}
		comment.ID = uint64(id)

		if _, err := tx.ExecContext(
			ctx,
			`UPDATE threads SET comments_count = comments_count + 1, bumped_at = NOW(3) WHERE id = ?`,
			comment.ThreadID,
		); err != nil {
			return err
		}

		created, err = fetchCommentByID(ctx, tx, comment.ID, comment.UserID)
		return err
	})

	return created, threadAuthorID, parentAuthorID, err
}

func fetchCommentByID(ctx context.Context, q interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}, commentID, viewerID uint64) (*domain.Comment, error) {
	const query = `
		SELECT
			cm.id, cm.thread_id, cm.user_id, cm.parent_id, cm.content, cm.is_edited,
			cm.likes_count, cm.created_at, cm.updated_at,
			u.username, u.display_name, u.role_badge, u.avatar_url, u.last_seen_at,
			EXISTS(SELECT 1 FROM comment_likes cl WHERE cl.comment_id = cm.id AND cl.user_id = ?) AS is_liked
		FROM comments cm
		INNER JOIN users u ON u.id = cm.user_id
		WHERE cm.id = ?
	`
	var (
		cm                         domain.Comment
		parentID                   sql.NullInt64
		aName, aDisp, aRole, aAva  string
		aSeen                      time.Time
	)
	err := q.QueryRowContext(ctx, query, viewerID, commentID).Scan(
		&cm.ID, &cm.ThreadID, &cm.UserID, &parentID, &cm.Content, &cm.IsEdited,
		&cm.LikesCount, &cm.CreatedAt, &cm.UpdatedAt,
		&aName, &aDisp, &aRole, &aAva, &aSeen,
		&cm.IsLiked,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	cm.ParentID = nullUint64Ptr(parentID)
	cm.Author = buildUserSummary(cm.UserID, aName, aDisp, aRole, aAva, aSeen)
	return &cm, nil
}

func (r *CommentRepo) ListByThread(ctx context.Context, threadID uint64, viewerID uint64) ([]domain.Comment, error) {
	const query = `
		SELECT
			cm.id, cm.thread_id, cm.user_id, cm.parent_id, cm.content, cm.is_edited,
			cm.likes_count, cm.created_at, cm.updated_at,
			u.username, u.display_name, u.role_badge, u.avatar_url, u.last_seen_at,
			EXISTS(SELECT 1 FROM comment_likes cl WHERE cl.comment_id = cm.id AND cl.user_id = ?) AS is_liked
		FROM comments cm
		INNER JOIN users u ON u.id = cm.user_id
		WHERE cm.thread_id = ?
		ORDER BY cm.created_at ASC, cm.id ASC
	`
	rows, err := r.db.QueryContext(ctx, query, viewerID, threadID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	comments := make([]domain.Comment, 0)
	for rows.Next() {
		var (
			cm                         domain.Comment
			parentID                   sql.NullInt64
			aName, aDisp, aRole, aAva  string
			aSeen                      time.Time
		)
		if err := rows.Scan(
			&cm.ID, &cm.ThreadID, &cm.UserID, &parentID, &cm.Content, &cm.IsEdited,
			&cm.LikesCount, &cm.CreatedAt, &cm.UpdatedAt,
			&aName, &aDisp, &aRole, &aAva, &aSeen,
			&cm.IsLiked,
		); err != nil {
			return nil, err
		}
		cm.ParentID = nullUint64Ptr(parentID)
		cm.Author = buildUserSummary(cm.UserID, aName, aDisp, aRole, aAva, aSeen)
		comments = append(comments, cm)
	}
	return comments, rows.Err()
}

func (r *CommentRepo) GetByID(ctx context.Context, id uint64) (*domain.Comment, error) {
	return fetchCommentByID(ctx, r.db, id, 0)
}

func (r *CommentRepo) Update(ctx context.Context, comment *domain.Comment) error {
	_, err := r.db.ExecContext(
		ctx,
		`UPDATE comments SET content = ?, is_edited = 1 WHERE id = ?`,
		comment.Content, comment.ID,
	)
	return err
}

func (r *CommentRepo) Delete(ctx context.Context, id uint64) error {
	return withTx(ctx, r.db, func(tx *sql.Tx) error {
		var threadID uint64
		err := tx.QueryRowContext(ctx, `SELECT thread_id FROM comments WHERE id = ? FOR UPDATE`, id).Scan(&threadID)
		if errors.Is(err, sql.ErrNoRows) {
			return domain.ErrNotFound
		}
		if err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, `DELETE FROM comments WHERE id = ?`, id); err != nil {
			return err
		}
		_, err = tx.ExecContext(
			ctx,
			`UPDATE threads SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = ?`,
			threadID,
		)
		return err
	})
}

func (r *CommentRepo) ToggleLike(ctx context.Context, userID, commentID uint64) (*domain.ToggleResult, error) {
	var res domain.ToggleResult
	err := withTx(ctx, r.db, func(tx *sql.Tx) error {
		var exists int
		if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM comments WHERE id = ? FOR UPDATE`, commentID).Scan(&exists); err != nil {
			return err
		}
		if exists == 0 {
			return domain.ErrNotFound
		}

		var liked int
		if err := tx.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM comment_likes WHERE user_id = ? AND comment_id = ? FOR UPDATE`,
			userID, commentID,
		).Scan(&liked); err != nil {
			return err
		}

		if liked > 0 {
			if _, err := tx.ExecContext(
				ctx,
				`DELETE FROM comment_likes WHERE user_id = ? AND comment_id = ?`,
				userID, commentID,
			); err != nil {
				return err
			}
			res.Active = false
		} else {
			if _, err := tx.ExecContext(
				ctx,
				`INSERT INTO comment_likes (user_id, comment_id) VALUES (?, ?)`,
				userID, commentID,
			); err != nil {
				return err
			}
			res.Active = true
		}

		if err := tx.QueryRowContext(
			ctx,
			`SELECT COUNT(*) FROM comment_likes WHERE comment_id = ?`,
			commentID,
		).Scan(&res.Count); err != nil {
			return err
		}

		_, err := tx.ExecContext(ctx, `UPDATE comments SET likes_count = ? WHERE id = ?`, res.Count, commentID)
		return err
	})
	return &res, err
}

func (r *CommentRepo) ListThreadSubscriberIDs(ctx context.Context, threadID uint64) ([]uint64, error) {
	rows, err := r.db.QueryContext(ctx, `SELECT user_id FROM thread_subscriptions WHERE thread_id = ?`, threadID)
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
