package lessons

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"slices"
	"strings"
	"time"

	"edbox/backend/internal/account"
	"edbox/backend/internal/ai"
	"edbox/backend/internal/jobs"
	"edbox/backend/internal/limit"
	"edbox/backend/internal/supabase"
	"edbox/backend/internal/web"
)

const (
	repeatWindow = 10 * time.Minute
	jobLimit     = 5 * time.Minute
)

type Service struct {
	db       *supabase.Client
	store    store
	writer   ai.Writer
	limit    *limit.Limiter
	jobs     *jobs.Queue
	patience time.Duration
}

func New(db *supabase.Client, writer ai.Writer, limiter *limit.Limiter) *Service {
	return &Service{db: db, store: store{db}, writer: writer, limit: limiter, jobs: jobs.New(), patience: 2 * time.Minute}
}

func (s *Service) Finish(ctx context.Context) { s.jobs.Finish(ctx) }

func (s *Service) Routes(mux *http.ServeMux) {
	mux.Handle("GET /api/lessons", account.SignedIn(s.db, s.list))
	mux.Handle("POST /api/lessons", account.SignedIn(s.db, s.create))
	mux.Handle("GET /api/lessons/{id}", account.SignedIn(s.db, s.show))
	mux.Handle("PATCH /api/lessons/{id}", account.SignedIn(s.db, s.change))
	mux.Handle("DELETE /api/lessons/{id}", account.SignedIn(s.db, s.remove))
	mux.Handle("POST /api/lessons/{id}/ask", account.SignedIn(s.db, s.ask))
	mux.Handle("POST /api/lessons/{id}/play", account.SignedIn(s.db, s.play))
}

func (s *Service) list(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	lessons, err := s.store.list(r.Context(), user)
	if err != nil {
		return web.Fail(http.StatusInternalServerError, "Could not load your lessons", err)
	}
	web.JSON(w, http.StatusOK, map[string]any{"lessons": lessons})
	return nil
}

func (s *Service) show(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	lesson, err := s.store.find(r.Context(), user, r.PathValue("id"))
	if err != nil {
		return err
	}
	web.JSON(w, http.StatusOK, map[string]any{"lesson": lesson})
	return nil
}

func (s *Service) create(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	var body struct {
		Topic string `json:"topic"`
	}
	_ = web.Read(w, r, &body, false)
	topic := clip(strings.TrimSpace(body.Topic), 600)
	if topic == "" {
		return web.Fail(http.StatusBadRequest, "Tell Genie what you want to learn", nil)
	}
	if err := account.Allow(r.Context(), s.limit, user); err != nil {
		return err
	}

	j := s.jobs.Join(r.Context(), "lesson:"+user.ID+":"+topic, jobLimit, func(ctx context.Context, report func(any)) (map[string]any, error) {
		id, err := s.teach(ctx, user, topic, report)
		return map[string]any{"id": id}, err
	})
	j.Stream(w, r, "Genie couldn’t finish that lesson. Try again.")
	return nil
}

func (s *Service) teach(ctx context.Context, user supabase.User, topic string, report func(any)) (string, error) {
	past, err := s.store.past(ctx, user)
	if err != nil {
		return "", web.Fail(http.StatusServiceUnavailable, "Lessons aren’t available right now. Try again soon.", err)
	}
	for _, lesson := range past {
		if lesson.Topic == topic && lesson.FinishedAt == nil && time.Since(lesson.CreatedAt) < repeatWindow {
			return lesson.ID, nil
		}
	}
	if err := account.Spend(ctx, s.db, user, account.GenieMessage); err != nil {
		return "", err
	}

	learner := understand(past)
	learner.country = s.store.country(ctx, user)
	request := ai.Request{System: lessonSystem, Prompt: lessonPrompt(topic, learner), JSON: true, MaxTokens: 16000}
	var content Content
	err = ai.Twice(ctx, s.writer, s.patience, request, func(soFar string) { report(readProgress(soFar)) }, func(answer string) (err error) {
		content, err = ParseContent(answer)
		return err
	})
	if err != nil {
		return "", err
	}
	return s.store.add(ctx, s.db.Trusted(user), topic, learner.favourite, content)
}

func understand(lessons []past) learner {
	l := learner{favourite: "show"}
	if len(lessons) > 0 && lessons[0].Way != "" {
		l.favourite = lessons[0].Way
	}
	latest, simplified := min(len(lessons), 6), 0
	for i, lesson := range lessons {
		if i < latest {
			simplified += lesson.Simplified
		}
		if !slices.Contains(l.subjects, lesson.Subject) {
			l.subjects = append(l.subjects, lesson.Subject)
		}
		if lesson.FinishedAt != nil && len(l.recent) < 8 {
			l.recent = append(l.recent, lesson.Title)
		}
	}
	l.needsSimple = simplified >= max(2, latest)
	return l
}

