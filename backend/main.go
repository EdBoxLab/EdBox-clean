package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"edbox/backend/internal/account"
	"edbox/backend/internal/ai"
	"edbox/backend/internal/chats"
	"edbox/backend/internal/config"
	"edbox/backend/internal/genie"
	"edbox/backend/internal/lessons"
	"edbox/backend/internal/limit"
	"edbox/backend/internal/supabase"
	"edbox/backend/internal/web"
)

func main() {
	if err := run(); err != nil {
		slog.Error("backend stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	settings, err := config.Load()
	if err != nil {
		return err
	}
	db, err := supabase.New(settings.SupabaseURL, settings.AnonKey, settings.ServiceKey)
	if err != nil {
		return err
	}
	var writer ai.Writer = ai.NewRemote(settings.GeminiKeys, settings.GeminiModel, settings.GeminiFast, settings.GroqKeys)
	account.Unlimited = settings.LocalAI
	if settings.LocalAI {
		writer = ai.NewClaude(settings.LocalAIModel)
	}
	if len(settings.LocalCommand) > 0 {
		writer = ai.NewCommand(settings.LocalCommand)
	}
	if settings.RedisURL == "" {
		slog.Warn("no Redis set, so rate limiting is off")
	}

	limiter := func(name string, max int) *limit.Limiter {
		return limit.New(name, settings.RedisURL, settings.RedisToken, max, 10*time.Minute)
	}
	services := []interface {
		Routes(*http.ServeMux)
		Finish(context.Context)
	}{
		lessons.New(db, writer, limiter("ai", 60)),
		chats.New(db),
		genie.New(db, writer, limiter("ai", 60)),
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { web.JSON(w, http.StatusOK, map[string]bool{"ok": true}) })
	for _, service := range services {
		service.Routes(mux)
	}

	protection := http.NewCrossOriginProtection()
	if err := protection.AddTrustedOrigin(settings.AppURL); err != nil {
		return err
	}
	server := &http.Server{
		Addr:              settings.Addr,
		Handler:           web.Log(protection.Handler(mux)),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}

	stop, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	failed := make(chan error, 1)
	go func() { failed <- server.ListenAndServe() }()
	slog.Info("backend ready", "address", settings.Addr, "local_ai", settings.LocalAI)

	select {
	case err := <-failed:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	case <-stop.Done():
		grace, done := context.WithTimeout(context.Background(), 25*time.Second)
		defer done()
		err := server.Shutdown(grace)
		for _, service := range services {
			service.Finish(grace)
		}
		return err
	}
}
