package service

import (
	"context"
	"strings"
	"time"
	"unicode/utf8"

	"hide-forum/internal/domain"
)

type ThreadService struct {
	threads       domain.ThreadRepository
	categories    domain.CategoryRepository
	comments      domain.CommentRepository
	users         domain.UserRepository
	notifications domain.NotificationRepository
}

func NewThreadService(
	threads domain.ThreadRepository,
	categories domain.CategoryRepository,
	comments domain.CommentRepository,
	users domain.UserRepository,
	notifications domain.NotificationRepository,
) *ThreadService {
	return &ThreadService{
		threads:       threads,
		categories:    categories,
		comments:      comments,
		users:         users,
		notifications: notifications,
	}
}

func (s *ThreadService) Create(ctx context.Context, authorID uint64, input domain.CreateThreadInput) (*domain.Thread, error) {
	title := strings.TrimSpace(input.Title)
	content := strings.TrimSpace(input.Content)
	if utf8.RuneCountInString(title) < 3 || utf8.RuneCountInString(title) > 200 {
		return nil, domain.NewValidationError("title", "Заголовок должен содержать от 3 до 200 символов")
	}
	if content == "" {
		return nil, domain.NewValidationError("content", "Введите текст темы")
	}

	var (
		cat *domain.Category
		err error
	)
	if input.CategoryID > 0 {
		cat, err = s.categories.GetByID(ctx, input.CategoryID)
	} else if key := strings.TrimSpace(input.Category); key != "" {
		cat, err = s.categories.GetBySlugOrName(ctx, key)
	} else {
		return nil, domain.NewValidationError("category", "Выберите раздел для темы")
	}
	if err != nil {
		return nil, domain.NewValidationError("category", "Указанный раздел не найден")
	}

	now := time.Now().UTC()
	status := "published"
	var scheduledAt *time.Time
	publishedAt := &now

	if rawSched := strings.TrimSpace(input.ScheduledAt); rawSched != "" {
		parsed, err := parseScheduleTime(rawSched)
		if err != nil {
			return nil, domain.NewValidationError("scheduled_at", "Неверный формат даты отложенной публикации")
		}
		if parsed.After(now) {
			status = "scheduled"
			scheduledAt = &parsed
			publishedAt = nil
		}
	}

	notifySubs := true
	if input.NotifySubscribers != nil {
		notifySubs = *input.NotifySubscribers
	}
	allowPersonal := true
	if input.AllowPersonalRequest != nil {
		allowPersonal = *input.AllowPersonalRequest
	}
	subscribeAuthor := true
	if input.SubscribeThread != nil {
		subscribeAuthor = *input.SubscribeThread
	}

	tags := normalizeTags(input.Tags)
	thread := &domain.Thread{
		AuthorID:             authorID,
		CategoryID:           cat.ID,
		Title:                title,
		Content:              content,
		Tags:                 tags,
		Status:               status,
		ScheduledAt:          scheduledAt,
		PublishedAt:          publishedAt,
		NotifySubscribers:    notifySubs,
		HideContacts:         input.HideContacts,
		AllowPersonalRequest: allowPersonal,
		BumpedAt:             now,
	}

	if err := s.threads.Create(ctx, thread, subscribeAuthor); err != nil {
		return nil, err
	}

	if status == "published" && notifySubs {
		s.notifyFollowersNewThread(ctx, *thread)
	}

	return s.threads.GetByID(ctx, thread.ID, authorID)
}

func (s *ThreadService) Get(ctx context.Context, threadID uint64, viewerID uint64, viewerHash string) (*domain.Thread, error) {
	th, err := s.threads.GetByID(ctx, threadID, viewerID)
	if err != nil {
		return nil, err
	}

	if th.Status == "published" && viewerHash != "" {
		var uidPtr *uint64
		if viewerID > 0 {
			uidPtr = &viewerID
		}
		if _, viewsCount, err := s.threads.RecordView(ctx, threadID, uidPtr, viewerHash); err == nil {
			th.ViewsCount = viewsCount
		}
	}

	comments, err := s.comments.ListByThread(ctx, threadID, viewerID)
	if err != nil {
		return nil, err
	}
	th.Comments = comments
	return th, nil
}

