package config

import (
	"bufio"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config holds runtime application configuration loaded from .env and environment variables.
type Config struct {
	AppPort           string
	AppEnv            string
	DBHost            string
	DBPort            string
	DBUser            string
	DBPassword        string
	DBName            string
	JWTSecret         string
	JWTTTL            time.Duration
	CookieSecure      bool
	AutoMigrate       bool
	AutoSeed          bool
	SchedulerInterval time.Duration
	UploadDir         string
	CORSAllowOrigins  []string
}

// Load reads .env if present and constructs Config with defaults.
func Load(envPaths ...string) (*Config, error) {
	if len(envPaths) == 0 {
		envPaths = []string{".env"}
	}
	for _, p := range envPaths {
		_ = loadEnvFile(p)
	}

	ttlHours := getEnvInt("JWT_TTL_HOURS", 168)
	schedSec := getEnvInt("SCHEDULER_INTERVAL_SEC", 15)
	if schedSec < 5 {
		schedSec = 5
	}

	originsRaw := getEnv("CORS_ALLOW_ORIGINS", "http://localhost:8080,http://127.0.0.1:8080")
	var origins []string
	for _, part := range strings.Split(originsRaw, ",") {
		trimmed := strings.TrimSpace(part)
		if trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	cfg := &Config{
		AppPort:           getEnv("APP_PORT", "8080"),
		AppEnv:            getEnv("APP_ENV", "development"),
		DBHost:            getEnv("DB_HOST", "127.0.0.1"),
		DBPort:            getEnv("DB_PORT", "3306"),
		DBUser:            getEnv("DB_USER", "hide"),
		DBPassword:        getEnv("DB_PASSWORD", "hide_secret"),
		DBName:            getEnv("DB_NAME", "hide_forum"),
		JWTSecret:         getEnv("JWT_SECRET", "hide-forum-dev-jwt-secret-change-me-in-production"),
		JWTTTL:            time.Duration(ttlHours) * time.Hour,
		CookieSecure:      getEnvBool("COOKIE_SECURE", false),
		AutoMigrate:       getEnvBool("AUTO_MIGRATE", true),
		AutoSeed:          getEnvBool("AUTO_SEED", true),
		SchedulerInterval: time.Duration(schedSec) * time.Second,
		UploadDir:         getEnv("UPLOAD_DIR", "./uploads"),
		CORSAllowOrigins:  origins,
	}

	if cfg.JWTSecret == "" {
		return nil, fmt.Errorf("JWT_SECRET must not be empty")
	}
	return cfg, nil
}

// DSN returns a standard MySQL DSN without multiStatements enabled.
func (c *Config) DSN() string {
	return fmt.Sprintf(
		"%s:%s@tcp(%s:%s)/%s?parseTime=true&loc=UTC&charset=utf8mb4,utf8&collation=utf8mb4_unicode_ci",
		c.DBUser, c.DBPassword, c.DBHost, c.DBPort, c.DBName,
	)
}

// MigrationDSN returns a MySQL DSN with multiStatements=true for running SQL migration scripts.
func (c *Config) MigrationDSN() string {
	return c.DSN() + "&multiStatements=true"
}

func loadEnvFile(path string) error {
	f, err := os.Open(path)
	if err != nil {
		return err
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		line = strings.TrimPrefix(line, "export ")
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key := strings.TrimSpace(k)
		val := strings.TrimSpace(v)
		if len(val) >= 2 && ((val[0] == '"' && val[len(val)-1] == '"') || (val[0] == '\'' && val[len(val)-1] == '\'')) {
			val = val[1 : len(val)-1]
		}
		if _, exists := os.LookupEnv(key); !exists {
			_ = os.Setenv(key, val)
		}
	}
	return scanner.Err()
}

func getEnv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && strings.TrimSpace(v) != "" {
		return strings.TrimSpace(v)
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	v := getEnv(key, "")
	if v == "" {
		return fallback
	}
	n, err := strconv.Atoi(v)
	if err != nil {
		return fallback
	}
	return n
}

func getEnvBool(key string, fallback bool) bool {
	v := getEnv(key, "")
	if v == "" {
		return fallback
	}
	b, err := strconv.ParseBool(v)
	if err != nil {
		return fallback
	}
	return b
}