func (s *Service) change(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	var body struct {
		Step       *int    `json:"step"`
		Way        *string `json:"way"`
		Simplified *int    `json:"simplified"`
		Finished   *bool   `json:"finished"`
		Reviewed   *bool   `json:"reviewed"`
	}
	invalid := web.Fail(http.StatusBadRequest, "That change isn’t valid", nil)
	if web.Read(w, r, &body, true) != nil {
		return invalid
	}

	now := time.Now().UTC()
	changes := map[string]any{}
	if body.Step != nil {
		if *body.Step < 0 || *body.Step > 10 {
			return invalid
		}
		changes["step"] = *body.Step
	}
	if body.Way != nil {
		if !slices.Contains([]string{"show", "tell", "try"}, *body.Way) {
			return invalid
		}
		changes["way"] = *body.Way
	}
	if body.Simplified != nil {
		if *body.Simplified < 0 || *body.Simplified > 50 {
			return invalid
		}
		changes["simplified"] = *body.Simplified
	}
	if body.Reviewed != nil {
		if !*body.Reviewed {
			return invalid
		}
		changes["reviewed_at"] = now
	}
	if body.Finished != nil {
		if !*body.Finished {
			return invalid
		}
		changes["finished_at"], changes["reviewed_at"] = now, now
	}
	if len(changes) > 0 {
		if err := s.store.change(r.Context(), user, http.MethodPatch, r.PathValue("id"), changes); err != nil {
			return unsaved(err, "That wasn’t saved. Try again.")
		}
	}
	web.JSON(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}

func (s *Service) remove(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	if err := s.store.change(r.Context(), user, http.MethodDelete, r.PathValue("id"), nil); err != nil {
		return unsaved(err, "That lesson wasn’t deleted. Try again.")
	}
	web.JSON(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}

func unsaved(err error, message string) error {
	var failure *web.Failure
	if errors.As(err, &failure) {
		return failure
	}
	return web.Fail(http.StatusInternalServerError, message, err)
}

func (s *Service) ask(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	var body struct {
		Question string `json:"question"`
		Step     *int   `json:"step"`
	}
	_ = web.Read(w, r, &body, false)
	question := clip(strings.TrimSpace(body.Question), 600)
	if question == "" {
		return web.Fail(http.StatusBadRequest, "Type a question first", nil)
	}
	lesson, err := s.store.find(r.Context(), user, r.PathValue("id"))
	if err != nil {
		return err
	}
	if err := account.Allow(r.Context(), s.limit, user); err != nil {
		return err
	}
	if err := account.Spend(r.Context(), s.db, user, account.GenieMessage); err != nil {
		return err
	}
	at := lesson.Step
	if body.Step != nil {
		at = *body.Step
	}
	answer, err := s.writer.Write(r.Context(), ai.Request{System: askSystem, Prompt: askPrompt(lesson, at, question), MaxTokens: 3000}, nil)
	if err != nil {
		return web.Fail(http.StatusBadGateway, "Genie couldn’t answer that. Ask again.", err)
	}
	web.JSON(w, http.StatusOK, map[string]string{"answer": strings.TrimSpace(answer)})
	return nil
}

func (s *Service) play(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	var body struct {
		Again bool `json:"again"`
	}
	_ = web.Read(w, r, &body, false)
	lesson, err := s.store.find(r.Context(), user, r.PathValue("id"))
	if err != nil {
		return err
	}
	saved := lesson.Content.Play != "" && !body.Again
	if !saved {
		if err := account.Allow(r.Context(), s.limit, user); err != nil {
			return err
		}
	}
	j := s.jobs.Join(r.Context(), "play:"+user.ID+":"+lesson.ID, jobLimit, func(ctx context.Context, _ func(any)) (map[string]any, error) {
		if saved {
			return map[string]any{"code": lesson.Content.Play}, nil
		}
		code, err := s.build(ctx, user, lesson)
		return map[string]any{"code": code}, err
	})
	j.Stream(w, r, "Genie couldn’t build that. Try again.")
	return nil
}

func (s *Service) build(ctx context.Context, user supabase.User, lesson Lesson) (string, error) {
	if err := account.Spend(ctx, s.db, user, account.GenieMessage); err != nil {
		return "", err
	}
	request := ai.Request{System: playSystem, Prompt: playPrompt(lesson), JSON: true, MaxTokens: 14000}
	var activity struct {
		Code string `json:"code"`
	}
	err := ai.Twice(ctx, s.writer, s.patience, request, nil, func(answer string) error {
		if err := json.Unmarshal([]byte(onlyJSON(answer)), &activity); err != nil {
			return err
		}
		if !strings.Contains(activity.Code, "=>") {
			return errors.New("the activity had no code")
		}
		return nil
	})
	if err != nil {
		return "", err
	}
	lesson.Content.Play = activity.Code
	if err := s.store.change(ctx, s.db.Trusted(user), http.MethodPatch, lesson.ID, map[string]any{"content": lesson.Content}); err != nil {
		slog.Error("activity was not saved", "error", err)
	}
	return activity.Code, nil
}
