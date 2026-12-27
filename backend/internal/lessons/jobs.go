package lessons

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"runtime/debug"
	"strings"
	"sync"
	"time"

	"edbox/backend/internal/web"
)

const (
	jobLimit  = 5 * time.Minute
	heartbeat = 10 * time.Second
)

type job struct {
	mu       sync.Mutex
	progress Progress
	changed  chan struct{}
	done     chan struct{}
	result   map[string]any
	err      error
}

func (j *job) report(progress Progress) {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.progress.same(progress) {
		return
	}
	j.progress = progress
	close(j.changed)
	j.changed = make(chan struct{})
}

func (j *job) look() (Progress, <-chan struct{}) {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.progress, j.changed
}

type jobs struct {
	mu      sync.Mutex
	running map[string]*job
	wait    sync.WaitGroup
}

func newJobs() *jobs { return &jobs{running: map[string]*job{}} }

func (q *jobs) join(ctx context.Context, key string, work func(context.Context, func(Progress)) (map[string]any, error)) *job {
	q.mu.Lock()
	defer q.mu.Unlock()
	if current, ok := q.running[key]; ok {
		return current
	}
	kind, _, _ := strings.Cut(key, ":")
	j := &job{changed: make(chan struct{}), done: make(chan struct{})}
	q.running[key] = j
	q.wait.Add(1)
	go func() {
		defer q.wait.Done()
		defer func() {
			if value := recover(); value != nil {
				slog.Error("job crashed", "value", value, "stack", string(debug.Stack()))
				j.err = errors.New("job crashed")
			}
			q.mu.Lock()
			delete(q.running, key)
			q.mu.Unlock()
			close(j.done)
		}()
		ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), jobLimit)
		defer cancel()
		started := time.Now()
		if j.result, j.err = work(ctx, j.report); j.err != nil {
			slog.Error("job failed", "job", kind, "took", time.Since(started).Round(time.Second).String(), "error", j.err, "cause", errors.Unwrap(j.err))
		}
	}()
	return j
}

func (q *jobs) finish(ctx context.Context) {
	done := make(chan struct{})
	go func() { q.wait.Wait(); close(done) }()
	select {
	case <-done:
	case <-ctx.Done():
	}
}

func (j *job) stream(w http.ResponseWriter, r *http.Request, sorry string) {
	w.Header().Set("Content-Type", "application/x-ndjson")
	w.Header().Set("Cache-Control", "no-store, no-transform")
	w.Header().Set("X-Accel-Buffering", "no")
	controller := http.NewResponseController(w)
	encoder := json.NewEncoder(w)
	send := func(event map[string]any) bool {
		return encoder.Encode(event) == nil && controller.Flush() == nil
	}

	beat := time.NewTicker(heartbeat)
	defer beat.Stop()
	for {
		progress, changed := j.look()
		if !send(map[string]any{"type": "progress", "progress": progress}) {
			return
		}
		select {
		case <-j.done:
			if j.err != nil {
				var failure *web.Failure
				message := sorry
				if errors.As(j.err, &failure) {
					message = failure.Message
				}
				send(map[string]any{"type": "error", "error": message})
				return
			}
			event := map[string]any{"type": "done"}
			for name, value := range j.result {
				event[name] = value
			}
			send(event)
			return
		case <-changed:
		case <-beat.C:
		case <-r.Context().Done():
			return
		}
	}
}
