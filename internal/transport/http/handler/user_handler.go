package handler

import (
	"crypto/rand"
	"encoding/hex"
	"io"
	"net/http"
	"os"
	"path/filepath"

	"hide-forum/internal/domain"
	"hide-forum/internal/transport/http/middleware"
)

const maxAvatarSize = 2 << 20 // 2 MB

type UserHandler struct {
	users     domain.UserService
	uploadDir string
}

func NewUserHandler(users domain.UserService, uploadDir string) *UserHandler {
	return &UserHandler{
		users:     users,
		uploadDir: uploadDir,
	}
}

func (h *UserHandler) GetProfile(w http.ResponseWriter, r *http.Request) {
	viewerID := middleware.UserIDFromContext(r.Context())
	username := r.PathValue("username")

	profile, err := h.users.GetProfile(r.Context(), username, viewerID)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, profile)
}

func (h *UserHandler) GetMyProfile(w http.ResponseWriter, r *http.Request) {
	viewerID := middleware.UserIDFromContext(r.Context())
	profile, err := h.users.GetProfile(r.Context(), "", viewerID)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, profile)
}

func (h *UserHandler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	var input domain.UpdateProfileInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, err)
		return
	}

	user, err := h.users.UpdateProfile(r.Context(), userID, input)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": user})
}

func (h *UserHandler) UploadAvatar(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	r.Body = http.MaxBytesReader(w, r.Body, maxAvatarSize+64*1024)

	if err := r.ParseMultipartForm(maxAvatarSize); err != nil {
		writeError(w, domain.NewValidationError("avatar", "Файл больше 2 МБ или некорректен"))
		return
	}

	file, header, err := r.FormFile("avatar")
	if err != nil {
		writeError(w, domain.NewValidationError("avatar", "Выберите изображение"))
		return
	}
	defer file.Close()

	if header.Size > maxAvatarSize {
		writeError(w, domain.NewValidationError("avatar", "Файл больше 2 МБ"))
		return
	}

	buf := make([]byte, 512)
	n, err := file.Read(buf)
	if err != nil && err != io.EOF {
		writeError(w, domain.NewValidationError("avatar", "Не удалось прочитать файл"))
		return
	}
	contentType := http.DetectContentType(buf[:n])
	var ext string
	switch contentType {
	case "image/png":
		ext = ".png"
	case "image/jpeg":
		ext = ".jpg"
	case "image/webp":
		ext = ".webp"
	default:
		writeError(w, domain.NewValidationError("avatar", "Поддерживаются только PNG, JPG и WEBP"))
		return
	}

	if _, err := file.Seek(0, io.SeekStart); err != nil {
		writeError(w, err)
		return
	}

	avatarsDir := filepath.Join(h.uploadDir, "avatars")
	if err := os.MkdirAll(avatarsDir, 0o755); err != nil {
		writeError(w, err)
		return
	}

	rnd := make([]byte, 12)
	_, _ = rand.Read(rnd)
	filename := hex.EncodeToString(rnd) + ext
	targetPath := filepath.Join(avatarsDir, filename)

	dst, err := os.Create(targetPath)
	if err != nil {
		writeError(w, err)
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		writeError(w, err)
		return
	}

	avatarURL := "/uploads/avatars/" + filename
	user, err := h.users.UpdateAvatar(r.Context(), userID, avatarURL)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"avatar_url": avatarURL,
		"user":       user,
	})
}

func (h *UserHandler) ToggleFollow(w http.ResponseWriter, r *http.Request) {
	followerID := middleware.UserIDFromContext(r.Context())
	targetUsername := r.PathValue("username")

	following, count, err := h.users.ToggleFollow(r.Context(), followerID, targetUsername)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"following":       following,
		"followers_count": count,
	})
}
