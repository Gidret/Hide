package http

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"

	"hide-forum/internal/transport/http/handler"
	"hide-forum/internal/transport/http/middleware"
)

type Handlers struct {
	Auth         *handler.AuthHandler
	Users        *handler.UserHandler
	Categories   *handler.CategoryHandler
	Threads      *handler.ThreadHandler
	Comments     *handler.CommentHandler
	Notifications *handler.NotificationHandler
}

type RouterConfig struct {
	AllowOrigins []string
	StaticRoot   string
	UploadDir    string
}

func NewRouter(h Handlers, authMW *middleware.AuthMiddleware, cfg RouterConfig) http.Handler {
	mux := http.NewServeMux()
	reqAuth := func(fn http.HandlerFunc) http.Handler {
		return authMW.RequireAuth(fn)
	}

	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, _ *http.Request) {
		WriteJSON(w, http.StatusOK, map[string]any{"status": "ok"})
	})

	// Auth
	mux.HandleFunc("POST /api/auth/register", h.Auth.Register)
	mux.HandleFunc("POST /api/auth/login", h.Auth.Login)
	mux.HandleFunc("POST /api/auth/logout", h.Auth.Logout)
	mux.Handle("GET /api/auth/me", reqAuth(h.Auth.Me))

	// Users & Profile
	mux.Handle("GET /api/users/me/profile", reqAuth(h.Users.GetMyProfile))
	mux.Handle("PATCH /api/users/me", reqAuth(h.Users.UpdateProfile))
	mux.Handle("POST /api/users/me/avatar", reqAuth(h.Users.UploadAvatar))
	mux.HandleFunc("GET /api/users/{username}", h.Users.GetProfile)
	mux.Handle("POST /api/users/{username}/follow", reqAuth(h.Users.ToggleFollow))

	// Categories
	mux.HandleFunc("GET /api/categories", h.Categories.List)

	// Threads & Feed
	mux.HandleFunc("GET /api/threads", h.Threads.List)
	mux.Handle("POST /api/threads", reqAuth(h.Threads.Create))
	mux.HandleFunc("GET /api/threads/{id}", h.Threads.Get)
	mux.Handle("PATCH /api/threads/{id}", reqAuth(h.Threads.Update))
	mux.Handle("DELETE /api/threads/{id}", reqAuth(h.Threads.Delete))
	mux.Handle("POST /api/threads/{id}/bump", reqAuth(h.Threads.Bump))
	mux.Handle("POST /api/threads/{id}/like", reqAuth(h.Threads.ToggleLike))
	mux.Handle("POST /api/threads/{id}/repost", reqAuth(h.Threads.ToggleRepost))
	mux.Handle("POST /api/threads/{id}/bookmark", reqAuth(h.Threads.ToggleBookmark))
	mux.Handle("POST /api/threads/{id}/subscribe", reqAuth(h.Threads.ToggleSubscribe))
	mux.Handle("POST /api/threads/{id}/personal", reqAuth(h.Threads.RequestPersonal))

	// Comments
	mux.Handle("POST /api/threads/{id}/comments", reqAuth(h.Comments.Create))
	mux.Handle("PATCH /api/comments/{id}", reqAuth(h.Comments.Update))
	mux.Handle("DELETE /api/comments/{id}", reqAuth(h.Comments.Delete))
	mux.Handle("POST /api/comments/{id}/like", reqAuth(h.Comments.ToggleLike))

	// Recent views
	mux.HandleFunc("GET /api/recent-views", h.Threads.ListRecentViews)
	mux.HandleFunc("DELETE /api/recent-views/{threadId}", h.Threads.DeleteRecentView)
	mux.HandleFunc("DELETE /api/recent-views", h.Threads.ClearRecentViews)

	// Notifications
	mux.Handle("GET /api/notifications", reqAuth(h.Notifications.List))
	mux.Handle("POST /api/notifications/read-all", reqAuth(h.Notifications.MarkAllRead))
	mux.Handle("PATCH /api/notifications/{id}/read", reqAuth(h.Notifications.MarkRead))

	// Reports
	mux.Handle("POST /api/reports", reqAuth(h.Threads.CreateReport))

	// Uploaded files
	if cfg.UploadDir != "" {
		uploadServer := http.StripPrefix("/uploads/", http.FileServer(http.Dir(cfg.UploadDir)))
		mux.Handle("GET /uploads/", uploadServer)
	}

	// Static frontend pages & public assets (strict whitelist, never exposes .env/.git/internal)
	staticRoot := cfg.StaticRoot
	if staticRoot == "" {
		staticRoot = "."
	}
	mux.Handle("/", newStaticFrontendHandler(staticRoot))

	var root http.Handler = mux
	root = authMW.OptionalAuth(root)
	root = middleware.CORS(cfg.AllowOrigins)(root)
	root = middleware.Logger(root)
	root = middleware.Recoverer(root)
	return root
}

func newStaticFrontendHandler(rootDir string) http.Handler {
	allowedHTML := map[string]string{
		"/":             "index.html",
		"/index.html":   "index.html",
		"/post.html":    "post.html",
		"/profile.html": "profile.html",
		"/auth.html":    "auth.html",
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.NotFound(w, r)
			return
		}

		cleanPath := path.Clean("/" + r.URL.Path)
		if htmlFile, ok := allowedHTML[cleanPath]; ok {
			abs := filepath.Join(rootDir, htmlFile)
			f, err := os.Open(abs)
			if err == nil {
				defer f.Close()
				if info, statErr := f.Stat(); statErr == nil && !info.IsDir() {
					http.ServeContent(w, r, htmlFile, info.ModTime(), f)
					return
				}
			}
			http.NotFound(w, r)
			return
		}

		if strings.HasPrefix(cleanPath, "/src/") || strings.HasPrefix(cleanPath, "/img/") {
			rel := strings.TrimPrefix(cleanPath, "/")
			abs := filepath.Join(rootDir, filepath.FromSlash(rel))
			info, err := os.Stat(abs)
			if err == nil && !info.IsDir() {
				http.ServeFile(w, r, abs)
				return
			}
		}

		http.NotFound(w, r)
	})
}
