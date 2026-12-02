package service

import (
	"context"
	"strings"
	"testing"
	"time"

	"hide-forum/internal/domain"
)

type mockUserRepo struct {
	byID       map[uint64]*domain.User
	byEmail    map[string]*domain.User
	byUsername map[string]*domain.User
	followers  map[uint64][]uint64
	nextID     uint64
}

func newMockUserRepo() *mockUserRepo {
	return &mockUserRepo{
		byID:       make(map[uint64]*domain.User),
		byEmail:    make(map[string]*domain.User),
		byUsername: make(map[string]*domain.User),
		followers:  make(map[uint64][]uint64),
		nextID:     1,
	}
}

func (m *mockUserRepo) Create(_ context.Context, user *domain.User) error {
	if _, ok := m.byEmail[strings.ToLower(user.Email)]; ok {
		return domain.ErrConflict
	}
	if _, ok := m.byUsername[strings.ToLower(user.Username)]; ok {
		return domain.ErrConflict
	}
	user.ID = m.nextID
	m.nextID++
	cp := *user
	m.byID[user.ID] = &cp
	m.byEmail[strings.ToLower(user.Email)] = &cp
	m.byUsername[strings.ToLower(user.Username)] = &cp
	return nil
}

func (m *mockUserRepo) GetByID(_ context.Context, id uint64) (*domain.User, error) {
	u, ok := m.byID[id]
	if !ok {
		return nil, domain.ErrNotFound
	}
	cp := *u
	return &cp, nil
}

func (m *mockUserRepo) GetByEmail(_ context.Context, email string) (*domain.User, error) {
	u, ok := m.byEmail[strings.ToLower(email)]
	if !ok {
		return nil, domain.ErrNotFound
	}
	cp := *u
	return &cp, nil
}

func (m *mockUserRepo) GetByUsername(_ context.Context, username string) (*domain.User, error) {
	u, ok := m.byUsername[strings.ToLower(username)]
	if !ok {
		return nil, domain.ErrNotFound
	}
	cp := *u
	return &cp, nil
}

func (m *mockUserRepo) UpdateProfile(_ context.Context, user *domain.User) error { return nil }
func (m *mockUserRepo) TouchLastSeen(_ context.Context, _ uint64) error         { return nil }
func (m *mockUserRepo) ToggleFollow(_ context.Context, _, _ uint64) (bool, int, error) {
	return false, 0, nil
}
func (m *mockUserRepo) GetProfile(_ context.Context, _ string, _ uint64) (*domain.ProfileResponse, error) {
	return nil, domain.ErrNotFound
}
func (m *mockUserRepo) ListFollowerIDs(_ context.Context, userID uint64) ([]uint64, error) {
	return m.followers[userID], nil
}

type mockCategoryRepo struct {
	cats map[string]domain.Category
}

func (m *mockCategoryRepo) ListWithCounts(_ context.Context) ([]domain.Category, error) {
	res := make([]domain.Category, 0, len(m.cats))
	for _, c := range m.cats {
		res = append(res, c)
	}
	return res, nil
}
func (m *mockCategoryRepo) GetByID(_ context.Context, id uint64) (*domain.Category, error) {
	for _, c := range m.cats {
		if c.ID == id {
			cp := c
			return &cp, nil
		}
	}
	return nil, domain.ErrNotFound
}
func (m *mockCategoryRepo) GetBySlugOrName(_ context.Context, key string) (*domain.Category, error) {
	if c, ok := m.cats[key]; ok {
		cp := c
		return &cp, nil
	}
	return nil, domain.ErrNotFound
}

type mockNotificationRepo struct {
	items []domain.Notification
}

func (m *mockNotificationRepo) CreateBatch(_ context.Context, notifications []domain.Notification) error {
	m.items = append(m.items, notifications...)
	return nil
}
func (m *mockNotificationRepo) ListForUser(_ context.Context, _ uint64, _ int) (*domain.NotificationListResponse, error) {
	return &domain.NotificationListResponse{}, nil
}
func (m *mockNotificationRepo) MarkRead(_ context.Context, _, _ uint64) error { return nil }
func (m *mockNotificationRepo) MarkAllRead(_ context.Context, _ uint64) error { return nil }

type mockThreadRepo struct {
	created   []*domain.Thread
	due       []domain.Thread
	likeState bool
	authorID  uint64
}

