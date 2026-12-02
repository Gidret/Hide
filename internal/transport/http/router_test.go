package http

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"hide-forum/internal/domain"
	"hide-forum/internal/service"
	"hide-forum/internal/transport/http/handler"
	"hide-forum/internal/transport/http/middleware"
)

type stubUserRepo struct {
	users  map[uint64]*domain.User
	nextID uint64
}

func newStubUserRepo() *stubUserRepo {
	return &stubUserRepo{users: make(map[uint64]*domain.User), nextID: 1}
}

func (s *stubUserRepo) Create(_ context.Context, u *domain.User) error {
	for _, existing := range s.users {
		if strings.EqualFold(existing.Email, u.Email) || strings.EqualFold(existing.Username, u.Username) {
			return domain.ErrConflict
		}
	}
	u.ID = s.nextID
	s.nextID++
	cp := *u
	s.users[u.ID] = &cp
	return nil
}

func (s *stubUserRepo) GetByID(_ context.Context, id uint64) (*domain.User, error) {
	u, ok := s.users[id]
	if !ok {
		return nil, domain.ErrNotFound
	}
	cp := *u
	return &cp, nil
}

func (s *stubUserRepo) GetByEmail(_ context.Context, email string) (*domain.User, error) {
	for _, u := range s.users {
		if strings.EqualFold(u.Email, email) {
			cp := *u
			return &cp, nil
		}
	}
	return nil, domain.ErrNotFound
}

func (s *stubUserRepo) GetByUsername(_ context.Context, username string) (*domain.User, error) {
	for _, u := range s.users {
		if strings.EqualFold(u.Username, username) {
			cp := *u
			return &cp, nil
		}
	}
	return nil, domain.ErrNotFound
}

func (s *stubUserRepo) UpdateProfile(_ context.Context, _ *domain.User) error { return nil }
func (s *stubUserRepo) TouchLastSeen(_ context.Context, _ uint64) error         { return nil }
func (s *stubUserRepo) ToggleFollow(_ context.Context, _, _ uint64) (bool, int, error) {
	return false, 0, nil
}
func (s *stubUserRepo) GetProfile(_ context.Context, _ string, _ uint64) (*domain.ProfileResponse, error) {
	return nil, domain.ErrNotFound
}
func (s *stubUserRepo) ListFollowerIDs(_ context.Context, _ uint64) ([]uint64, error) {
	return nil, nil
}

type stubUserSvc struct{ repo *stubUserRepo }

func (s *stubUserSvc) GetProfile(_ context.Context, _ string, _ uint64) (*domain.ProfileResponse, error) {
	return &domain.ProfileResponse{}, nil
}
func (s *stubUserSvc) UpdateProfile(_ context.Context, _ uint64, _ domain.UpdateProfileInput) (*domain.User, error) {
	return &domain.User{}, nil
}
func (s *stubUserSvc) UpdateAvatar(_ context.Context, _ uint64, _ string) (*domain.User, error) {
	return &domain.User{}, nil
}
func (s *stubUserSvc) ToggleFollow(_ context.Context, _ uint64, _ string) (bool, int, error) {
	return false, 0, nil
}
func (s *stubUserSvc) TouchLastSeen(_ context.Context, _ uint64) {}

type stubCatSvc struct{}

func (s *stubCatSvc) List(_ context.Context) ([]domain.Category, error) {
	return []domain.Category{{ID: 1, Name: "Статьи", Slug: "articles"}}, nil
}

type stubThreadSvc struct{}

