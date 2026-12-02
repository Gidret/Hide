package service

import (
	"context"
	"regexp"
	"strings"
	"unicode/utf8"

	"hide-forum/internal/domain"
)

var bbStripRegex = regexp.MustCompile(`\[[^\]]*\]`)

type CommentService struct {
	comments      domain.CommentRepository
	notifications domain.NotificationRepository
}

func NewCommentService(comments domain.CommentRepository, notifications domain.NotificationRepository) *CommentService {
	return &CommentService{
		comments:      comments,
		notifications: notifications,
	}
}

func (s *CommentService) Create(ctx context.Context, userID, threadID uint64, input domain.CreateCommentInput) (*domain.Comment, error) {
	content := strings.TrimSpace(input.Content)
	if content == "" {
		return nil, domain.NewValidationError("content", "Напишите текст ответа")
	}
	if utf8.RuneCountInString(content) > 4000 {
		return nil, domain.NewValidationError("content", "Ответ не должен превышать 4000 символов")
	}

	comment := &domain.Comment{
		ThreadID: threadID,
		UserID:   userID,
		ParentID: input.ParentID,
		Content:  content,
	}

	created, threadAuthorID, parentAuthorID, err := s.comments.Create(ctx, comment)
	if err != nil {
		return nil, err
	}

	snippet := compactSnippet(content, 120)
	notifs := make([]domain.Notification, 0, 4)
	sentTo := map[uint64]struct{}{userID: {}}

	if parentAuthorID != nil && *parentAuthorID != userID {
		sentTo[*parentAuthorID] = struct{}{}
		notifs = append(notifs, domain.Notification{
			UserID:    *parentAuthorID,
			ActorID:   userID,
			Type:      "reply",
			EntityID:  threadID,
			CommentID: &created.ID,
			Snippet:   snippet,
		})
	}

	if _, already := sentTo[threadAuthorID]; !already {
		sentTo[threadAuthorID] = struct{}{}
		notifs = append(notifs, domain.Notification{
			UserID:    threadAuthorID,
			ActorID:   userID,
			Type:      "comment",
			EntityID:  threadID,
			CommentID: &created.ID,
			Snippet:   snippet,
		})
	}

	if subIDs, err := s.comments.ListThreadSubscriberIDs(ctx, threadID); err == nil {
		for _, subID := range subIDs {
			if _, already := sentTo[subID]; already {
				continue
			}
			sentTo[subID] = struct{}{}
			notifs = append(notifs, domain.Notification{
				UserID:    subID,
				ActorID:   userID,
				Type:      "comment",
				EntityID:  threadID,
				CommentID: &created.ID,
				Snippet:   snippet,
			})
		}
	}

	_ = s.notifications.CreateBatch(ctx, notifs)
	return created, nil
}

func (s *CommentService) Update(ctx context.Context, userID, commentID uint64, input domain.UpdateCommentInput) (*domain.Comment, error) {
	existing, err := s.comments.GetByID(ctx, commentID)
	if err != nil {
		return nil, err
	}
	if existing.UserID != userID {
		return nil, domain.ErrForbidden
	}

	content := strings.TrimSpace(input.Content)
	if content == "" {
		return nil, domain.NewValidationError("content", "Сообщение не может быть пустым")
	}
	if utf8.RuneCountInString(content) > 4000 {
		return nil, domain.NewValidationError("content", "Сообщение не должно превышать 4000 символов")
	}

	existing.Content = content
	if err := s.comments.Update(ctx, existing); err != nil {
		return nil, err
	}
	return s.comments.GetByID(ctx, commentID)
}

func (s *CommentService) Delete(ctx context.Context, userID, commentID uint64) error {
	existing, err := s.comments.GetByID(ctx, commentID)
	if err != nil {
		return err
	}
	if existing.UserID != userID {
		return domain.ErrForbidden
	}
	return s.comments.Delete(ctx, commentID)
}

func (s *CommentService) ToggleLike(ctx context.Context, userID, commentID uint64) (*domain.ToggleResult, error) {
	return s.comments.ToggleLike(ctx, userID, commentID)
}

func compactSnippet(raw string, maxRunes int) string {
	clean := bbStripRegex.ReplaceAllString(raw, " ")
	clean = strings.Join(strings.Fields(clean), " ")
	runes := []rune(clean)
	if len(runes) <= maxRunes {
		return clean
	}
	return string(runes[:maxRunes]) + "…"
}
