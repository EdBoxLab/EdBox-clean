package limit

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"time"
)

type Limiter struct {
	name, url, token string
	max              int
	window           time.Duration
	http             *http.Client
}

func New(name, url, token string, max int, window time.Duration) *Limiter {
	return &Limiter{name: name, url: url, token: token, max: max, window: window, http: &http.Client{Timeout: 3 * time.Second}}
}

func (l *Limiter) Allow(ctx context.Context, user string) bool {
	if l.url == "" || l.token == "" {
		return true
	}
	seconds := int64(l.window.Seconds())
	key := fmt.Sprintf("edbox:ratelimit:backend-%s:%s:%d", l.name, user, time.Now().Unix()/seconds)
	body, _ := json.Marshal([][]any{{"INCR", key}, {"EXPIRE", key, seconds}})
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, l.url+"/pipeline", bytes.NewReader(body))
	if err != nil {
		return true
	}
	request.Header.Set("Authorization", "Bearer "+l.token)
	response, err := l.http.Do(request)
	if err != nil {
		slog.Warn("rate limiter unavailable", "error", err)
		return true
	}
	defer response.Body.Close()
	var results []struct {
		Result int `json:"result"`
	}
	if json.NewDecoder(response.Body).Decode(&results) != nil || len(results) == 0 {
		slog.Warn("rate limiter gave no answer", "status", response.StatusCode)
		return true
	}
	return results[0].Result <= l.max
}
