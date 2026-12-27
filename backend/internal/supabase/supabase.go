package supabase

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

var ErrSignedOut = errors.New("signed out")

type Client struct {
	base    string
	anon    string
	service string
	cookie  string
	http    *http.Client
}

type User struct {
	ID    string
	Token string
}

func New(base, anon, service string) (*Client, error) {
	parsed, err := url.Parse(base)
	if err != nil || parsed.Hostname() == "" {
		return nil, fmt.Errorf("invalid Supabase URL %q", base)
	}
	return &Client{
		base:    base,
		anon:    anon,
		service: service,
		cookie:  "sb-" + strings.Split(parsed.Hostname(), ".")[0] + "-auth-token",
		http:    &http.Client{Timeout: 20 * time.Second},
	}, nil
}

func (c *Client) SignedIn(r *http.Request) (User, error) {
	token := c.token(r)
	if token == "" {
		return User{}, ErrSignedOut
	}
	var user struct {
		ID string `json:"id"`
	}
	if err := c.send(r.Context(), http.MethodGet, "/auth/v1/user", token, c.anon, nil, &user); err != nil {
		var failure *Error
		if errors.As(err, &failure) && failure.Status < 500 {
			return User{}, ErrSignedOut
		}
		return User{}, err
	}
	if user.ID == "" {
		return User{}, ErrSignedOut
	}
	return User{ID: user.ID, Token: token}, nil
}

func (c *Client) token(r *http.Request) string {
	if bearer, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer "); ok {
		return strings.TrimSpace(bearer)
	}
	raw := ""
	if cookie, err := r.Cookie(c.cookie); err == nil {
		raw = cookie.Value
	} else {
		for i := 0; ; i++ {
			part, err := r.Cookie(c.cookie + "." + strconv.Itoa(i))
			if err != nil {
				break
			}
			raw += part.Value
		}
	}
	if encoded, ok := strings.CutPrefix(raw, "base64-"); ok {
		decoded, err := base64.RawURLEncoding.DecodeString(strings.TrimRight(encoded, "="))
		if err != nil {
			return ""
		}
		raw = string(decoded)
	} else if decoded, err := url.QueryUnescape(raw); err == nil {
		raw = decoded
	}
	var session struct {
		AccessToken string `json:"access_token"`
	}
	if json.Unmarshal([]byte(raw), &session) != nil {
		return ""
	}
	return session.AccessToken
}

func (c *Client) Rows(ctx context.Context, user User, method, table string, query url.Values, body, out any) error {
	return c.send(ctx, method, "/rest/v1/"+table+"?"+query.Encode(), user.Token, c.anon, body, out)
}

func (c *Client) Trusted(user User) User {
	return User{ID: user.ID, Token: c.service}
}

func (c *Client) CallAsService(ctx context.Context, function string, body, out any) error {
	return c.send(ctx, http.MethodPost, "/rest/v1/rpc/"+function, c.service, c.service, body, out)
}

type Error struct {
	Status int
	Body   string
}

func (e *Error) Error() string { return fmt.Sprintf("supabase %d: %s", e.Status, e.Body) }

func (c *Client) send(ctx context.Context, method, path, token, key string, body, out any) error {
	var reader io.Reader
	if body != nil {
		encoded, err := json.Marshal(body)
		if err != nil {
			return err
		}
		reader = bytes.NewReader(encoded)
	}
	request, err := http.NewRequestWithContext(ctx, method, c.base+path, reader)
	if err != nil {
		return err
	}
	request.Header.Set("apikey", key)
	request.Header.Set("Authorization", "Bearer "+token)
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
		request.Header.Set("Prefer", "return=representation")
	}
	response, err := c.http.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	data, err := io.ReadAll(io.LimitReader(response.Body, 16<<20))
	if err != nil {
		return err
	}
	if response.StatusCode >= 300 {
		return &Error{Status: response.StatusCode, Body: string(data[:min(len(data), 400)])}
	}
	if out == nil || len(data) == 0 {
		return nil
	}
	return json.Unmarshal(data, out)
}
