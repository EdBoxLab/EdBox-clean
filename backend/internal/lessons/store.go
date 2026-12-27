package lessons

import (
	"context"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"edbox/backend/internal/supabase"
	"edbox/backend/internal/web"
)

const summaryColumns = "id,title,subject,step,finished_at,reviewed_at,created_at"

type Summary struct {
	ID         string     `json:"id"`
	Title      string     `json:"title"`
	Subject    string     `json:"subject"`
	Step       int        `json:"step"`
	FinishedAt *time.Time `json:"finished_at"`
	ReviewedAt *time.Time `json:"reviewed_at"`
	CreatedAt  time.Time  `json:"created_at"`
}

type Lesson struct {
	Summary
	Topic   string  `json:"topic"`
	Way     string  `json:"way"`
	Content Content `json:"content"`
}

type past struct {
	Summary
	Topic      string `json:"topic"`
	Way        string `json:"way"`
	Simplified int    `json:"simplified"`
}

type store struct{ db *supabase.Client }

var validID = regexp.MustCompile(`^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)

func missing(cause error) error {
	return web.Fail(http.StatusNotFound, "We can’t find that lesson", cause)
}

func mine(user supabase.User, id string) url.Values {
	return url.Values{"id": {"eq." + id}, "user_id": {"eq." + user.ID}}
}

func newest(user supabase.User, columns string, limit int) url.Values {
	return url.Values{"user_id": {"eq." + user.ID}, "select": {columns}, "order": {"created_at.desc"}, "limit": {strconv.Itoa(limit)}}
}

func (s store) list(ctx context.Context, user supabase.User) ([]Summary, error) {
	lessons := []Summary{}
	err := s.db.Rows(ctx, user, http.MethodGet, "lessons", newest(user, summaryColumns, 200), nil, &lessons)
	return lessons, err
}

func (s store) past(ctx context.Context, user supabase.User) ([]past, error) {
	var lessons []past
	err := s.db.Rows(ctx, user, http.MethodGet, "lessons", newest(user, summaryColumns+",topic,way,simplified", 30), nil, &lessons)
	return lessons, err
}

func (s store) find(ctx context.Context, user supabase.User, id string) (Lesson, error) {
	if !validID.MatchString(id) {
		return Lesson{}, missing(nil)
	}
	query := mine(user, id)
	query.Set("select", summaryColumns+",topic,way,content")
	var found []Lesson
	if err := s.db.Rows(ctx, user, http.MethodGet, "lessons", query, nil, &found); err != nil {
		return Lesson{}, err
	}
	if len(found) == 0 {
		return Lesson{}, missing(nil)
	}
	return found[0], nil
}

func (s store) add(ctx context.Context, user supabase.User, topic, way string, content Content) (string, error) {
	var added []struct {
		ID string `json:"id"`
	}
	row := map[string]any{"user_id": user.ID, "topic": topic, "subject": content.Subject, "title": content.Title, "content": content, "way": way}
	if err := s.db.Rows(ctx, user, http.MethodPost, "lessons", url.Values{"select": {"id"}}, row, &added); err != nil {
		return "", err
	}
	if len(added) == 0 {
		return "", web.Fail(http.StatusInternalServerError, "Your lesson wasn’t saved. Try again.", nil)
	}
	return added[0].ID, nil
}

func (s store) change(ctx context.Context, user supabase.User, method, id string, changes any) error {
	if !validID.MatchString(id) {
		return missing(nil)
	}
	query := mine(user, id)
	query.Set("select", "id")
	var touched []struct {
		ID string `json:"id"`
	}
	if changes == nil {
		changes = map[string]any{}
	}
	if err := s.db.Rows(ctx, user, method, "lessons", query, changes, &touched); err != nil {
		return err
	}
	if len(touched) == 0 {
		return missing(nil)
	}
	return nil
}

func (s store) country(ctx context.Context, user supabase.User) string {
	var profiles []struct {
		Country *string `json:"country"`
	}
	err := s.db.Rows(ctx, user, http.MethodGet, "profiles", url.Values{"id": {"eq." + user.ID}, "select": {"country"}}, nil, &profiles)
	if err != nil || len(profiles) == 0 || profiles[0].Country == nil {
		return ""
	}
	return clip(strings.Join(strings.Fields(*profiles[0].Country), " "), 60)
}
