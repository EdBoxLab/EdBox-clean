package genie

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"reflect"
	"strings"
	"sync"
	"time"

	"edbox/backend/internal/account"
	"edbox/backend/internal/activity"
	"edbox/backend/internal/ai"
	"edbox/backend/internal/limit"
	"edbox/backend/internal/supabase"
	"edbox/backend/internal/web"
)

//go:embed genie.txt
var rules string

var system = rules + "\n" + activity.Guide

const (
	maxBody   = 2 << 20
	remember  = 16
	patience  = 3 * time.Minute
	heartbeat = 10 * time.Second
	pace      = 90 * time.Millisecond
	sorry     = "Genie couldn’t answer that. Ask again."
)

type Service struct {
	db     *supabase.Client
	writer ai.Writer
	limit  *limit.Limiter
}

func New(db *supabase.Client, writer ai.Writer, limiter *limit.Limiter) *Service {
	return &Service{db: db, writer: writer, limit: limiter}
}

func (s *Service) Finish(context.Context) {}

func (s *Service) Routes(mux *http.ServeMux) {
	mux.Handle("POST /api/genie", account.SignedIn(s.db, s.answer))
}

type Said struct {
	Role string `json:"role"`
	Text string `json:"text"`
}

type Page struct {
	Type   string         `json:"type"`
	Title  string         `json:"title"`
	Active bool           `json:"active"`
	Data   map[string]any `json:"data"`
}

type Question struct {
	Message string `json:"message"`
	Earlier []Said `json:"earlier"`
	Pages   []Page `json:"pages"`
	Run     *struct {
		Code     string `json:"code"`
		Language string `json:"language"`
	} `json:"run"`
}

type about struct {
	country string
	learned []string
}

func (s *Service) answer(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	var q Question
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody)).Decode(&q); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			return web.Fail(http.StatusRequestEntityTooLarge, "That’s too much to send at once. Try a shorter piece.", nil)
		}
		return web.Fail(http.StatusBadRequest, "That question didn’t arrive in one piece. Ask again.", err)
	}
	q.Message = strings.TrimSpace(q.Message)
	if q.Message == "" && q.Run == nil {
		return web.Fail(http.StatusBadRequest, "Type a question first", nil)
	}
	if err := account.Allow(r.Context(), s.limit, user); err != nil {
		return err
	}
	if err := account.Spend(r.Context(), s.db, user, account.GenieMessage); err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(r.Context(), patience)
	defer cancel()
	request := ai.Request{System: system, Prompt: prompt(q, s.know(ctx, user)), MaxTokens: 14000}
	events := newEvents(w)
	events.progress([]Part{})
	stop := events.keepAlive(ctx)
	answer, err := s.writer.Write(ctx, request, func(soFar string) { events.progress(parse(soFar, false)) })
	stop()
	if r.Context().Err() != nil {
		return nil
	}
	parts := parse(answer, true)
	if err == nil && len(parts) == 0 {
		err = errors.New("the answer was empty")
	}
	if err != nil {
		slog.Error("genie could not answer", "error", err)
		events.send(map[string]any{"type": "error", "error": sorry})
		return nil
	}
	events.send(map[string]any{"type": "done", "parts": parts})
	return nil
}

func (s *Service) know(ctx context.Context, user supabase.User) about {
	var facts about
	var wait sync.WaitGroup
	wait.Go(func() {
		var profiles []struct {
			Country *string `json:"country"`
		}
		if s.db.Rows(ctx, user, http.MethodGet, "profiles", url.Values{"id": {"eq." + user.ID}, "select": {"country"}}, nil, &profiles) == nil && len(profiles) > 0 && profiles[0].Country != nil {
			facts.country = clip(strings.Join(strings.Fields(*profiles[0].Country), " "), 60)
		}
	})
	wait.Go(func() {
		var lessons []struct {
			Title string `json:"title"`
		}
		query := url.Values{"user_id": {"eq." + user.ID}, "finished_at": {"not.is.null"}, "select": {"title"}, "order": {"finished_at.desc"}, "limit": {"8"}}
		if s.db.Rows(ctx, user, http.MethodGet, "lessons", query, nil, &lessons) == nil {
			for _, lesson := range lessons {
				facts.learned = append(facts.learned, lesson.Title)
			}
		}
	})
	wait.Wait()
	return facts
}

