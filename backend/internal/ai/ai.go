package ai

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"
)

type Request struct {
	System    string
	Prompt    string
	JSON      bool
	MaxTokens int
	Fast      bool
	Files     []File
}

type File struct {
	MIME string
	Data string
}

type Writer interface {
	Write(ctx context.Context, request Request, onText func(soFar string)) (string, error)
}

func Twice(ctx context.Context, writer Writer, patience time.Duration, request Request, onText func(string), use func(answer string) error) error {
	attempt := func() error {
		ctx, cancel := context.WithTimeout(ctx, patience)
		defer cancel()
		answer, err := writer.Write(ctx, request, onText)
		if err != nil {
			return err
		}
		return use(answer)
	}
	err := attempt()
	if err == nil || ctx.Err() != nil {
		return err
	}
	slog.Warn("AI attempt failed, trying once more", "error", err)
	return attempt()
}

type key struct {
	name  string
	value string
	write func(ctx context.Context, key string, request Request, onText func(string)) (string, error)
}

type Remote struct {
	http      *http.Client
	keys      []key
	mu        sync.Mutex
	rest      map[string]time.Time
	next      int
	model     string
	fast      string
	geminiURL string
	groqURL   string
}

var errBusy = errors.New("key is out of quota")

func NewRemote(geminiKeys []string, geminiModel, fastModel string, groqKeys []string) *Remote {
	r := &Remote{http: &http.Client{}, rest: map[string]time.Time{}, model: geminiModel, fast: fastModel,
		geminiURL: "https://generativelanguage.googleapis.com/v1beta/models/", groqURL: "https://api.groq.com/openai/v1/chat/completions"}
	for _, value := range geminiKeys {
		r.keys = append(r.keys, key{"gemini", value, r.gemini})
	}
	for _, value := range groqKeys {
		r.keys = append(r.keys, key{"groq", value, r.groq})
	}
	return r
}

func (r *Remote) order() []key {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.next++
	groups := map[string][]key{}
	var names []string
	for _, k := range r.keys {
		if _, seen := groups[k.name]; !seen {
			names = append(names, k.name)
			groups[k.name] = nil
		}
		if time.Now().After(r.rest[k.value]) {
			groups[k.name] = append(groups[k.name], k)
		}
	}
	var order []key
	for _, name := range names {
		group := groups[name]
		for i := range group {
			order = append(order, group[(i+r.next)%len(group)])
		}
	}
	if len(order) == 0 {
		return r.keys
	}
	return order
}

func (r *Remote) Write(ctx context.Context, request Request, onText func(string)) (string, error) {
	err := errors.New("no AI keys are set")
	broken := map[string]bool{}
	for _, k := range r.order() {
		if broken[k.name] {
			continue
		}
		var text string
		if text, err = k.write(ctx, k.value, request, onText); err == nil {
			return text, nil
		}
		if ctx.Err() != nil {
			return "", ctx.Err()
		}
		if errors.Is(err, errBusy) {
			r.mu.Lock()
			r.rest[k.value] = time.Now().Add(time.Hour)
			r.mu.Unlock()
			continue
		}
		slog.Warn("AI provider failed", "provider", k.name, "error", err)
		broken[k.name] = true
	}
	return "", err
}

