package mysql

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"time"

	"hide-forum/internal/domain"
)

type NotificationRepo struct {
	db *sql.DB
}

func NewNotificationRepo(db *sql.DB) *NotificationRepo {
	return &NotificationRepo{db: db}
}

func (r *NotificationRepo) CreateBatch(ctx context.Context, items []domain.Notification) error {
	if len(items) == 0 {
		return nil
	}

	placeholders := make([]string, 0, len(items))
	args := make([]any, 0, len(items)*6)
	for _, n := range items {
		if n.UserID == 0 || n.ActorID == 0 || n.UserID == n.ActorID {
			continue
		}
		placeholders = append(placeholders, "(?, ?, ?, ?, ?, ?)")
		var commentID any
		if n.CommentID != nil {
			commentID = *n.CommentID
		}
		snippet := n.Snippet
		if len([]rune(snippet)) > 240 {
			snippet = string([]rune(snippet)[:240]) + "…"
		}
		args = append(args, n.UserID, n.ActorID, n.Type, n.EntityID, commentID, snippet)
	}
	if len(placeholders) == 0 {
		return nil
	}

	query := fmt.Sprintf(
		`INSERT INTO notifications (user_id, actor_id, type, entity_id, comment_id, snippet) VALUES %s`,
		strings.Join(placeholders, ", "),
	)
	_, err := r.db.ExecContext(ctx, query, args...)
	return err
}

func (r *NotificationRepo) ListForUser(ctx context.Context, userID uint64, limit int) (*domain.NotificationListResponse, error) {
	if limit <= 0 || limit > 50 {
		limit = 20
	}

	var unreadCount int
	if err := r.db.QueryRowContext(
		ctx,
		`SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0`,
		userID,
	).Scan(&unreadCount); err != nil {
		return nil, err
	}

	const query = `
		SELECT
			n.id, n.user_id, n.actor_id, n.type, n.entity_id, n.comment_id, n.snippet, n.is_read, n.created_at,
			a.username, a.display_name, a.role_badge, a.avatar_url, a.last_seen_at,
			COALESCE(t.title, '') AS thread_title
		FROM notifications n
		INNER JOIN users a ON a.id = n.actor_id
		LEFT JOIN threads t ON n.type <> 'follow' AND t.id = n.entity_id
		WHERE n.user_id = ?
		ORDER BY n.created_at DESC, n.id DESC
		LIMIT ?
	`
	rows, err := r.db.QueryContext(ctx, query, userID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]domain.Notification, 0, limit)
	for rows.Next() {
		var (
			n           domain.Notification
			commentID   sql.NullInt64
			actorName   string
			actorDisp   string
			actorRole   string
			actorAvatar string
			actorSeen   time.Time
			threadTitle string
		)
		if err := rows.Scan(
			&n.ID, &n.UserID, &n.ActorID, &n.Type, &n.EntityID, &commentID, &n.Snippet, &n.IsRead, &n.CreatedAt,
			&actorName, &actorDisp, &actorRole, &actorAvatar, &actorSeen, &threadTitle,
		); err != nil {
			return nil, err
		}
		n.CommentID = nullUint64Ptr(commentID)
		n.Actor = buildUserSummary(n.ActorID, actorName, actorDisp, actorRole, actorAvatar, actorSeen)
		if n.Type == "follow" {
			n.Href = fmt.Sprintf("profile.html?user=%s", actorName)
		} else {
			n.TargetTitle = threadTitle
			if n.CommentID != nil {
				n.Href = fmt.Sprintf("post.html?id=%d#p%d", n.EntityID, *n.CommentID)
			} else {
				n.Href = fmt.Sprintf("post.html?id=%d", n.EntityID)
			}
		}
		list = append(list, n)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return &domain.NotificationListResponse{
		Notifications: list,
		UnreadCount:   unreadCount,
	}, nil
}

func (r *NotificationRepo) MarkRead(ctx context.Context, userID, notificationID uint64) error {
	res, err := r.db.ExecContext(
		ctx,
		`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
		notificationID, userID,
	)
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

func (r *NotificationRepo) MarkAllRead(ctx context.Context, userID uint64) error {
	_, err := r.db.ExecContext(
		ctx,
		`UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0`,
		userID,
	)
	return err
}
