package ai

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestGeminiMovesToTheNextKeyAndIgnoresThoughts(t *testing.T) {
	var used []string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		used = append(used, r.Header.Get("X-Goog-Api-Key"))
		body, _ := io.ReadAll(r.Body)
		if len(used) == 1 {
			w.WriteHeader(http.StatusTooManyRequests)
			return
		}
		if r.URL.Path != "/gemini-3.1-pro-preview:streamGenerateContent" || r.URL.Query().Get("alt") != "sse" || !strings.Contains(string(body), `"responseMimeType":"application/json"`) {
			t.Errorf("unexpected request %s %s", r.URL, body)
		}
		fmt.Fprint(w, "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"hmm\",\"thought\":true}]}}]}\r\n\r\n")
		fmt.Fprint(w, "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"{\\\"a\\\":\"}]}}]}\r\n\r\n")
		fmt.Fprint(w, "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"1}\"}]},\"finishReason\":\"STOP\"}]}\r\n\r\n")
	}))
	defer server.Close()

	remote := NewRemote([]string{"one", "two"}, "gemini-3.1-pro-preview", "gemini-3.1-flash-lite-preview", nil)
	remote.geminiURL = server.URL + "/"
	var steps []string
	text, err := remote.Write(context.Background(), Request{JSON: true}, func(soFar string) { steps = append(steps, soFar) })
	if err != nil || text != `{"a":1}` || len(steps) != 2 {
		t.Fatalf("got %q %v %v", text, steps, err)
	}
	if len(used) != 2 || used[0] == used[1] {
		t.Fatalf("keys used: %v", used)
	}
}

func TestFallsBackToGroqWhenGeminiIsCutShort(t *testing.T) {
	gemini := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprint(w, "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"half\"}]},\"finishReason\":\"MAX_TOKENS\"}]}\n\n")
	}))
	defer gemini.Close()
	groq := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprint(w, "data: {\"choices\":[{\"delta\":{\"content\":\"whole\"}}]}\n\ndata: [DONE]\n\n")
	}))
	defer groq.Close()

	remote := NewRemote([]string{"one", "two"}, "gemini-3.1-pro-preview", "gemini-3.1-flash-lite-preview", []string{"g"})
	remote.geminiURL, remote.groqURL = gemini.URL+"/", groq.URL
	if text, err := remote.Write(context.Background(), Request{}, nil); err != nil || text != "whole" {
		t.Fatalf("got %q %v", text, err)
	}
}