func (s *ThreadService) List(ctx context.Context, filter domain.ThreadFilter) (*domain.FeedListResponse, error) {
	return s.threads.List(ctx, filter)
}

func (s *ThreadService) Update(ctx context.Context, userID, threadID uint64, input domain.UpdateThreadInput) (*domain.Thread, error) {
	th, err := s.threads.GetByID(ctx, threadID, userID)
	if err != nil {
		return nil, err
	}
	if th.AuthorID != userID {
		return nil, domain.ErrForbidden
	}

	title := strings.TrimSpace(input.Title)
	content := strings.TrimSpace(input.Content)
	if utf8.RuneCountInString(title) < 3 || utf8.RuneCountInString(title) > 200 {
		return nil, domain.NewValidationError("title", "Заголовок должен содержать от 3 до 200 символов")
	}
	if content == "" {
		return nil, domain.NewValidationError("content", "Текст темы не может быть пустым")
	}

	th.Title = title
	th.Content = content
	if input.Tags != nil {
		th.Tags = normalizeTags(input.Tags)
	}

	if err := s.threads.Update(ctx, th); err != nil {
		return nil, err
	}
	return s.threads.GetByID(ctx, threadID, userID)
}

func (s *ThreadService) Delete(ctx context.Context, userID, threadID uint64) error {
	th, err := s.threads.GetByID(ctx, threadID, userID)
	if err != nil {
		return err
	}
	if th.AuthorID != userID {
		return domain.ErrForbidden
	}
	return s.threads.Delete(ctx, threadID)
}

func (s *ThreadService) Bump(ctx context.Context, userID, threadID uint64) (time.Time, error) {
	th, err := s.threads.GetByID(ctx, threadID, userID)
	if err != nil {
		return time.Time{}, err
	}
	if th.AuthorID != userID {
		return time.Time{}, domain.ErrForbidden
	}
	return s.threads.Bump(ctx, threadID)
}

func (s *ThreadService) ToggleLike(ctx context.Context, userID, threadID uint64) (*domain.ToggleResult, error) {
	res, authorID, err := s.threads.ToggleLike(ctx, userID, threadID)
	if err != nil {
		return nil, err
	}
	if res.Active && authorID != userID {
		_ = s.notifications.CreateBatch(ctx, []domain.Notification{{
			UserID:   authorID,
			ActorID:  userID,
			Type:     "like",
			EntityID: threadID,
		}})
	}
	return res, nil
}

func (s *ThreadService) ToggleRepost(ctx context.Context, userID, threadID uint64) (*domain.ToggleResult, error) {
	res, authorID, err := s.threads.ToggleRepost(ctx, userID, threadID)
	if err != nil {
		return nil, err
	}
	if res.Active && authorID != userID {
		_ = s.notifications.CreateBatch(ctx, []domain.Notification{{
			UserID:   authorID,
			ActorID:  userID,
			Type:     "repost",
			EntityID: threadID,
		}})
	}
	return res, nil
}

func (s *ThreadService) ToggleBookmark(ctx context.Context, userID, threadID uint64) (*domain.ToggleResult, error) {
	return s.threads.ToggleBookmark(ctx, userID, threadID)
}

func (s *ThreadService) ToggleSubscribe(ctx context.Context, userID, threadID uint64) (*domain.ToggleResult, error) {
	return s.threads.ToggleSubscribe(ctx, userID, threadID)
}

func (s *ThreadService) RequestPersonal(ctx context.Context, userID, threadID uint64) error {
	authorID, created, err := s.threads.RequestPersonal(ctx, userID, threadID)
	if err != nil {
		return err
	}
	if created {
		_ = s.notifications.CreateBatch(ctx, []domain.Notification{{
			UserID:   authorID,
			ActorID:  userID,
			Type:     "personal_request",
			EntityID: threadID,
			Snippet:  "Просит личный доступ к скрытому содержимому",
		}})
	}
	return nil
}