func (m *mockThreadRepo) Create(_ context.Context, th *domain.Thread, _ bool) error {
	th.ID = uint64(len(m.created) + 1)
	cp := *th
	m.created = append(m.created, &cp)
	return nil
}
func (m *mockThreadRepo) GetByID(_ context.Context, id uint64, _ uint64) (*domain.Thread, error) {
	for _, th := range m.created {
		if th.ID == id {
			cp := *th
			return &cp, nil
		}
	}
	return nil, domain.ErrNotFound
}
func (m *mockThreadRepo) List(_ context.Context, _ domain.ThreadFilter) (*domain.FeedListResponse, error) {
	return &domain.FeedListResponse{}, nil
}
func (m *mockThreadRepo) Update(_ context.Context, _ *domain.Thread) error { return nil }
func (m *mockThreadRepo) Delete(_ context.Context, _ uint64) error         { return nil }
func (m *mockThreadRepo) Bump(_ context.Context, _ uint64) (time.Time, error) {
	return time.Now(), nil
}
func (m *mockThreadRepo) ToggleLike(_ context.Context, _, _ uint64) (*domain.ToggleResult, uint64, error) {
	m.likeState = !m.likeState
	cnt := uint(0)
	if m.likeState {
		cnt = 1
	}
	return &domain.ToggleResult{Active: m.likeState, Count: cnt}, m.authorID, nil
}
func (m *mockThreadRepo) ToggleRepost(_ context.Context, _, _ uint64) (*domain.ToggleResult, uint64, error) {
	return &domain.ToggleResult{Active: true, Count: 1}, m.authorID, nil
}
func (m *mockThreadRepo) ToggleBookmark(_ context.Context, _, _ uint64) (*domain.ToggleResult, error) {
	return &domain.ToggleResult{Active: true}, nil
}
func (m *mockThreadRepo) ToggleSubscribe(_ context.Context, _, _ uint64) (*domain.ToggleResult, error) {
	return &domain.ToggleResult{Active: true}, nil
}
func (m *mockThreadRepo) RequestPersonal(_ context.Context, _, _ uint64) (uint64, bool, error) {
	return m.authorID, true, nil
}
func (m *mockThreadRepo) RecordView(_ context.Context, _ uint64, _ *uint64, _ string) (bool, uint, error) {
	return false, 0, nil
}
func (m *mockThreadRepo) ListRecentViews(_ context.Context, _ string, _ int) ([]domain.RecentViewItem, error) {
	return nil, nil
}
func (m *mockThreadRepo) DeleteRecentView(_ context.Context, _ string, _ uint64) error { return nil }
func (m *mockThreadRepo) ClearRecentViews(_ context.Context, _ string) error          { return nil }
func (m *mockThreadRepo) PublishDueScheduled(_ context.Context, _ time.Time) ([]domain.Thread, error) {
	res := m.due
	m.due = nil
	return res, nil
}
func (m *mockThreadRepo) CreateReport(_ context.Context, _ *domain.CreateReportInput, _ uint64) error {
	return nil
}

type mockCommentRepo struct {
	threadAuthorID uint64
	parentAuthorID *uint64
	subscriberIDs  []uint64
}

func (m *mockCommentRepo) Create(_ context.Context, c *domain.Comment) (*domain.Comment, uint64, *uint64, error) {
	c.ID = 101
	c.CreatedAt = time.Now().UTC()
	return c, m.threadAuthorID, m.parentAuthorID, nil
}
func (m *mockCommentRepo) ListByThread(_ context.Context, _ uint64, _ uint64) ([]domain.Comment, error) {
	return nil, nil
}
func (m *mockCommentRepo) GetByID(_ context.Context, _ uint64) (*domain.Comment, error) {
	return nil, domain.ErrNotFound
}
func (m *mockCommentRepo) Update(_ context.Context, _ *domain.Comment) error { return nil }
func (m *mockCommentRepo) Delete(_ context.Context, _ uint64) error         { return nil }
func (m *mockCommentRepo) ToggleLike(_ context.Context, _, _ uint64) (*domain.ToggleResult, error) {
	return &domain.ToggleResult{}, nil
}
func (m *mockCommentRepo) ListThreadSubscriberIDs(_ context.Context, _ uint64) ([]uint64, error) {
	return m.subscriberIDs, nil
}

func TestAuthServiceRegisterLoginAndJWT(t *testing.T) {
	users := newMockUserRepo()
	auth := NewAuthService(users, "super-secret-test-key", 24*time.Hour)
	ctx := context.Background()

	// Validation check: short password
	if _, _, err := auth.Register(ctx, domain.RegisterInput{
		Username: "tester",
		Email:    "tester@example.com",
		Password: "123",
	}); err == nil {
		t.Fatal("expected error for short password")
	}

	user, token, err := auth.Register(ctx, domain.RegisterInput{
		Username:        "hide_user",
		Email:           "Hide_User@Example.COM",
		Password:        "secret123",
		ConfirmPassword: "secret123",
	})
	if err != nil {
		t.Fatalf("register failed: %v", err)
	}
	if user.Email != "hide_user@example.com" {
		t.Fatalf("expected lowercased email, got %q", user.Email)
	}
	if token == "" {
		t.Fatal("expected non-empty JWT")
	}

	parsedID, err := auth.ParseToken(token)
	if err != nil || parsedID != user.ID {
		t.Fatalf("ParseToken mismatch: id=%d err=%v", parsedID, err)
	}

	// Wrong password fails
	if _, _, err := auth.Login(ctx, domain.LoginInput{
		Email:    "hide_user@example.com",
		Password: "wrongpassword",
	}); err == nil {
		t.Fatal("expected login failure on wrong password")
	}

	// Login by username or email succeeds
	loggedIn, _, err := auth.Login(ctx, domain.LoginInput{
		Email:    "hide_user",
		Password: "secret123",
	})
	if err != nil || loggedIn.ID != user.ID {
		t.Fatalf("expected login by username to succeed, err=%v", err)
	}
}