func prompt(q Question, facts about) string {
	var out strings.Builder
	section := func(title, body string) {
		if body != "" {
			fmt.Fprintf(&out, "## %s\n%s\n\n", title, body)
		}
	}

	var learner []string
	if facts.country != "" {
		learner = append(learner, fmt.Sprintf("They live in %s. Use its money, places and names when an example needs them, without making a point of it.", facts.country))
	}
	if len(facts.learned) > 0 {
		learner = append(learner, "Lessons they have finished: "+strings.Join(facts.learned, ", ")+".")
	}
	section("The learner", strings.Join(learner, "\n"))

	var pages []string
	for _, page := range q.Pages[:min(len(q.Pages), 6)] {
		pages = append(pages, describe(page))
	}
	section("Pages that are open", strings.Join(pages, "\n\n"))

	var said []string
	for _, message := range q.Earlier[max(0, len(q.Earlier)-remember):] {
		text := clip(strings.TrimSpace(message.Text), 4000)
		if text == "" {
			continue
		}
		switch message.Role {
		case "user":
			said = append(said, "Learner: "+text)
		case "model":
			said = append(said, "Genie: "+text)
		}
	}
	section("The chat so far", strings.Join(said, "\n\n"))

	if q.Run != nil {
		section("Now", fmt.Sprintf("They pressed Run on this %s code. Work out exactly what it would print and answer with @@output, then @@say with one line about it.\n\n%s", clip(q.Run.Language, 30), clip(q.Run.Code, 20000)))
	} else {
		section("Now", "The learner says: "+clip(q.Message, 12000))
	}
	return strings.TrimSpace(out.String())
}

func describe(page Page) string {
	head := fmt.Sprintf("[%s] %q", strings.ToLower(strings.ReplaceAll(page.Type, "_", " ")), clip(page.Title, 80))
	if page.Active {
		head += " (the one they are looking at)"
	}
	limit := 1500
	if page.Active {
		limit = 12000
	}
	for _, name := range []string{"content", "code", "text"} {
		if text, ok := page.Data[name].(string); ok && strings.TrimSpace(text) != "" {
			return head + "\n" + clip(text, limit)
		}
	}
	rest := map[string]any{}
	for name, value := range page.Data {
		if name != "imageData" && name != "code" {
			rest[name] = value
		}
	}
	if len(rest) == 0 {
		return head
	}
	encoded, _ := json.Marshal(rest)
	return head + "\n" + clip(string(encoded), 1200)
}

type events struct {
	mu         sync.Mutex
	encoder    *json.Encoder
	controller *http.ResponseController
	last       []Part
	sent       time.Time
}

func newEvents(w http.ResponseWriter) *events {
	w.Header().Set("Content-Type", "application/x-ndjson")
	w.Header().Set("Cache-Control", "no-store, no-transform")
	w.Header().Set("X-Accel-Buffering", "no")
	return &events{encoder: json.NewEncoder(w), controller: http.NewResponseController(w)}
}

func (e *events) send(event map[string]any) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.encoder.Encode(event) == nil {
		_ = e.controller.Flush()
	}
	e.sent = time.Now()
}

func (e *events) progress(parts []Part) {
	e.mu.Lock()
	isSoon := time.Since(e.sent) < pace
	e.mu.Unlock()
	if isSoon || (e.last != nil && reflect.DeepEqual(e.last, parts)) {
		return
	}
	e.last = parts
	e.send(map[string]any{"type": "progress", "progress": map[string]any{"parts": parts}})
}

func (e *events) keepAlive(ctx context.Context) func() {
	done := make(chan struct{})
	var wait sync.WaitGroup
	wait.Go(func() {
		beat := time.NewTicker(heartbeat)
		defer beat.Stop()
		for {
			select {
			case <-beat.C:
				e.send(map[string]any{"type": "waiting"})
			case <-done:
				return
			case <-ctx.Done():
				return
			}
		}
	})
	return func() {
		close(done)
		wait.Wait()
	}
}
