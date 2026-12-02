package service

import (
	"context"
	"regexp"
	"strings"
	"unicode/utf8"

	"hide-forum/internal/domain"
)

var displayNameRegex = regexp.MustCompile(`^[\p{L}\p{N}_.-]{3,20}$`)

type UserService struct {
	users         domain.UserRepository
	notifications domain.NotificationRepository
}

func NewUserService(users domain.UserRepository, notifications domain.NotificationRepository) *UserService {
	return &UserService{
		users:         users,
		notifications: notifications,
	}
}

func (s *UserService) GetProfile(ctx context.Context, username string, viewerID uint64) (*domain.ProfileResponse, error) {
	username = strings.TrimSpace(username)
	if username == "" {
		if viewerID == 0 {
			return nil, domain.ErrUnauthorized
		}
		me, err := s.users.GetByID(ctx, viewerID)
		if err != nil {
			return nil, err
		}
		username = me.Username
	}
	return s.users.GetProfile(ctx, username, viewerID)
}

func (s *UserService) UpdateProfile(ctx context.Context, userID uint64, input domain.UpdateProfileInput) (*domain.User, error) {
	user, err := s.users.GetByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	displayName := strings.TrimSpace(input.DisplayName)
	if !displayNameRegex.MatchString(displayName) {
		return nil, domain.NewValidationError("display_name", "Ник должен содержать от 3 до 20 символов (буквы, цифры, _, ., -)")
	}

	bio := strings.TrimSpace(input.Bio)
	if utf8.RuneCountInString(bio) > 160 {
		return nil, domain.NewValidationError("bio", "Описание «О себе» не должно превышать 160 символов")
	}

	location := strings.TrimSpace(input.Location)
	if utf8.RuneCountInString(location) > 40 {
		return nil, domain.NewValidationError("location", "Город не должен превышать 40 символов")
	}

	website := strings.TrimSpace(input.WebsiteURL)
	if website != "" && !strings.HasPrefix(strings.ToLower(website), "http://") && !strings.HasPrefix(strings.ToLower(website), "https://") {
		website = "https://" + website
	}
	if utf8.RuneCountInString(website) > 200 {
		return nil, domain.NewValidationError("website_url", "Ссылка слишком длинная")
	}

	user.DisplayName = displayName
	user.Bio = bio
	user.Location = location
	user.WebsiteURL = website

	if ava := strings.TrimSpace(input.AvatarURL); ava != "" {
		user.AvatarURL = ava
	}
	if banner := strings.TrimSpace(input.BannerURL); banner != "" {
		user.BannerURL = banner
	}

	if err := s.users.UpdateProfile(ctx, user); err != nil {
		return nil, err
	}
	return user, nil
}

func (s *UserService) UpdateAvatar(ctx context.Context, userID uint64, avatarURL string) (*domain.User, error) {
	user, err := s.users.GetByID(ctx, userID)
	if err != nil {
		return nil, err
	}
	user.AvatarURL = avatarURL
	if err := s.users.UpdateProfile(ctx, user); err != nil {
		return nil, err
	}
	return user, nil
}

func (s *UserService) ToggleFollow(ctx context.Context, followerID uint64, targetUsername string) (bool, int, error) {
	target, err := s.users.GetByUsername(ctx, strings.TrimSpace(targetUsername))
	if err != nil {
		return false, 0, err
	}
	if target.ID == followerID {
		return false, 0, domain.NewValidationError("username", "Нельзя подписаться на самого себя")
	}

	following, count, err := s.users.ToggleFollow(ctx, followerID, target.ID)
	if err != nil {
		return false, 0, err
	}

	if following {
		_ = s.notifications.CreateBatch(ctx, []domain.Notification{{
			UserID:   target.ID,
			ActorID:  followerID,
			Type:     "follow",
			EntityID: followerID,
		}})
	}

	return following, count, nil
}

func (s *UserService) TouchLastSeen(ctx context.Context, userID uint64) {
	if userID == 0 {
		return
	}
	_ = s.users.TouchLastSeen(ctx, userID)
}
