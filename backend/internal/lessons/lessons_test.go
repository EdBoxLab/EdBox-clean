package lessons

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"edbox/backend/internal/ai"
	"edbox/backend/internal/limit"
	"edbox/backend/internal/supabase"
)

const lessonID = "11111111-1111-1111-1111-111111111111"

func sample(edit func(map[string]any)) string {
	marks := []any{map[string]any{"kind": "squiggle"}}
	for i := range 7 {
		marks = append(marks, map[string]any{"step": i, "kind": "line", "points": [][]any{{"0", 0}, {9999, 50}}, "fill": "red; x"})
	}
	step := map[string]any{"heading": "h", "body": "b", "simpler": "s"}
	content := map[string]any{
		"subject": "Geography", "title": "Tides", "steps": []any{step, step, step, step},
		"quiz": map[string]any{"question": "q", "options": []any{
			map[string]any{"text": "a", "reply": "r"}, map[string]any{"text": "b", "reply": "r", "correct": true},
		}},
		"story":   map[string]any{"title": "t", "paragraphs": []string{"one", "two"}},
		"drawing": map[string]any{"marks": marks, "labels": []any{map[string]any{"step": 1, "text": "sea", "x": 1, "y": 2}}},
		"play":    "sneaky",
	}
	if edit != nil {
		edit(content)
	}
	encoded, _ := json.Marshal(content)
	return "```json\n" + string(encoded) + "\n```"
}

func TestParseContentTidiesWhatTheAIWrites(t *testing.T) {
	content, err := ParseContent(sample(nil))
	if err != nil {
		t.Fatal(err)
	}
	mark := content.Drawing.Marks[6]
	if len(content.Drawing.Marks) != 7 || mark.Fill != "" || mark.Step != 3 || mark.Points[1][0] != 1040 || content.Play != "" {
		t.Fatalf("not tidied: %+v", content.Drawing.Marks)
	}
	if _, err := ParseContent(sample(func(c map[string]any) { c["quiz"].(map[string]any)["options"] = []any{} })); err == nil {
		t.Error("accepted a quiz with no answers")
	}
	if _, err := ParseContent(sample(func(c map[string]any) { c["title"] = " " })); err == nil {
		t.Error("accepted a lesson with no title")
	}
}

func TestProgressReadsHalfWrittenJSON(t *testing.T) {
	progress := readProgress(`{"title": "Tides", "steps":[{"heading":"The \"sea\" moves","body":"x"},{"heading":"half`)
	if progress.Title != "Tides" || len(progress.Headings) != 1 || progress.Headings[0] != `The "sea" moves` {
		t.Fatalf("got %+v", progress)
	}
}

func TestPremium(t *testing.T) {
	now := time.Now()
	text := func(s string) *string { return &s }
	later, earlier := now.Add(time.Hour), now.Add(-time.Hour)
	for want, plans := range map[bool][]subscription{
		true:  {{Plan: text("premium_monthly"), Status: text("active")}, {Plan: text("premium"), Status: text("cancelled"), PaidTo: &later}},
		false: {{}, {Plan: text("free")}, {Plan: text("premium"), Status: text("cancelled"), PaidTo: &earlier}},
	} {
		for _, plan := range plans {
			if plan.premium(now) != want {
				t.Errorf("premium(%+v) should be %v", plan, want)
			}
		}
	}
}

type fakeWriter struct {
	mu      sync.Mutex
	answers []string
	calls   int
	hold    chan struct{}
}

func (f *fakeWriter) Write(ctx context.Context, _ ai.Request, onText func(string)) (string, error) {
	f.mu.Lock()
	f.calls++
	answer := f.answers[min(f.calls, len(f.answers))-1]
	f.mu.Unlock()
	if onText != nil {
		onText(`{"title":"Tides"`)
	}
	if f.hold != nil {
		select {
		case <-f.hold:
		case <-ctx.Done():
			return "", ctx.Err()
		}
	}
	if answer == "" {
		return "", errors.New("AI is down")
	}
	return answer, nil
}

type world struct {
	url     string
	writer  *fakeWriter
	mu      sync.Mutex
	saved   []map[string]any
	queries []string
	allowed bool
	service *Service
}

func newWorld(t *testing.T, writer *fakeWriter) *world {
	w := &world{writer: writer, allowed: true}
	database := httptest.NewServer(http.HandlerFunc(func(out http.ResponseWriter, r *http.Request) {
		w.mu.Lock()
		defer w.mu.Unlock()
		w.queries = append(w.queries, r.Method+" "+r.URL.Path+"?"+r.URL.RawQuery)
		switch {
		case r.URL.Path == "/auth/v1/user" && r.Header.Get("Authorization") == "Bearer good":
			fmt.Fprint(out, `{"id":"u1"}`)
		case r.URL.Path == "/auth/v1/user":
			out.WriteHeader(http.StatusUnauthorized)
		case strings.HasSuffix(r.URL.Path, "/rpc/consume_usage"):
			fmt.Fprint(out, w.allowed)
		case r.Method == http.MethodPost || r.Method == http.MethodPatch:
			var row map[string]any
			_ = json.NewDecoder(r.Body).Decode(&row)
			w.saved = append(w.saved, row)
			fmt.Fprintf(out, `[{"id":%q}]`, lessonID)
		default:
			fmt.Fprint(out, `[]`)
		}
	}))
	db, err := supabase.New(database.URL, "anon", "service")
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	w.service = New(db, writer, limit.New("", "", 60, time.Minute))
	w.service.Routes(mux)
	app := httptest.NewServer(mux)
	t.Cleanup(func() { app.Close(); database.Close() })
	w.url = app.URL
	return w
}

