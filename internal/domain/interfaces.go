package domain

import (
	"context"
	"time"
)

type UserRepository interface {
	Create(ctx context.Context, user *User) error
	GetByID(ctx context.Context, id uint64) (*User, error)
	GetByEmail(ctx context.Context, email string) (*User, error)
	GetByUsername(ctx context.Context, username string) (*User, error)
	UpdateProfile(ctx context.Context, user *User) error
	TouchLastSeen(ctx context.Context, userID uint64) error
	ToggleFollow(ctx context.Context, followerID, followingID uint64) (following bool, followersCount int, err error)
	GetProfile(ctx context.Context, targetUsername string, viewerID uint64) (*ProfileResponse, error)
	ListFollowerIDs(ctx context.Context, userID uint64) ([]uint64, error)
}

type CategoryRepository interface {
	ListWithCounts(ctx context.Context) ([]Category, error)
	GetByID(ctx context.Context, id uint64) (*Category, error)
	GetBySlugOrName(ctx context.Context, key string) (*Category, error)
}

type ThreadRepository interface {
	Create(ctx context.Context, thread *Thread, subscribeAuthor bool) error
	GetByID(ctx context.Context, id uint64, viewerID uint64) (*Thread, error)
	List(ctx context.Context, filter ThreadFilter) (*FeedListResponse, error)
	Update(ctx context.Context, thread *Thread) error
	Delete(ctx context.Context, id uint64) error
	Bump(ctx context.Context, id uint64) (time.Time, error)
	ToggleLike(ctx context.Context, userID, threadID uint64) (*ToggleResult, uint64, error)
	ToggleRepost(ctx context.Context, userID, threadID uint64) (*ToggleResult, uint64, error)
	ToggleBookmark(ctx context.Context, userID, threadID uint64) (*ToggleResult, error)
	ToggleSubscribe(ctx context.Context, userID, threadID uint64) (*ToggleResult, error)
	RequestPersonal(ctx context.Context, userID, threadID uint64) (authorID uint64, created bool, err error)
	RecordView(ctx context.Context, threadID uint64, userID *uint64, viewerHash string) (incremented bool, viewsCount uint, err error)
	ListRecentViews(ctx context.Context, viewerHash string, limit int) ([]RecentViewItem, error)
	DeleteRecentView(ctx context.Context, viewerHash string, threadID uint64) error
	ClearRecentViews(ctx context.Context, viewerHash string) error
	PublishDueScheduled(ctx context.Context, now time.Time) ([]Thread, error)
	CreateReport(ctx context.Context, report *CreateReportInput, reporterID uint64) error
}

type CommentRepository interface {
	Create(ctx context.Context, comment *Comment) (*Comment, uint64, *uint64, error)
	ListByThread(ctx context.Context, threadID uint64, viewerID uint64) ([]Comment, error)
	GetByID(ctx context.Context, id uint64) (*Comment, error)
	Update(ctx context.Context, comment *Comment) error
	Delete(ctx context.Context, id uint64) error
	ToggleLike(ctx context.Context, userID, commentID uint64) (*ToggleResult, error)
	ListThreadSubscriberIDs(ctx context.Context, threadID uint64) ([]uint64, error)
}

type NotificationRepository interface {
	CreateBatch(ctx context.Context, notifications []Notification) error
	ListForUser(ctx context.Context, userID uint64, limit int) (*NotificationListResponse, error)
	MarkRead(ctx context.Context, userID, notificationID uint64) error
	MarkAllRead(ctx context.Context, userID uint64) error
}

type AuthService interface {
	Register(ctx context.Context, input RegisterInput) (*User, string, error)
	Login(ctx context.Context, input LoginInput) (*User, string, error)
	ParseToken(tokenStr string) (uint64, error)
	GetCurrentUser(ctx context.Context, userID uint64) (*User, error)
}

type UserService interface {
	GetProfile(ctx context.Context, username string, viewerID uint64) (*ProfileResponse, error)
	UpdateProfile(ctx context.Context, userID uint64, input UpdateProfileInput) (*User, error)
	UpdateAvatar(ctx context.Context, userID uint64, avatarURL string) (*User, error)
	ToggleFollow(ctx context.Context, followerID uint64, targetUsername string) (following bool, followersCount int, err error)
	TouchLastSeen(ctx context.Context, userID uint64)
}

type CategoryService interface {
	List(ctx context.Context) ([]Category, error)
}

type ThreadService interface {
	Create(ctx context.Context, authorID uint64, input CreateThreadInput) (*Thread, error)
	Get(ctx context.Context, threadID uint64, viewerID uint64, viewerHash string) (*Thread, error)
	List(ctx context.Context, filter ThreadFilter) (*FeedListResponse, error)
	Update(ctx context.Context, userID, threadID uint64, input UpdateThreadInput) (*Thread, error)
	Delete(ctx context.Context, userID, threadID uint64) error
	Bump(ctx context.Context, userID, threadID uint64) (time.Time, error)
	ToggleLike(ctx context.Context, userID, threadID uint64) (*ToggleResult, error)
	ToggleRepost(ctx context.Context, userID, threadID uint64) (*ToggleResult, error)
	ToggleBookmark(ctx context.Context, userID, threadID uint64) (*ToggleResult, error)
	ToggleSubscribe(ctx context.Context, userID, threadID uint64) (*ToggleResult, error)
	RequestPersonal(ctx context.Context, userID, threadID uint64) error
	ListRecentViews(ctx context.Context, viewerHash string) ([]RecentViewItem, error)
	DeleteRecentView(ctx context.Context, viewerHash string, threadID uint64) error
	ClearRecentViews(ctx context.Context, viewerHash string) error
	PublishScheduled(ctx context.Context) (int, error)
	CreateReport(ctx context.Context, userID uint64, input CreateReportInput) error
}

type CommentService interface {
	Create(ctx context.Context, userID, threadID uint64, input CreateCommentInput) (*Comment, error)
	Update(ctx context.Context, userID, commentID uint64, input UpdateCommentInput) (*Comment, error)
	Delete(ctx context.Context, userID, commentID uint64) error
	ToggleLike(ctx context.Context, userID, commentID uint64) (*ToggleResult, error)
}

type NotificationService interface {
	List(ctx context.Context, userID uint64, limit int) (*NotificationListResponse, error)
	MarkRead(ctx context.Context, userID, notificationID uint64) error
	MarkAllRead(ctx context.Context, userID uint64) error
}
