package chats

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"edbox/backend/internal/account"
	"edbox/backend/internal/supabase"
	"edbox/backend/internal/web"
)

const (
	table   = "genie_chats"
	maxSize = 6 << 20
)

var validID = regexp.MustCompile(`^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)

type Service struct{ db *supabase.Client }

func New(db *supabase.Client) *Service { return &Service{db: db} }

func (s *Service) Finish(context.Context) {}

func (s *Service) Routes(mux *http.ServeMux) {
	mux.Handle("GET /api/genie-chats", account.SignedIn(s.db, s.list))
	mux.Handle("GET /api/genie-chats/{id}", account.SignedIn(s.db, s.show))
	mux.Handle("PUT /api/genie-chats/{id}", account.SignedIn(s.db, s.save))
	mux.Handle("DELETE /api/genie-chats/{id}", account.SignedIn(s.db, s.remove))
}

type Chat struct {
	ID        string          `json:"id"`
	Title     string          `json:"title"`
	UpdatedAt time.Time       `json:"updated_at"`
	Messages  json.RawMessage `json:"messages,omitempty"`
	Boards    json.RawMessage `json:"boards,omitempty"`
}

func missing() error { return web.Fail(http.StatusNotFound, "We can’t find that chat", nil) }

func mine(user supabase.User, r *http.Request) (url.Values, error) {
	id := r.PathValue("id")
	if !validID.MatchString(id) {
		return nil, missing()
	}
	return url.Values{"id": {"eq." + id}, "user_id": {"eq." + user.ID}}, nil
}

func (s *Service) list(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	chats := []Chat{}
	query := url.Values{"user_id": {"eq." + user.ID}, "select": {"id,title,updated_at"}, "order": {"updated_at.desc"}, "limit": {"100"}}
	if err := s.db.Rows(r.Context(), user, http.MethodGet, table, query, nil, &chats); err != nil {
		return web.Fail(http.StatusInternalServerError, "Could not load your chats", err)
	}
	web.JSON(w, http.StatusOK, map[string]any{"chats": chats})
	return nil
}

func (s *Service) show(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	query, err := mine(user, r)
	if err != nil {
		return err
	}
	query.Set("select", "id,title,updated_at,messages,boards")
	var chats []Chat
	if err := s.db.Rows(r.Context(), user, http.MethodGet, table, query, nil, &chats); err != nil {
		return web.Fail(http.StatusInternalServerError, "Could not open that chat", err)
	}
	if len(chats) == 0 {
		return missing()
	}
	web.JSON(w, http.StatusOK, map[string]any{"chat": chats[0]})
	return nil
}

func (s *Service) save(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	query, err := mine(user, r)
	if err != nil {
		return err
	}
	var body struct {
		Messages []struct {
			ID        string  `json:"id"`
			Role      string  `json:"role"`
			Text      string  `json:"text"`
			Timestamp float64 `json:"timestamp"`
		} `json:"messages"`
		Boards []json.RawMessage `json:"boards"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxSize)).Decode(&body); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			return web.Fail(http.StatusRequestEntityTooLarge, "That chat is too big to save", nil)
		}
		return web.Fail(http.StatusBadRequest, "That chat isn’t valid", err)
	}
	if len(body.Messages)+len(body.Boards) == 0 {
		return web.Fail(http.StatusBadRequest, "There is nothing to save yet", nil)
	}
	title := ""
	for _, message := range body.Messages {
		if message.Role == "user" {
			title = strings.Join(strings.Fields(message.Text), " ")
			break
		}
	}
	if title == "" {
		title = "Untitled"
	}
	if runes := []rune(title); len(runes) > 90 {
		title = strings.TrimSpace(string(runes[:89])) + "…"
	}
	boards := body.Boards
	if boards == nil {
		boards = []json.RawMessage{}
	}
	row := map[string]any{"title": title, "messages": body.Messages, "boards": boards, "updated_at": time.Now().UTC()}

	var touched []Chat
	query.Set("select", "id,title,updated_at")
	if err := s.db.Rows(r.Context(), user, http.MethodPatch, table, query, row, &touched); err != nil {
		return web.Fail(http.StatusInternalServerError, "That chat wasn’t saved", err)
	}
	if len(touched) == 0 {
		row["id"], row["user_id"] = r.PathValue("id"), user.ID
		if err := s.db.Rows(r.Context(), user, http.MethodPost, table, url.Values{"select": {"id,title,updated_at"}}, row, &touched); err != nil {
			var failure *supabase.Error
			if errors.As(err, &failure) && failure.Status == http.StatusConflict {
				return missing()
			}
			return web.Fail(http.StatusInternalServerError, "That chat wasn’t saved", err)
		}
	}
	web.JSON(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}

func (s *Service) remove(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	query, err := mine(user, r)
	if err != nil {
		return err
	}
	query.Set("select", "id")
	var gone []Chat
	if err := s.db.Rows(r.Context(), user, http.MethodDelete, table, query, map[string]any{}, &gone); err != nil {
		return web.Fail(http.StatusInternalServerError, "That chat wasn’t deleted. Try again.", err)
	}
	if len(gone) == 0 {
		return missing()
	}
	web.JSON(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}