func (s *stubThreadSvc) Create(_ context.Context, authorID uint64, in domain.CreateThreadInput) (*domain.Thread, error) {
	return &domain.Thread{ID: 42, AuthorID: authorID, Title: in.Title, Content: in.Content, Status: "published"}, nil
}
func (s *stubThreadSvc) Get(_ context.Context, _ uint64, _ uint64, _ string) (*domain.Thread, error) {
	return nil, domain.ErrNotFound
}
func (s *stubThreadSvc) List(_ context.Context, _ domain.ThreadFilter) (*domain.FeedListResponse, error) {
	return &domain.FeedListResponse{}, nil
}
func (s *stubThreadSvc) Update(_ context.Context, _, _ uint64, _ domain.UpdateThreadInput) (*domain.Thread, error) {
	return nil, domain.ErrNotFound
}
func (s *stubThreadSvc) Delete(_ context.Context, _, _ uint64) error                   { return nil }
func (s *stubThreadSvc) Bump(_ context.Context, _, _ uint64) (time.Time, error)        { return time.Now(), nil }
func (s *stubThreadSvc) ToggleLike(_ context.Context, _, _ uint64) (*domain.ToggleResult, error) {
	return &domain.ToggleResult{}, nil
}
func (s *stubThreadSvc) ToggleRepost(_ context.Context, _, _ uint64) (*domain.ToggleResult, error) {
	return &domain.ToggleResult{}, nil
}
func (s *stubThreadSvc) ToggleBookmark(_ context.Context, _, _ uint64) (*domain.ToggleResult, error) {
	return &domain.ToggleResult{}, nil
}
func (s *stubThreadSvc) ToggleSubscribe(_ context.Context, _, _ uint64) (*domain.ToggleResult, error) {
	return &domain.ToggleResult{}, nil
}
func (s *stubThreadSvc) RequestPersonal(_ context.Context, _, _ uint64) error { return nil }
func (s *stubThreadSvc) ListRecentViews(_ context.Context, _ string) ([]domain.RecentViewItem, error) {
	return []domain.RecentViewItem{}, nil
}
func (s *stubThreadSvc) DeleteRecentView(_ context.Context, _ string, _ uint64) error { return nil }
func (s *stubThreadSvc) ClearRecentViews(_ context.Context, _ string) error          { return nil }
func (s *stubThreadSvc) PublishScheduled(_ context.Context) (int, error)             { return 0, nil }
func (s *stubThreadSvc) CreateReport(_ context.Context, _ uint64, _ domain.CreateReportInput) error {
	return nil
}

type stubCommentSvc struct{}

func (s *stubCommentSvc) Create(_ context.Context, _, _ uint64, _ domain.CreateCommentInput) (*domain.Comment, error) {
	return &domain.Comment{}, nil
}
func (s *stubCommentSvc) Update(_ context.Context, _, _ uint64, _ domain.UpdateCommentInput) (*domain.Comment, error) {
	return &domain.Comment{}, nil
}
func (s *stubCommentSvc) Delete(_ context.Context, _, _ uint64) error { return nil }
func (s *stubCommentSvc) ToggleLike(_ context.Context, _, _ uint64) (*domain.ToggleResult, error) {
	return &domain.ToggleResult{}, nil
}

type stubNotifSvc struct{}

func (s *stubNotifSvc) List(_ context.Context, _ uint64, _ int) (*domain.NotificationListResponse, error) {
	return &domain.NotificationListResponse{Notifications: []domain.Notification{}}, nil
}
func (s *stubNotifSvc) MarkRead(_ context.Context, _, _ uint64) error { return nil }
func (s *stubNotifSvc) MarkAllRead(_ context.Context, _ uint64) error { return nil }

