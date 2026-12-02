package handler

import (
	"context"
	"net/http"
	"strconv"

	"hide-forum/internal/domain"
	"hide-forum/internal/transport/http/middleware"
)

type ThreadHandler struct {
	threads domain.ThreadService
}

func NewThreadHandler(threads domain.ThreadService) *ThreadHandler {
	return &ThreadHandler{threads: threads}
}

func (h *ThreadHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	limit, _ := strconv.Atoi(q.Get("limit"))

	filter := domain.ThreadFilter{
		ViewerID: middleware.UserIDFromContext(r.Context()),
		Sort:     q.Get("sort"),
		Category: q.Get("category"),
		Query:    q.Get("q"),
		Filter:   q.Get("filter"),
		Author:   q.Get("author"),
		Tag:      q.Get("tag"),
		Page:     page,
		Limit:    limit,
	}

	res, err := h.threads.List(r.Context(), filter)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *ThreadHandler) Get(w http.ResponseWriter, r *http.Request) {
	id, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	viewerID := middleware.UserIDFromContext(r.Context())
	viewerHash := middleware.ViewerHashFromContext(r.Context())

	thread, err := h.threads.Get(r.Context(), id, viewerID, viewerHash)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"thread": thread})
}

func (h *ThreadHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	var input domain.CreateThreadInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, err)
		return
	}

	thread, err := h.threads.Create(r.Context(), userID, input)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"thread": thread})
}

func (h *ThreadHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	var input domain.UpdateThreadInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, err)
		return
	}

	thread, err := h.threads.Update(r.Context(), userID, id, input)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"thread": thread})
}

func (h *ThreadHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	if err := h.threads.Delete(r.Context(), userID, id); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *ThreadHandler) Bump(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	bumpedAt, err := h.threads.Bump(r.Context(), userID, id)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"bumped_at": bumpedAt})
}

func (h *ThreadHandler) ToggleLike(w http.ResponseWriter, r *http.Request) {
	h.handleToggle(w, r, h.threads.ToggleLike)
}

func (h *ThreadHandler) ToggleRepost(w http.ResponseWriter, r *http.Request) {
	h.handleToggle(w, r, h.threads.ToggleRepost)
}

func (h *ThreadHandler) ToggleBookmark(w http.ResponseWriter, r *http.Request) {
	h.handleToggle(w, r, h.threads.ToggleBookmark)
}

func (h *ThreadHandler) ToggleSubscribe(w http.ResponseWriter, r *http.Request) {
	h.handleToggle(w, r, h.threads.ToggleSubscribe)
}

func (h *ThreadHandler) handleToggle(
	w http.ResponseWriter,
	r *http.Request,
	fn func(ctx context.Context, userID, threadID uint64) (*domain.ToggleResult, error),
) {
	userID := middleware.UserIDFromContext(r.Context())
	id, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	res, err := fn(r.Context(), userID, id)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *ThreadHandler) RequestPersonal(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	if err := h.threads.RequestPersonal(r.Context(), userID, id); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *ThreadHandler) ListRecentViews(w http.ResponseWriter, r *http.Request) {
	viewerHash := middleware.ViewerHashFromContext(r.Context())
	items, err := h.threads.ListRecentViews(r.Context(), viewerHash)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (h *ThreadHandler) DeleteRecentView(w http.ResponseWriter, r *http.Request) {
	viewerHash := middleware.ViewerHashFromContext(r.Context())
	id, err := parseUintParam(r, "threadId")
	if err != nil {
		writeError(w, err)
		return
	}
	if err := h.threads.DeleteRecentView(r.Context(), viewerHash, id); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *ThreadHandler) ClearRecentViews(w http.ResponseWriter, r *http.Request) {
	viewerHash := middleware.ViewerHashFromContext(r.Context())
	if err := h.threads.ClearRecentViews(r.Context(), viewerHash); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *ThreadHandler) CreateReport(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	var input domain.CreateReportInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, err)
		return
	}
	if err := h.threads.CreateReport(r.Context(), userID, input); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"ok": true})
}
