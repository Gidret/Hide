package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"hide-forum/internal/config"
	"hide-forum/internal/repository/mysql"
	"hide-forum/internal/service"
	transporthttp "hide-forum/internal/transport/http"
	"hide-forum/internal/transport/http/handler"
	"hide-forum/internal/transport/http/middleware"
)

func main() {
	cfg, err := config.Load(".env")
	if err != nil {
		log.Fatalf("config load: %v", err)
	}

	if err := os.MkdirAll(filepath.Join(cfg.UploadDir, "avatars"), 0o755); err != nil {
		log.Fatalf("create upload dir: %v", err)
	}

	rootCtx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	db, err := mysql.Open(rootCtx, cfg)
	if err != nil {
		log.Fatalf("mysql connect: %v", err)
	}
	defer db.Close()

	if cfg.AutoMigrate {
		if err := mysql.RunSQLFile(rootCtx, cfg, filepath.Join("migrations", "001_init.up.sql")); err != nil {
			log.Fatalf("auto migrate: %v", err)
		}
	}
	if cfg.AutoSeed {
		if err := mysql.SeedIfEmpty(rootCtx, db, cfg, filepath.Join("migrations", "seed.sql")); err != nil {
			log.Fatalf("auto seed: %v", err)
		}
	}

	userRepo := mysql.NewUserRepo(db)
	catRepo := mysql.NewCategoryRepo(db)
	threadRepo := mysql.NewThreadRepo(db)
	commentRepo := mysql.NewCommentRepo(db)
	notifRepo := mysql.NewNotificationRepo(db)

	authSvc := service.NewAuthService(userRepo, cfg.JWTSecret, cfg.JWTTTL)
	userSvc := service.NewUserService(userRepo, notifRepo)
	catSvc := service.NewCategoryService(catRepo)
	threadSvc := service.NewThreadService(threadRepo, catRepo, commentRepo, userRepo, notifRepo)
	commentSvc := service.NewCommentService(commentRepo, notifRepo)
	notifSvc := service.NewNotificationService(notifRepo)

	scheduler := service.NewScheduler(threadSvc, cfg.SchedulerInterval)
	go scheduler.Start(rootCtx)

	authMW := middleware.NewAuthMiddleware(authSvc, userSvc)
	router := transporthttp.NewRouter(
		transporthttp.Handlers{
			Auth:          handler.NewAuthHandler(authSvc, cfg.JWTTTL, cfg.CookieSecure),
			Users:         handler.NewUserHandler(userSvc, cfg.UploadDir),
			Categories:    handler.NewCategoryHandler(catSvc),
			Threads:       handler.NewThreadHandler(threadSvc),
			Comments:      handler.NewCommentHandler(commentSvc),
			Notifications: handler.NewNotificationHandler(notifSvc),
		},
		authMW,
		transporthttp.RouterConfig{
			AllowOrigins: cfg.CORSAllowOrigins,
			StaticRoot:   ".",
			UploadDir:    cfg.UploadDir,
		},
	)

	srv := &http.Server{
		Addr:              ":" + cfg.AppPort,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("Hide forum server listening on http://localhost:%s", cfg.AppPort)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("http listen: %v", err)
		}
	}()

	<-rootCtx.Done()
	log.Println("shutting down server...")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("server shutdown error: %v", err)
	}
}
