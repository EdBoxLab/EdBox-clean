package kits

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/base64"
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

const kitID = "22222222-2222-2222-2222-222222222222"

type writer func(ai.Request) (string, error)

func (f writer) Write(_ context.Context, request ai.Request, _ func(string)) (string, error) {
	return f(request)
}

func answers(request ai.Request) (string, error) {
	switch {
	case strings.Contains(request.Prompt, "multiple choice"):
		return `{"items":[{"question":"q","options":["a","b"],"correctAnswer":"1"},{"question":"broken","options":["a","b"],"correctAnswer":7}]}`, nil
	case strings.Contains(request.Prompt, "flashcards."):
		return "```json\n[{\"front\":\"f\",\"back\":\"b\",\"examRelevance\":9},{\"front\":\"only\"}]\n```", nil
	case strings.Contains(request.Prompt, "mind map"):
		return "", errors.New("AI is down")
	}
	return "# Notes\n\nPlenty of useful words about the topic at hand.", nil
}

type world struct {
	url   string
	mu    sync.Mutex
	saved []map[string]any
	kit   string
	spent int
	plan  string
}

func newWorld(t *testing.T, write writer) *world {
	w := &world{kit: "[]", plan: "[]"}
	database := httptest.NewServer(http.HandlerFunc(func(out http.ResponseWriter, r *http.Request) {
		w.mu.Lock()
		defer w.mu.Unlock()
		switch {
		case r.URL.Path == "/auth/v1/user" && r.Header.Get("Authorization") == "Bearer good":
			fmt.Fprint(out, `{"id":"u1"}`)
		case r.URL.Path == "/auth/v1/user":
			out.WriteHeader(http.StatusUnauthorized)
		case strings.HasSuffix(r.URL.Path, "/rpc/consume_usage"):
			w.spent++
			fmt.Fprint(out, "true")
		case strings.HasSuffix(r.URL.Path, "/user_subscriptions"):
			fmt.Fprint(out, w.plan)
		case r.Method == http.MethodPost || r.Method == http.MethodPatch:
			var row map[string]any
			_ = json.NewDecoder(r.Body).Decode(&row)
			w.saved = append(w.saved, row)
			fmt.Fprintf(out, `[{"id":%q}]`, kitID)
		default:
			fmt.Fprint(out, w.kit)
		}
	}))
	db, err := supabase.New(database.URL, "anon", "service")
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	New(db, write, limit.New("study-kit", "", "", 20, time.Minute), NewAdLimit("", "")).Routes(mux)
	app := httptest.NewServer(mux)
	t.Cleanup(func() { app.Close(); database.Close() })
	w.url = app.URL
	return w
}