func TestThreadServiceNotificationsAndScheduling(t *testing.T) {
	ctx := context.Background()
	users := newMockUserRepo()
	users.followers[10] = []uint64{10, 20, 30} // includes self (10) which must be skipped

	cats := &mockCategoryRepo{cats: map[string]domain.Category{
		"articles": {ID: 1, Name: "Статьи", Slug: "articles"},
	}}
	notifs := &mockNotificationRepo{}
	threadsRepo := &mockThreadRepo{authorID: 10}
	commentsRepo := &mockCommentRepo{}

	svc := NewThreadService(threadsRepo, cats, commentsRepo, users, notifs)

	// 1. Scheduled future thread does NOT emit notifications right away
	future := time.Now().UTC().Add(2 * time.Hour).Format(time.RFC3339)
	scheduled, err := svc.Create(ctx, 10, domain.CreateThreadInput{
		Category:    "articles",
		Title:       "Отложенный пост",
		Content:     "Текст будущего поста",
		ScheduledAt: future,
	})
	if err != nil {
		t.Fatalf("create scheduled thread failed: %v", err)
	}
	if scheduled.Status != "scheduled" {
		t.Fatalf("expected scheduled status, got %s", scheduled.Status)
	}
	if len(notifs.items) != 0 {
		t.Fatalf("expected 0 notifications for scheduled thread, got %d", len(notifs.items))
	}

	// 2. When scheduler publishes due thread, followers 20 and 30 receive new_thread
	threadsRepo.due = []domain.Thread{*scheduled}
	count, err := svc.PublishScheduled(ctx)
	if err != nil || count != 1 {
		t.Fatalf("PublishScheduled failed: count=%d err=%v", count, err)
	}
	if len(notifs.items) != 2 {
		t.Fatalf("expected 2 follower notifications after publish, got %d", len(notifs.items))
	}

	// 3. Respect NotifySubscribers == false
	notifs.items = nil
	noNotify := false
	_, err = svc.Create(ctx, 10, domain.CreateThreadInput{
		Category:          "articles",
		Title:             "Тихий пост",
		Content:           "Не беспокоить подписчиков",
		NotifySubscribers: &noNotify,
	})
	if err != nil {
		t.Fatalf("create quiet thread failed: %v", err)
	}
	if len(notifs.items) != 0 {
		t.Fatalf("expected 0 notifications when NotifySubscribers=false, got %d", len(notifs.items))
	}

	// 4. Liking own thread creates 0 notifications; liking by another user creates 1, toggling off creates 0
	if _, err := svc.ToggleLike(ctx, 10, 1); err != nil {
		t.Fatal(err)
	}
	if len(notifs.items) != 0 {
		t.Fatalf("expected no self-like notification")
	}
	threadsRepo.likeState = false
	if _, err := svc.ToggleLike(ctx, 20, 1); err != nil {
		t.Fatal(err)
	}
	if len(notifs.items) != 1 || notifs.items[0].Type != "like" || notifs.items[0].UserID != 10 {
		t.Fatalf("expected 1 like notification for author, got %+v", notifs.items)
	}
}

func TestCommentServiceDeduplicatesNotifications(t *testing.T) {
	ctx := context.Background()
	parentAuthor := uint64(30)
	repo := &mockCommentRepo{
		threadAuthorID: 10,
		parentAuthorID: &parentAuthor,
		subscriberIDs:  []uint64{10, 20, 30, 40}, // 20=actor, 10=threadAuthor, 30=parentAuthor, 40=subscriber
	}
	notifs := &mockNotificationRepo{}
	svc := NewCommentService(repo, notifs)

	_, err := svc.Create(ctx, 20, 5, domain.CreateCommentInput{
		ParentID: &parentAuthor,
		Content:  "[b]Отличный разбор![/b]",
	})
	if err != nil {
		t.Fatalf("create comment failed: %v", err)
	}
	// Recipients should be 30 (reply), 10 (comment), 40 (comment) — never 20 (actor) and no duplicates!
	if len(notifs.items) != 3 {
		t.Fatalf("expected 3 deduplicated notifications, got %d: %+v", len(notifs.items), notifs.items)
	}
	if notifs.items[0].UserID != 30 || notifs.items[0].Type != "reply" {
		t.Fatalf("expected reply notification to parent author, got %+v", notifs.items[0])
	}
	if notifs.items[0].Snippet != "Отличный разбор!" {
		t.Fatalf("expected stripped BBCode snippet, got %q", notifs.items[0].Snippet)
	}
}