func newTestRouter(t *testing.T) http.Handler {
	t.Helper()
	staticDir := t.TempDir()
	for _, f := range []string{"index.html", "post.html", "profile.html", "auth.html", ".env", "go.mod"} {
		if err := os.WriteFile(filepath.Join(staticDir, f), []byte("ok:"+f), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.MkdirAll(filepath.Join(staticDir, "src", "js"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(staticDir, "src", "js", "main.js"), []byte("console.log(1);"), 0o644); err != nil {
		t.Fatal(err)
	}

	userRepo := newStubUserRepo()
	authSvc := service.NewAuthService(userRepo, "router-test-secret", 24*time.Hour)
	userSvc := &stubUserSvc{repo: userRepo}

	return NewRouter(Handlers{
		Auth:          handler.NewAuthHandler(authSvc, 24*time.Hour, false),
		Users:         handler.NewUserHandler(userSvc, ""),
		Categories:    handler.NewCategoryHandler(&stubCatSvc{}),
		Threads:       handler.NewThreadHandler(&stubThreadSvc{}),
		Comments:      handler.NewCommentHandler(&stubCommentSvc{}),
		Notifications: handler.NewNotificationHandler(&stubNotifSvc{}),
	}, middleware.NewAuthMiddleware(authSvc, userSvc), RouterConfig{
		StaticRoot: staticDir,
	})
}

func TestRouterAuthFlowAndProtectedEndpoints(t *testing.T) {
	r := newTestRouter(t)

	// 1. Health endpoint works without auth
	req := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /api/health, got %d", rec.Code)
	}

	// 2. Unauthenticated /api/auth/me and POST /api/threads return 401
	req = httptest.NewRequest(http.MethodGet, "/api/auth/me", nil)
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on /api/auth/me without token, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodPost, "/api/threads", bytes.NewBufferString(`{"title":"Test","content":"Body","category":"articles"}`))
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on POST /api/threads without token, got %d", rec.Code)
	}

	// 3. Register issues HttpOnly cookie and grants access to protected endpoints
	regBody := `{"username":"alice","email":"alice@example.com","password":"password123","confirm_password":"password123"}`
	req = httptest.NewRequest(http.MethodPost, "/api/auth/register", bytes.NewBufferString(regBody))
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on register, got %d: %s", rec.Code, rec.Body.String())
	}

	var authCookie *http.Cookie
	for _, c := range rec.Result().Cookies() {
		if c.Name == middleware.AuthCookieName {
			authCookie = c
		}
	}
	if authCookie == nil || !authCookie.HttpOnly || authCookie.Value == "" {
		t.Fatalf("expected HttpOnly %s cookie, got %+v", middleware.AuthCookieName, authCookie)
	}

	// 4. Cookie authenticates /api/auth/me and POST /api/threads
	req = httptest.NewRequest(http.MethodGet, "/api/auth/me", nil)
	req.AddCookie(authCookie)
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on authenticated /api/auth/me, got %d: %s", rec.Code, rec.Body.String())
	}
	var meResp map[string]domain.User
	if err := json.Unmarshal(rec.Body.Bytes(), &meResp); err != nil || meResp["user"].Username != "alice" {
		t.Fatalf("unexpected /api/auth/me body: %s", rec.Body.String())
	}

	req = httptest.NewRequest(http.MethodPost, "/api/threads", bytes.NewBufferString(`{"title":"Hello Hide","content":"World","category":"articles"}`))
	req.AddCookie(authCookie)
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on authenticated POST /api/threads, got %d: %s", rec.Code, rec.Body.String())
	}
}

func TestRouterStaticWhitelistBlocksSensitiveFiles(t *testing.T) {
	r := newTestRouter(t)

	cases := []struct {
		path   string
		status int
	}{
		{"/", http.StatusOK},
		{"/index.html", http.StatusOK},
		{"/post.html", http.StatusOK},
		{"/profile.html", http.StatusOK},
		{"/auth.html", http.StatusOK},
		{"/src/js/main.js", http.StatusOK},
		{"/.env", http.StatusNotFound},
		{"/go.mod", http.StatusNotFound},
		{"/internal/config/config.go", http.StatusNotFound},
		{"/migrations/001_init.up.sql", http.StatusNotFound},
	}

	for _, tc := range cases {
		req := httptest.NewRequest(http.MethodGet, tc.path, nil)
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code != tc.status {
			t.Errorf("GET %s: expected status %d, got %d", tc.path, tc.status, rec.Code)
		}
	}
}
