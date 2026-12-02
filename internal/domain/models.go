package domain

import "time"

const OnlineThreshold = 5 * time.Minute

type User struct {
	ID                 uint64    `json:"id"`
	Username           string    `json:"username"`
	Email              string    `json:"email,omitempty"`
	PasswordHash       string    `json:"-"`
	DisplayName        string    `json:"display_name"`
	RoleBadge          string    `json:"role_badge"`
	Bio                string    `json:"bio"`
	Location           string    `json:"location"`
	WebsiteURL         string    `json:"website_url"`
	AvatarURL          string    `json:"avatar_url"`
	BannerURL          string    `json:"banner_url"`
	EmailNotifications bool      `json:"email_notifications"`
	LastSeenAt         time.Time `json:"last_seen_at"`
	CreatedAt          time.Time `json:"created_at"`
	IsOnline           bool      `json:"is_online"`
}

func (u *User) ComputeOnline(now time.Time) {
	u.IsOnline = now.Sub(u.LastSeenAt) <= OnlineThreshold
}

type UserSummary struct {
	ID          uint64 `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	RoleBadge   string `json:"role_badge"`
	AvatarURL   string `json:"avatar_url"`
	IsOnline    bool   `json:"is_online"`
}

type Category struct {
	ID           uint64 `json:"id"`
	GroupKey     string `json:"group_key"`
	GroupName    string `json:"group_name"`
	Name         string `json:"name"`
	Slug         string `json:"slug"`
	Icon         string `json:"icon"`
	RulesText    string `json:"rules_text"`
	SortOrder    int    `json:"sort_order"`
	ThreadsCount int    `json:"threads_count"`
}

type CommentPreview struct {
	ID        uint64      `json:"id"`
	Content   string      `json:"content"`
	CreatedAt time.Time   `json:"created_at"`
	Author    UserSummary `json:"author"`
}

type Thread struct {
	ID                   uint64          `json:"id"`
	AuthorID             uint64          `json:"author_id"`
	CategoryID           uint64          `json:"category_id"`
	Title                string          `json:"title"`
	Content              string          `json:"content"`
	Tags                 []string        `json:"tags"`
	Status               string          `json:"status"`
	ScheduledAt          *time.Time      `json:"scheduled_at,omitempty"`
	PublishedAt          *time.Time      `json:"published_at,omitempty"`
	NotifySubscribers    bool            `json:"notify_subscribers"`
	HideContacts         bool            `json:"hide_contacts"`
	AllowPersonalRequest bool            `json:"allow_personal_request"`
	IsPinned             bool            `json:"is_pinned"`
	ViewsCount           uint            `json:"views_count"`
	LikesCount           uint            `json:"likes_count"`
	CommentsCount        uint            `json:"comments_count"`
	RepostsCount         uint            `json:"reposts_count"`
	BumpedAt             time.Time       `json:"bumped_at"`
	CreatedAt            time.Time       `json:"created_at"`
	UpdatedAt            time.Time       `json:"updated_at"`
	Author               UserSummary     `json:"author"`
	Category             Category        `json:"category"`
	IsLiked              bool            `json:"is_liked"`
	IsReposted           bool            `json:"is_reposted"`
	IsBookmarked         bool            `json:"is_bookmarked"`
	IsSubscribed         bool            `json:"is_subscribed"`
	IsFollowingAuthor    bool            `json:"is_following_author"`
	PersonalRequested    bool            `json:"personal_requested"`
	LastComment          *CommentPreview `json:"last_comment,omitempty"`
	Comments             []Comment       `json:"comments,omitempty"`
}

type Comment struct {
	ID         uint64      `json:"id"`
	ThreadID   uint64      `json:"thread_id"`
	UserID     uint64      `json:"user_id"`
	ParentID   *uint64     `json:"parent_id,omitempty"`
	Content    string      `json:"content"`
	IsEdited   bool        `json:"is_edited"`
	LikesCount uint        `json:"likes_count"`
	IsLiked    bool        `json:"is_liked"`
	CreatedAt  time.Time   `json:"created_at"`
	UpdatedAt  time.Time   `json:"updated_at"`
	Author     UserSummary `json:"author"`
}

type RecentViewItem struct {
	ThreadID uint64    `json:"id"`
	Title    string    `json:"title"`
	ViewedAt time.Time `json:"viewed_at"`
}

type Notification struct {
	ID          uint64      `json:"id"`
	UserID      uint64      `json:"user_id"`
	ActorID     uint64      `json:"actor_id"`
	Type        string      `json:"type"`
	EntityID    uint64      `json:"entity_id"`
	CommentID   *uint64     `json:"comment_id,omitempty"`
	TargetTitle string      `json:"target_title"`
	Snippet     string      `json:"snippet"`
	Href        string      `json:"href"`
	IsRead      bool        `json:"is_read"`
	CreatedAt   time.Time   `json:"created_at"`
	Actor       UserSummary `json:"actor"`
}

type ProfileStats struct {
	PostsCount           int `json:"posts_count"`
	FollowersCount       int `json:"followers_count"`
	FollowingCount       int `json:"following_count"`
	LikesGivenCount      int `json:"likes_given_count"`
	LikesReceivedCount   int `json:"likes_received_count"`
	RepostsGivenCount    int `json:"reposts_given_count"`
	RepostsReceivedCount int `json:"reposts_received_count"`
}

type PersonItem struct {
	ID             uint64 `json:"id"`
	Username       string `json:"username"`
	DisplayName    string `json:"display_name"`
	RoleBadge      string `json:"role_badge"`
	Bio            string `json:"bio"`
	AvatarURL      string `json:"avatar_url"`
	IsOnline       bool   `json:"is_online"`
	PostsCount     int    `json:"posts_count"`
	FollowersCount int    `json:"followers_count"`
	IsFollowing    bool   `json:"is_following"`
	IsMutual       bool   `json:"is_mutual"`
}

type ProfileActivityThread struct {
	Thread   Thread    `json:"thread"`
	ActionAt time.Time `json:"action_at"`
}

type ProfileResponse struct {
	User        User                    `json:"user"`
	IsOwn       bool                    `json:"is_own"`
	IsFollowing bool                    `json:"is_following"`
	Stats       ProfileStats            `json:"stats"`
	Posts       []Thread                `json:"posts"`
	Followers   []PersonItem            `json:"followers"`
	Following   []PersonItem            `json:"following"`
	Likes       []ProfileActivityThread `json:"likes"`
	Reposts     []ProfileActivityThread `json:"reposts"`
}

type RegisterInput struct {
	Username           string `json:"username"`
	Email              string `json:"email"`
	Password           string `json:"password"`
	ConfirmPassword    string `json:"confirm_password"`
	EmailNotifications bool   `json:"notifications"`
}

type LoginInput struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

type UpdateProfileInput struct {
	DisplayName string `json:"display_name"`
	Bio         string `json:"bio"`
	Location    string `json:"location"`
	WebsiteURL  string `json:"website_url"`
	AvatarURL   string `json:"avatar_url"`
	BannerURL   string `json:"banner_url"`
}

type CreateThreadInput struct {
	CategoryID           uint64   `json:"category_id"`
	Category             string   `json:"category"`
	Title                string   `json:"title"`
	Content              string   `json:"content"`
	Tags                 []string `json:"tags"`
	ScheduledAt          string   `json:"scheduled_at"`
	NotifySubscribers    *bool    `json:"notify_subscribers"`
	HideContacts         bool     `json:"hide_contacts"`
	AllowPersonalRequest *bool    `json:"allow_personal_request"`
	SubscribeThread      *bool    `json:"subscribe_thread"`
}

type UpdateThreadInput struct {
	Title   string   `json:"title"`
	Content string   `json:"content"`
	Tags    []string `json:"tags"`
}

type ThreadFilter struct {
	ViewerID uint64
	Sort     string // "new", "old", "popular"
	Category string // slug or name
	Query    string
	Filter   string // "", "my", "bookmarks"
	Author   string
	Tag      string
	Page     int
	Limit    int
}

type FeedMeta struct {
	Page         int  `json:"page"`
	Limit        int  `json:"limit"`
	Total        int  `json:"total"`
	HasMore      bool `json:"has_more"`
	MyCount      int  `json:"my_count"`
	BookmarkCount int `json:"bookmark_count"`
}

type FeedListResponse struct {
	Threads []Thread `json:"threads"`
	Meta    FeedMeta `json:"meta"`
}

type CreateCommentInput struct {
	ParentID *uint64 `json:"parent_id"`
	Content  string  `json:"content"`
}

type UpdateCommentInput struct {
	Content string `json:"content"`
}

type CreateReportInput struct {
	TargetType string `json:"target_type"`
	TargetID   uint64 `json:"target_id"`
	Reason     string `json:"reason"`
	Details    string `json:"details"`
}

type ToggleResult struct {
	Active bool `json:"active"`
	Count  uint `json:"count"`
}

type NotificationListResponse struct {
	Notifications []Notification `json:"notifications"`
	UnreadCount   int            `json:"unread_count"`
}
