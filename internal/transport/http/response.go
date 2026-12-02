package http

import (
	"encoding/json"
	"errors"
	"net/http"

	"hide-forum/internal/domain"
)

type errorBody struct {
	Error string `json:"error"`
	Field string `json:"field,omitempty"`
}

func WriteJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if payload != nil {
		_ = json.NewEncoder(w).Encode(payload)
	}
}

func WriteError(w http.ResponseWriter, err error) {
	var valErr *domain.ValidationError
	if errors.As(err, &valErr) {
		WriteJSON(w, http.StatusBadRequest, errorBody{Error: valErr.Message, Field: valErr.Field})
		return
	}

	switch {
	case errors.Is(err, domain.ErrValidation):
		WriteJSON(w, http.StatusBadRequest, errorBody{Error: err.Error()})
	case errors.Is(err, domain.ErrUnauthorized):
		WriteJSON(w, http.StatusUnauthorized, errorBody{Error: "Требуется авторизация"})
	case errors.Is(err, domain.ErrForbidden):
		WriteJSON(w, http.StatusForbidden, errorBody{Error: "Недостаточно прав для этого действия"})
	case errors.Is(err, domain.ErrConflict):
		WriteJSON(w, http.StatusConflict, errorBody{Error: err.Error()})
	case errors.Is(err, domain.ErrNotFound):
		WriteJSON(w, http.StatusNotFound, errorBody{Error: "Запрошенный ресурс не найден"})
	default:
		WriteJSON(w, http.StatusInternalServerError, errorBody{Error: "Внутренняя ошибка сервера"})
	}
}

func DecodeJSON(r *http.Request, dst any) error {
	defer r.Body.Close()
	dec := json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20))
	if err := dec.Decode(dst); err != nil {
		return domain.NewValidationError("body", "Некорректный формат JSON")
	}
	return nil
}
