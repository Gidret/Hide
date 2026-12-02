package mysql

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/go-sql-driver/mysql"

	"hide-forum/internal/config"
	"hide-forum/internal/domain"
)

// Open establishes a verified MySQL connection pool, waiting up to ~60s for cold container startup.
func Open(ctx context.Context, cfg *config.Config) (*sql.DB, error) {
	db, err := sql.Open("mysql", cfg.DSN())
	if err != nil {
		return nil, fmt.Errorf("open mysql: %w", err)
	}

	db.SetMaxOpenConns(25)
	db.SetMaxIdleConns(10)
	db.SetConnMaxLifetime(5 * time.Minute)

	const maxAttempts = 30
	var pingErr error
	loggedWait := false

	for attempt := 0; attempt < maxAttempts; attempt++ {
		pingCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
		pingErr = db.PingContext(pingCtx)
		cancel()
		if pingErr == nil {
			return db, nil
		}
		if !loggedWait {
			log.Printf("waiting for mysql at %s:%s (cold start can take 15-30s)...", cfg.DBHost, cfg.DBPort)
			loggedWait = true
		}
		select {
		case <-ctx.Done():
			_ = db.Close()
			return nil, ctx.Err()
		case <-time.After(2 * time.Second):
		}
	}

	_ = db.Close()
	return nil, fmt.Errorf("ping mysql: %w", pingErr)
}

// RunSQLFile executes a multi-statement SQL file using an isolated migration DSN.
func RunSQLFile(ctx context.Context, cfg *config.Config, filePath string) error {
	raw, err := os.ReadFile(filePath)
	if err != nil {
		return fmt.Errorf("read sql file %s: %w", filePath, err)
	}

	migDB, err := sql.Open("mysql", cfg.MigrationDSN())
	if err != nil {
		return fmt.Errorf("open migration db: %w", err)
	}
	defer migDB.Close()

	if _, err := migDB.ExecContext(ctx, string(raw)); err != nil {
		return fmt.Errorf("exec sql file %s: %w", filePath, err)
	}
	return nil
}

// SeedIfEmpty populates initial categories and demo forum content if categories table is empty.
func SeedIfEmpty(ctx context.Context, db *sql.DB, cfg *config.Config, seedPath string) error {
	var count int
	if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM categories`).Scan(&count); err != nil {
		return fmt.Errorf("check categories count: %w", err)
	}
	if count > 0 {
		return nil
	}
	return RunSQLFile(ctx, cfg, seedPath)
}

func withTx(ctx context.Context, db *sql.DB, fn func(*sql.Tx) error) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	if err := fn(tx); err != nil {
		_ = tx.Rollback()
		return err
	}
	return tx.Commit()
}

func isDuplicateErr(err error) bool {
	var mysqlErr *mysql.MySQLError
	return errors.As(err, &mysqlErr) && mysqlErr.Number == 1062
}

func nullTimePtr(nt sql.NullTime) *time.Time {
	if !nt.Valid {
		return nil
	}
	t := nt.Time
	return &t
}

func nullUint64Ptr(ni sql.NullInt64) *uint64 {
	if !ni.Valid {
		return nil
	}
	v := uint64(ni.Int64)
	return &v
}

func parseTagsJSON(raw []byte) []string {
	if len(raw) == 0 {
		return []string{}
	}
	var tags []string
	if err := json.Unmarshal(raw, &tags); err != nil || tags == nil {
		return []string{}
	}
	return tags
}

func mustTagsJSON(tags []string) string {
	if tags == nil {
		tags = []string{}
	}
	b, err := json.Marshal(tags)
	if err != nil {
		return "[]"
	}
	return string(b)
}

// ComputeOnlineStatus populates IsOnline for UserSummary based on last_seen_at.
func buildUserSummary(id uint64, username, displayName, roleBadge, avatarURL string, lastSeen time.Time) domain.UserSummary {
	return domain.UserSummary{
		ID:          id,
		Username:    username,
		DisplayName: displayName,
		RoleBadge:   roleBadge,
		AvatarURL:   avatarURL,
		IsOnline:    time.Since(lastSeen) <= domain.OnlineThreshold,
	}
}
