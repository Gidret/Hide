package service

import (
	"context"
	"log"
	"time"

	"hide-forum/internal/domain"
)

// Scheduler periodically publishes scheduled threads whose scheduled_at has arrived.
type Scheduler struct {
	threads  domain.ThreadService
	interval time.Duration
}

func NewScheduler(threads domain.ThreadService, interval time.Duration) *Scheduler {
	return &Scheduler{
		threads:  threads,
		interval: interval,
	}
}

func (s *Scheduler) Start(ctx context.Context) {
	if s.interval <= 0 {
		s.interval = 15 * time.Second
	}

	// Run once on startup so overdue scheduled threads publish immediately.
	s.tick(ctx)

	ticker := time.NewTicker(s.interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.tick(ctx)
		}
	}
}

func (s *Scheduler) tick(ctx context.Context) {
	runCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	published, err := s.threads.PublishScheduled(runCtx)
	if err != nil {
		log.Printf("[scheduler] publish scheduled threads error: %v", err)
		return
	}
	if published > 0 {
		log.Printf("[scheduler] published %d scheduled thread(s)", published)
	}
}
