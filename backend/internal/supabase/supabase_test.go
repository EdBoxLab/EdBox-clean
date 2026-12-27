package supabase

import (
	"encoding/base64"
	"net/http/httptest"
	"testing"

	"net/http"
)

func TestReadsTheSessionCookie(t *testing.T) {
	client, err := New("https://abc.supabase.co", "anon", "service")
	if err != nil {
		t.Fatal(err)
	}
	encoded := "base64-" + base64.RawURLEncoding.EncodeToString([]byte(`{"access_token":"tok"}`))
	for name, cookies := range map[string]map[string]string{
		"whole":     {"sb-abc-auth-token": encoded},
		"in chunks": {"sb-abc-auth-token.0": encoded[:12], "sb-abc-auth-token.1": encoded[12:]},
		"plain":     {"sb-abc-auth-token": "%7B%22access_token%22%3A%22tok%22%7D"},
	} {
		request := httptest.NewRequest("GET", "/", nil)
		for key, value := range cookies {
			request.AddCookie(&http.Cookie{Name: key, Value: value})
		}
		if got := client.token(request); got != "tok" {
			t.Errorf("%s: got %q", name, got)
		}
	}
	other := httptest.NewRequest("GET", "/", nil)
	other.AddCookie(&http.Cookie{Name: "sb-other-auth-token", Value: encoded})
	if client.token(other) != "" {
		t.Error("used a cookie from another project")
	}
}
