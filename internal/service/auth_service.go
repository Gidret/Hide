package service

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/mail"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"

	"hide-forum/internal/domain"
)

var usernameRegex = regexp.MustCompile(`^[\p{L}\p{N}_.-]{3,32}$`)

type AuthService struct {
	users     domain.UserRepository
	jwtSecret []byte
	jwtTTL    time.Duration
}

func NewAuthService(users domain.UserRepository, jwtSecret string, jwtTTL time.Duration) *AuthService {
	return &AuthService{
		users:     users,
		jwtSecret: []byte(jwtSecret),
		jwtTTL:    jwtTTL,
	}
}

func (s *AuthService) Register(ctx context.Context, input domain.RegisterInput) (*domain.User, string, error) {
	username := strings.TrimSpace(input.Username)
	email := strings.TrimSpace(strings.ToLower(input.Email))
	password := input.Password

	if !usernameRegex.MatchString(username) {
		return nil, "", domain.NewValidationError("username", "Никнейм должен содержать от 3 до 32 символов (буквы, цифры, _, ., -)")
	}
	if _, err := mail.ParseAddress(email); err != nil || !strings.Contains(email, ".") {
		return nil, "", domain.NewValidationError("email", "Укажите корректный email")
	}
	if len(password) < 6 {
		return nil, "", domain.NewValidationError("password", "Пароль должен содержать минимум 6 символов")
	}
	if input.ConfirmPassword != "" && input.ConfirmPassword != password {
		return nil, "", domain.NewValidationError("confirm_password", "Пароли не совпадают")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, "", fmt.Errorf("hash password: %w", err)
	}

	user := &domain.User{
		Username:           username,
		Email:              email,
		PasswordHash:       string(hash),
		DisplayName:        username,
		RoleBadge:          "Автор",
		AvatarURL:          "img/avatar-default.svg",
		EmailNotifications: input.EmailNotifications,
	}

	if err := s.users.Create(ctx, user); err != nil {
		return nil, "", err
	}

	token, err := s.issueToken(user.ID, s.jwtTTL)
	if err != nil {
		return nil, "", err
	}
	return user, token, nil
}

func (s *AuthService) Login(ctx context.Context, input domain.LoginInput) (*domain.User, string, error) {
	identifier := strings.TrimSpace(input.Email)
	if identifier == "" || input.Password == "" {
		return nil, "", domain.NewValidationError("email", "Введите email (или никнейм) и пароль")
	}

	var (
		user *domain.User
		err  error
	)
	if strings.Contains(identifier, "@") {
		user, err = s.users.GetByEmail(ctx, identifier)
	} else {
		user, err = s.users.GetByUsername(ctx, identifier)
	}
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			log.Printf("[auth] login failed: user %q not found", identifier)
			return nil, "", domain.NewValidationError("email", "Пользователь с таким email или никнеймом не найден")
		}
		return nil, "", err
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(input.Password)); err != nil {
		log.Printf("[auth] login failed: invalid password for user %q", user.Username)
		return nil, "", domain.NewValidationError("password", "Неверный пароль")
	}

	_ = s.users.TouchLastSeen(ctx, user.ID)
	user.LastSeenAt = time.Now().UTC()
	user.IsOnline = true

	ttl := s.jwtTTL
	if input.Remember && ttl < 30*24*time.Hour {
		ttl = 30 * 24 * time.Hour
	}

	token, err := s.issueToken(user.ID, ttl)
	if err != nil {
		return nil, "", err
	}
	return user, token, nil
}

func (s *AuthService) issueToken(userID uint64, ttl time.Duration) (string, error) {
	now := time.Now().UTC()
	claims := jwt.RegisteredClaims{
		Subject:   strconv.FormatUint(userID, 10),
		IssuedAt:  jwt.NewNumericDate(now),
		ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(s.jwtSecret)
}

func (s *AuthService) ParseToken(tokenStr string) (uint64, error) {
	token, err := jwt.ParseWithClaims(tokenStr, &jwt.RegisteredClaims{}, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", t.Header["alg"])
		}
		return s.jwtSecret, nil
	})
	if err != nil || !token.Valid {
		return 0, domain.ErrUnauthorized
	}

	claims, ok := token.Claims.(*jwt.RegisteredClaims)
	if !ok || claims.Subject == "" {
		return 0, domain.ErrUnauthorized
	}
	id, err := strconv.ParseUint(claims.Subject, 10, 64)
	if err != nil || id == 0 {
		return 0, domain.ErrUnauthorized
	}
	return id, nil
}

func (s *AuthService) GetCurrentUser(ctx context.Context, userID uint64) (*domain.User, error) {
	return s.users.GetByID(ctx, userID)
}