func (r *Remote) gemini(ctx context.Context, apiKey string, request Request, onText func(string)) (string, error) {
	model := r.model
	if request.Fast {
		model = r.fast
	}
	parts := []any{}
	for _, file := range request.Files {
		parts = append(parts, map[string]any{"inlineData": map[string]any{"mimeType": file.MIME, "data": file.Data}})
	}
	parts = append(parts, map[string]any{"text": request.Prompt})
	generation := map[string]any{"maxOutputTokens": request.MaxTokens, "temperature": 0.7}
	if request.JSON {
		generation["responseMimeType"] = "application/json"
	}
	if strings.HasPrefix(model, "gemini-3") {
		generation["thinkingConfig"] = map[string]any{"thinkingLevel": "low"}
	}
	body := map[string]any{
		"systemInstruction": map[string]any{"parts": []any{map[string]any{"text": request.System}}},
		"contents":          []any{map[string]any{"role": "user", "parts": parts}},
		"generationConfig":  generation,
	}
	var finish string
	text, err := r.stream(ctx, r.geminiURL+model+":streamGenerateContent?alt=sse",
		http.Header{"X-Goog-Api-Key": {apiKey}}, body, onText, func(data []byte) (string, error) {
			var event struct {
				Candidates []struct {
					FinishReason string `json:"finishReason"`
					Content      struct {
						Parts []struct {
							Text    string `json:"text"`
							Thought bool   `json:"thought"`
						} `json:"parts"`
					} `json:"content"`
				} `json:"candidates"`
			}
			if err := json.Unmarshal(data, &event); err != nil {
				return "", err
			}
			var delta strings.Builder
			for _, candidate := range event.Candidates {
				if candidate.FinishReason != "" {
					finish = candidate.FinishReason
				}
				for _, part := range candidate.Content.Parts {
					if !part.Thought {
						delta.WriteString(part.Text)
					}
				}
			}
			return delta.String(), nil
		})
	if err == nil && finish != "STOP" {
		return "", fmt.Errorf("gemini stopped early: %q", finish)
	}
	return text, err
}

func (r *Remote) groq(ctx context.Context, apiKey string, request Request, onText func(string)) (string, error) {
	if len(request.Files) > 0 {
		return "", errors.New("groq cannot read files")
	}
	body := map[string]any{
		"model":       "llama-3.3-70b-versatile",
		"temperature": 0.7,
		"max_tokens":  request.MaxTokens,
		"stream":      true,
		"messages": []any{
			map[string]any{"role": "system", "content": request.System},
			map[string]any{"role": "user", "content": request.Prompt},
		},
	}
	if request.JSON {
		body["response_format"] = map[string]any{"type": "json_object"}
	}
	return r.stream(ctx, r.groqURL, http.Header{"Authorization": {"Bearer " + apiKey}}, body, onText,
		func(data []byte) (string, error) {
			var event struct {
				Choices []struct {
					Delta struct {
						Content string `json:"content"`
					} `json:"delta"`
				} `json:"choices"`
			}
			if err := json.Unmarshal(data, &event); err != nil || len(event.Choices) == 0 {
				return "", err
			}
			return event.Choices[0].Delta.Content, nil
		})
}

func (r *Remote) stream(ctx context.Context, url string, headers http.Header, body any, onText func(string), read func([]byte) (string, error)) (string, error) {
	encoded, err := json.Marshal(body)
	if err != nil {
		return "", err
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(encoded))
	if err != nil {
		return "", err
	}
	request.Header = headers
	request.Header.Set("Content-Type", "application/json")
	response, err := r.http.Do(request)
	if err != nil {
		return "", err
	}
	defer response.Body.Close()
	if response.StatusCode == http.StatusTooManyRequests {
		return "", errBusy
	}
	if response.StatusCode != http.StatusOK {
		reason, _ := io.ReadAll(io.LimitReader(response.Body, 400))
		return "", fmt.Errorf("status %d: %s", response.StatusCode, reason)
	}

	var text strings.Builder
	lines := bufio.NewScanner(response.Body)
	lines.Buffer(make([]byte, 64<<10), 8<<20)
	for lines.Scan() {
		data, ok := bytes.CutPrefix(lines.Bytes(), []byte("data:"))
		data = bytes.TrimSpace(data)
		if !ok || len(data) == 0 || string(data) == "[DONE]" {
			continue
		}
		delta, err := read(data)
		if err != nil {
			return "", err
		}
		text.WriteString(delta)
		if onText != nil && delta != "" {
			onText(text.String())
		}
	}
	if err := lines.Err(); err != nil {
		return "", err
	}
	if text.Len() == 0 {
		return "", errors.New("empty answer")
	}
	return text.String(), nil
}