func (w *world) call(method, path, token, body string) (int, string) {
	request, _ := http.NewRequest(method, w.url+path, strings.NewReader(body))
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		return 0, err.Error()
	}
	defer response.Body.Close()
	data, _ := io.ReadAll(response.Body)
	return response.StatusCode, string(data)
}

func TestEveryRouteNeedsSignIn(t *testing.T) {
	w := newWorld(t, &fakeWriter{answers: []string{sample(nil)}})
	for _, route := range []string{"GET /api/lessons", "POST /api/lessons", "GET /api/lessons/" + lessonID, "PATCH /api/lessons/" + lessonID, "DELETE /api/lessons/" + lessonID, "POST /api/lessons/" + lessonID + "/ask", "POST /api/lessons/" + lessonID + "/play"} {
		method, path, _ := strings.Cut(route, " ")
		for _, token := range []string{"", "bad"} {
			if status, _ := w.call(method, path, token, `{"topic":"x","question":"x"}`); status != http.StatusUnauthorized {
				t.Errorf("%s with token %q gave %d", route, token, status)
			}
		}
	}
	if w.writer.calls != 0 {
		t.Error("signed-out requests reached the AI")
	}
}

func TestMakesALessonAfterOneBadAnswer(t *testing.T) {
	w := newWorld(t, &fakeWriter{answers: []string{"not json", sample(nil)}})
	status, body := w.call("POST", "/api/lessons", "good", `{"topic":" Why tides? "}`)
	if status != 200 || !strings.Contains(body, `"title":"Tides"`) || !strings.Contains(body, `{"id":"`+lessonID+`","type":"done"}`) {
		t.Fatalf("%d %s", status, body)
	}
	if row := w.saved[0]; row["user_id"] != "u1" || row["topic"] != "Why tides?" || row["way"] != "show" {
		t.Fatalf("saved %v", row)
	}
}

func TestTwoTabsShareOneLesson(t *testing.T) {
	writer := &fakeWriter{answers: []string{sample(nil)}, hold: make(chan struct{})}
	w := newWorld(t, writer)
	var wait sync.WaitGroup
	for range 2 {
		wait.Go(func() {
			if _, body := w.call("POST", "/api/lessons", "good", `{"topic":"tides"}`); !strings.Contains(body, `"done"`) {
				t.Error(body)
			}
		})
	}
	time.Sleep(300 * time.Millisecond)
	close(writer.hold)
	wait.Wait()
	if writer.calls != 1 || len(w.saved) != 1 {
		t.Fatalf("%d AI calls, %d saved", writer.calls, len(w.saved))
	}
}

func TestStopsAtTheDailyLimitAndWhenTheAIIsDown(t *testing.T) {
	w := newWorld(t, &fakeWriter{answers: []string{""}})
	if _, body := w.call("POST", "/api/lessons", "good", `{"topic":"tides"}`); !strings.Contains(body, "couldn’t finish that lesson") {
		t.Error(body)
	}
	w.allowed, w.writer.calls = false, 0
	if _, body := w.call("POST", "/api/lessons", "good", `{"topic":"moon"}`); !strings.Contains(body, "used all 50") || w.writer.calls != 0 {
		t.Error(body)
	}
}

func TestChangesAreCheckedAndScopedToTheOwner(t *testing.T) {
	w := newWorld(t, &fakeWriter{answers: []string{sample(nil)}})
	for _, body := range []string{`{"user_id":"x"}`, `{"step":-1}`, `{"way":"fly"}`, `{"finished":false}`, `nope`} {
		if status, _ := w.call("PATCH", "/api/lessons/"+lessonID, "good", body); status != http.StatusBadRequest {
			t.Errorf("%s gave %d", body, status)
		}
	}
	if status, _ := w.call("PATCH", "/api/lessons/"+lessonID, "good", `{"step":2}`); status != 200 {
		t.Errorf("valid change gave %d", status)
	}
	if last := w.queries[len(w.queries)-1]; !strings.Contains(last, "user_id=eq.u1") || !strings.Contains(last, "id=eq."+lessonID) {
		t.Errorf("not scoped: %s", last)
	}
	if status, _ := w.call("GET", "/api/lessons/not-an-id", "good", ""); status != http.StatusNotFound {
		t.Errorf("bad id gave %d", status)
	}
}

func TestLeavingMidwayStillSavesTheLesson(t *testing.T) {
	writer := &fakeWriter{answers: []string{sample(nil)}, hold: make(chan struct{})}
	w := newWorld(t, writer)
	ctx, leave := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer leave()
	request, _ := http.NewRequestWithContext(ctx, "POST", w.url+"/api/lessons", strings.NewReader(`{"topic":"tides"}`))
	request.Header.Set("Authorization", "Bearer good")
	if response, err := http.DefaultClient.Do(request); err == nil {
		_, _ = io.ReadAll(response.Body)
		response.Body.Close()
	}
	time.Sleep(100 * time.Millisecond)
	close(writer.hold)
	w.service.Finish(context.Background())
	if len(w.saved) != 1 {
		t.Fatalf("saved %d lessons", len(w.saved))
	}
}

func TestAStalledAttemptIsStartedAgain(t *testing.T) {
	writer := &fakeWriter{answers: []string{sample(nil)}, hold: make(chan struct{})}
	w := newWorld(t, writer)
	w.service.patience = 200 * time.Millisecond
	time.AfterFunc(300*time.Millisecond, func() { close(writer.hold) })
	if _, body := w.call("POST", "/api/lessons", "good", `{"topic":"tides"}`); !strings.Contains(body, `"done"`) || writer.calls != 2 {
		t.Fatalf("%d calls: %s", writer.calls, body)
	}
}
