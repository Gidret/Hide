package handler

import (
	"net/http"

	"hide-forum/internal/domain"
	"hide-forum/internal/transport/http/middleware"
)

type CommentHandler struct {
	comments domain.CommentService
}

func NewCommentHandler(comments domain.CommentService) *CommentHandler {
	return &CommentHandler{comments: comments}
}

func (h *CommentHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	threadID, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	var input domain.CreateCommentInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, err)
		return
	}

	comment, err := h.comments.Create(r.Context(), userID, threadID, input)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"comment": comment})
}

func (h *CommentHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	commentID, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	var input domain.UpdateCommentInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, err)
		return
	}

	comment, err := h.comments.Update(r.Context(), userID, commentID, input)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"comment": comment})
}

func (h *CommentHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	commentID, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	if err := h.comments.Delete(r.Context(), userID, commentID); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *CommentHandler) ToggleLike(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	commentID, err := parseUintParam(r, "id")
	if err != nil {
		writeError(w, err)
		return
	}

	res, err := h.comments.ToggleLike(r.Context(), userID, commentID)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}
