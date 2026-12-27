package genie

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"edbox/backend/internal/ai"
	"edbox/backend/internal/limit"
	"edbox/backend/internal/supabase"
)

const full = "@@say\nIce is roomier than water.\n\n@@lesson Why ice floats\n# Ice is mostly gaps\n\nAn email like a@@b.com stays. $x^2$\n@@activity Try it\n```jsx\n({ data }) => <div />\n```\n@@learned {\"action\":\"topic_covered\"}\n"

func TestPartsAppearAsTheyAreWritten(t *testing.T) {
	parts := parse(full, true)
	if len(parts) != 4 || parts[1].Title != "Why ice floats" || !strings.Contains(parts[1].Text, "a@@b.com") || parts[2].Text != "({ data }) => <div />" || !strings.Contains(parts[3].Text, "topic_covered") {
		t.Fatalf("%+v", parts)
	}
	for end := range len(full) {
		for _, part := range parse(full[:end], false) {
			if strings.Contains(part.Text, "@@l") || strings.HasSuffix(part.Text, "\n@") || part.Kind == "lesson" && part.Title != "Why ice floats" {
				t.Fatalf("marker leaked at %d: %+v", end, part)
			}
		}
	}
	if half := parse(full[:75], false); len(half) != 2 || !half[0].Done || half[1].Done {
		t.Fatalf("%+v", half)
	}
	if plain := parse("Just a chat.", true); len(plain) != 1 || plain[0].Kind != "say" || plain[0].Text != "Just a chat." {
		t.Fatalf("%+v", plain)
	}
}

type writer func(ctx context.Context, request ai.Request, onText func(string)) (string, error)

func (f writer) Write(ctx context.Context, request ai.Request, onText func(string)) (string, error) {
	return f(ctx, request, onText)
}

func ask(t *testing.T, write writer, allowed bool, token string, body any) (int, string) {
	database := httptest.NewServer(http.HandlerFunc(func(out http.ResponseWriter, r *http.Request) {
		switch {
		case r.URL.Path == "/auth/v1/user" && r.Header.Get("Authorization") == "Bearer good":
			fmt.Fprint(out, `{"id":"u1"}`)
		case r.URL.Path == "/auth/v1/user":
			out.WriteHeader(http.StatusUnauthorized)
		case strings.HasSuffix(r.URL.Path, "consume_usage"):
			fmt.Fprint(out, allowed)
		case strings.HasSuffix(r.URL.Path, "/profiles"):
			fmt.Fprint(out, `[{"country":"Nigeria"}]`)
		case strings.HasSuffix(r.URL.Path, "/lessons"):
			fmt.Fprint(out, `[{"title":"Tides"}]`)
		default:
			fmt.Fprint(out, `[]`)
		}
	}))
	defer database.Close()
	db, _ := supabase.New(database.URL, "anon", "service")
	mux := http.NewServeMux()
	New(db, write, limit.New("ai", "", "", 60, time.Minute)).Routes(mux)
	app := httptest.NewServer(mux)
	defer app.Close()
	encoded, _ := json.Marshal(body)
	request, _ := http.NewRequest("POST", app.URL+"/api/genie", strings.NewReader(string(encoded)))
	request.Header.Set("Authorization", "Bearer "+token)
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	data, _ := io.ReadAll(response.Body)
	return response.StatusCode, string(data)
}

func TestGenieSeesTheOpenLesson(t *testing.T) {
	var seen string
	status, body := ask(t, func(_ context.Context, request ai.Request, onText func(string)) (string, error) {
		seen = request.Prompt
		time.Sleep(2 * pace)
		onText(full[:80])
		return full, nil
	}, true, "good", map[string]any{
		"message": "say it simpler",
		"earlier": []any{map[string]any{"role": "user", "text": "why does ice float"}, map[string]any{"role": "system", "text": "secret notice"}},
		"pages":   []any{map[string]any{"type": "BLACKBOARD", "title": "Ice", "active": true, "data": map[string]any{"content": "# Ice is mostly gaps", "imageData": "data:huge"}}},
	})
	for _, want := range []string{"Ice is mostly gaps", "why does ice float", "Nigeria", "Tides", "say it simpler"} {
		if !strings.Contains(seen, want) {
			t.Errorf("Genie was not told %q:\n%s", want, seen)
		}
	}
	if strings.Contains(seen, "secret notice") || strings.Contains(seen, "data:huge") {
		t.Error("sent things Genie should not see")
	}
	if status != 200 || !strings.Contains(body, `"type":"done"`) || strings.Count(body, `"type":"progress"`) < 2 {
		t.Errorf("%d %s", status, body)
	}
}

func TestRefusals(t *testing.T) {
	calls := 0
	count := writer(func(context.Context, ai.Request, func(string)) (string, error) {
		calls++
		return "", errors.New("down")
	})
	if status, _ := ask(t, count, true, "bad", map[string]any{"message": "hi"}); status != http.StatusUnauthorized {
		t.Error(status)
	}
	if status, _ := ask(t, count, true, "good", map[string]any{"message": " "}); status != http.StatusBadRequest {
		t.Error(status)
	}
	if status, body := ask(t, count, false, "good", map[string]any{"message": "hi"}); status != http.StatusTooManyRequests || calls != 0 {
		t.Error(status, body)
	}
	if _, body := ask(t, count, true, "good", map[string]any{"message": "hi"}); !strings.Contains(body, "couldn’t answer that") {
		t.Error(body)
	}
}