func (s *ThreadService) ListRecentViews(ctx context.Context, viewerHash string) ([]domain.RecentViewItem, error) {
	if viewerHash == "" {
		return []domain.RecentViewItem{}, nil
	}
	return s.threads.ListRecentViews(ctx, viewerHash, 10)
}

func (s *ThreadService) DeleteRecentView(ctx context.Context, viewerHash string, threadID uint64) error {
	if viewerHash == "" {
		return nil
	}
	return s.threads.DeleteRecentView(ctx, viewerHash, threadID)
}

func (s *ThreadService) ClearRecentViews(ctx context.Context, viewerHash string) error {
	if viewerHash == "" {
		return nil
	}
	return s.threads.ClearRecentViews(ctx, viewerHash)
}

func (s *ThreadService) PublishScheduled(ctx context.Context) (int, error) {
	published, err := s.threads.PublishDueScheduled(ctx, time.Now().UTC())
	if err != nil {
		return 0, err
	}
	for _, th := range published {
		if th.NotifySubscribers {
			s.notifyFollowersNewThread(ctx, th)
		}
	}
	return len(published), nil
}

func (s *ThreadService) CreateReport(ctx context.Context, userID uint64, input domain.CreateReportInput) error {
	if input.TargetType != "thread" && input.TargetType != "comment" {
		return domain.NewValidationError("target_type", "Неверный тип объекта жалобы")
	}
	if input.TargetID == 0 {
		return domain.NewValidationError("target_id", "Не указан объект жалобы")
	}
	reason := strings.TrimSpace(input.Reason)
	if reason == "" {
		reason = "Другое"
	}
	input.Reason = reason
	input.Details = strings.TrimSpace(input.Details)
	return s.threads.CreateReport(ctx, &input, userID)
}

func (s *ThreadService) notifyFollowersNewThread(ctx context.Context, th domain.Thread) {
	followerIDs, err := s.users.ListFollowerIDs(ctx, th.AuthorID)
	if err != nil || len(followerIDs) == 0 {
		return
	}
	notifs := make([]domain.Notification, 0, len(followerIDs))
	for _, fid := range followerIDs {
		if fid == th.AuthorID {
			continue
		}
		notifs = append(notifs, domain.Notification{
			UserID:   fid,
			ActorID:  th.AuthorID,
			Type:     "new_thread",
			EntityID: th.ID,
			Snippet:  th.Title,
		})
	}
	_ = s.notifications.CreateBatch(ctx, notifs)
}

func normalizeTags(raw []string) []string {
	seen := make(map[string]struct{}, len(raw))
	tags := make([]string, 0, len(raw))
	for _, item := range raw {
		t := strings.TrimSpace(strings.TrimPrefix(item, "#"))
		if t == "" {
			continue
		}
		if utf8.RuneCountInString(t) > 32 {
			t = string([]rune(t)[:32])
		}
		key := strings.ToLower(t)
		if _, exists := seen[key]; exists {
			continue
		}
		seen[key] = struct{}{}
		tags = append(tags, t)
		if len(tags) >= 8 {
			break
		}
	}
	return tags
}

func parseScheduleTime(raw string) (time.Time, error) {
	cleaned := strings.TrimSpace(raw)
	// Support "30-11-2026 19 : 14" format from composer inputs.
	cleaned = strings.ReplaceAll(cleaned, " : ", ":")
	cleaned = strings.ReplaceAll(cleaned, " :", ":")
	cleaned = strings.ReplaceAll(cleaned, ": ", ":")

	layouts := []string{
		time.RFC3339,
		"2006-01-02T15:04",
		"2006-01-02 15:04",
		"02-01-2006 15:04",
		"02.01.2006 15:04",
	}
	for _, layout := range layouts {
		if layout == time.RFC3339 {
			if t, err := time.Parse(layout, cleaned); err == nil {
				return t.UTC(), nil
			}
			continue
		}
		if t, err := time.ParseInLocation(layout, cleaned, time.Local); err == nil {
			return t.UTC(), nil
		}
	}
	return time.Time{}, domain.ErrValidation
}