func (w *world) call(method, path, token string, body any) (int, string) {
	encoded, _ := json.Marshal(body)
	request, _ := http.NewRequest(method, w.url+"/api/study-kit/"+path, bytes.NewReader(encoded))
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

func TestOnlySharedKitsAreOpen(t *testing.T) {
	w := newWorld(t, answers)
	w.kit = `[{"id":"` + kitID + `","title":"Shared","user_id":"secret-owner","generated_content":{},"content_types":[],"created_at":"2026-01-01T00:00:00Z"}]`
	for _, route := range []string{"GET list", "DELETE " + kitID, "POST chapters", "POST generate", "POST generate-more", "POST explain"} {
		method, path, _ := strings.Cut(route, " ")
		if status, _ := w.call(method, path, "", map[string]any{}); status != http.StatusUnauthorized {
			t.Errorf("%s gave %d", route, status)
		}
	}
	if status, body := w.call("GET", kitID, "", nil); status != 200 || strings.Contains(body, "secret-owner") {
		t.Errorf("shared kit gave %d %s", status, body)
	}
}

func TestMakesWhatItCanAndSavesOnlyThat(t *testing.T) {
	w := newWorld(t, answers)
	status, body := w.call("POST", "generate", "good", map[string]any{"prompt": "Tides", "contentTypes": []string{"quizzes", "flashcards", "mindmaps", "notes", "hack"}, "itemCount": 5})
	if status != 200 || !strings.Contains(body, `"type":"done"`) || !strings.Contains(body, `"total":7`) {
		t.Fatalf("%d %s", status, body)
	}
	row, _ := json.Marshal(w.saved[0])
	for _, want := range []string{`"content_types":["flashcards","notes","quizzes"]`, `"correctAnswer":1`, `"examRelevance":5`, `"title":"Tides"`, `"user_id":"u1"`} {
		if !strings.Contains(string(row), want) {
			t.Errorf("missing %s in %s", want, row)
		}
	}
	if strings.Contains(string(row), "broken") || strings.Contains(string(row), "only") || w.spent != 1 {
		t.Errorf("kept bad items, or spent %d: %s", w.spent, row)
	}
}

func TestNothingIsSavedWhenEverythingFails(t *testing.T) {
	w := newWorld(t, func(ai.Request) (string, error) { return "", errors.New("AI is down") })
	if _, body := w.call("POST", "generate", "good", map[string]any{"prompt": "Tides", "contentTypes": []string{"quizzes"}}); !strings.Contains(body, `"type":"error"`) || len(w.saved) != 0 {
		t.Fatalf("%s saved %d", body, len(w.saved))
	}
}

func TestMoreGoesWhereChapterKitsAreRead(t *testing.T) {
	w := newWorld(t, answers)
	w.plan = `[{"plan_id":"premium","status":"active"}]`
	w.kit = `[{"id":"` + kitID + `","title":"Kit","content_types":["quizzes"],"generated_content":{"chapters":[{"id":"chapter-1","quizzes":[{"question":"old"}]}]},"created_at":"2026-01-01T00:00:00Z"}]`
	if _, body := w.call("POST", "generate-more", "good", map[string]any{"studyKitId": kitID, "contentType": "quizzes"}); !strings.Contains(body, `"added":1`) {
		t.Fatal(body)
	}
	row, _ := json.Marshal(w.saved[0]["generated_content"])
	if !strings.Contains(string(row), `"old"`) || !strings.Contains(string(row), `"id":"extra"`) {
		t.Fatalf("%s", row)
	}
}

func TestFreeLearnersNeedAnAdForMore(t *testing.T) {
	w := newWorld(t, answers)
	w.kit = `[{"id":"` + kitID + `","title":"Kit","content_types":["quizzes"],"generated_content":{},"created_at":"2026-01-01T00:00:00Z"}]`
	if status, _ := w.call("POST", "generate-more", "good", map[string]any{"studyKitId": kitID, "contentType": "quizzes"}); status != http.StatusForbidden {
		t.Errorf("gave %d", status)
	}
}

func TestReadsWordFilesAndRejectsJunk(t *testing.T) {
	var file bytes.Buffer
	archive := zip.NewWriter(&file)
	part, _ := archive.Create("word/document.xml")
	_, _ = part.Write([]byte(`<w:document xmlns:w="w"><w:p><w:r><w:t>Tides rise</w:t></w:r><w:r><w:t xml:space="preserve"> and fall</w:t></w:r></w:p><w:p><w:t>Twice a day</w:t></w:p></w:document>`))
	archive.Close()
	w := newWorld(t, answers)
	encode := base64.StdEncoding.EncodeToString
	if _, body := w.call("POST", "chapters", "good", map[string]any{"fileName": "tides.docx", "fileContent": "data:x;base64," + encode(file.Bytes())}); !strings.Contains(body, `Tides rise and fall\n\nTwice a day`) || !strings.Contains(body, `"title":"tides"`) {
		t.Error(body)
	}
	if _, body := w.call("POST", "chapters", "good", map[string]any{"fileName": "x.bin", "fileContent": encode([]byte{0xff, 0xfe, 0, 1, 2})}); !strings.Contains(body, "couldn’t read any words") {
		t.Error(body)
	}
}

func TestChaptersKeepEveryWord(t *testing.T) {
	var text strings.Builder
	for i := range 6 {
		fmt.Fprintf(&text, "Chapter %d The one about é%d\n", i+1, i)
		for range 40 {
			fmt.Fprintf(&text, "Sentence in chapter %d with some ordinary words.\n", i+1)
		}
	}
	blocks := splitBlocks(text.String())
	if strings.Join(blocks, "") != text.String() {
		t.Fatal("blocks lost some text")
	}
	starts := []string{}
	for i, block := range blocks {
		if strings.HasPrefix(block, "Chapter ") {
			starts = append(starts, fmt.Sprintf(`{"start":%d,"title":"C%d"}`, i, len(starts)+1))
		}
	}
	chapters, err := parseOutline(`{"items":[`+strings.Join(starts, ",")+`,{"start":9999,"title":"nope"}]}`, blocks)
	if err != nil || len(chapters) != 6 || !strings.HasPrefix(chapters[3].Text, "Chapter 4") || strings.Contains(chapters[3].Text, "Chapter 5") {
		t.Fatalf("%d chapters, %v", len(chapters), err)
	}
	if even := splitEvenly(splitBlocks(strings.Repeat("é words ", 60000))); len(even) > maxChapters {
		t.Fatalf("%d parts", len(even))
	}
	long := strings.Repeat("é", 20000)
	if got := strings.Join(splitBlocks(long), ""); got != long {
		t.Fatal("cut a letter in half")
	}
}
