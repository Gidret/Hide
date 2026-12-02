package middleware

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"net"
	"net/http"
	"strconv"
	"strings"

	"hide-forum/internal/domain"
)

const AuthCookieName = "hide_token"

type ctxKey string

const (
	userIDCtxKey     ctxKey = "user_id"
	viewerHashCtxKey ctxKey = "viewer_hash"
)

type AuthMiddleware struct {
	auth  domain.AuthService
	users domain.UserService
}

func NewAuthMiddleware(auth domain.AuthService, users domain.UserService) *AuthMiddleware {
	return &AuthMiddleware{
		auth:  auth,
		users: users,
	}
}

// OptionalAuth attaches authenticated user_id (if valid token present) and viewer_hash to context.
func (m *AuthMiddleware) OptionalAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		var userID uint64

		if token := extractToken(r); token != "" {
			if parsedID, err := m.auth.ParseToken(token); err == nil {
				userID = parsedID
				ctx = context.WithValue(ctx, userIDCtxKey, userID)
				if m.users != nil {
					go m.users.TouchLastSeen(context.Background(), userID)
				}
			}
		}

		vHash := computeViewerHash(userID, r)
		ctx = context.WithValue(ctx, viewerHashCtxKey, vHash)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// RequireAuth blocks unauthenticated requests with 401 JSON.
func (m *AuthMiddleware) RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if UserIDFromContext(r.Context()) == 0 {
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte(`{"error":"Требуется авторизация"}`))
			return
		}
		next.ServeHTTP(w, r)
	})
}

func UserIDFromContext(ctx context.Context) uint64 {
	v, _ := ctx.Value(userIDCtxKey).(uint64)
	return v
}

func ViewerHashFromContext(ctx context.Context) string {
	v, _ := ctx.Value(viewerHashCtxKey).(string)
	return v
}

func extractToken(r *http.Request) string {
	if c, err := r.Cookie(AuthCookieName); err == nil && strings.TrimSpace(c.Value) != "" {
		return strings.TrimSpace(c.Value)
	}
	authz := strings.TrimSpace(r.Header.Get("Authorization"))
	if strings.HasPrefix(strings.ToLower(authz), "bearer ") {
		return strings.TrimSpace(authz[7:])
	}
	return ""
}

func computeViewerHash(userID uint64, r *http.Request) string {
	var raw string
	if userID > 0 {
		raw = "u:" + strconv.FormatUint(userID, 10)
	} else {
		raw = "g:" + clientIP(r) + "|" + r.UserAgent()
	}
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

func clientIP(r *http.Request) string {
	if xff := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); xff != "" {
		if first, _, ok := strings.Cut(xff, ","); ok {
			return strings.TrimSpace(first)
		}
		return xff
	}
	if xri := strings.TrimSpace(r.Header.Get("X-Real-IP")); xri != "" {
		return xri
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil {
		return host
	}
	return r.RemoteAddr
}
