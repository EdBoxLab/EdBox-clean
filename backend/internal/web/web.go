package web

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"runtime/debug"
	"time"
)

type Failure struct {
	Status  int
	Message string
	Cause   error
}

func (f *Failure) Error() string { return f.Message }
func (f *Failure) Unwrap() error { return f.Cause }

func Fail(status int, message string, cause error) *Failure {
	return &Failure{Status: status, Message: message, Cause: cause}
}

func AsFailure(err error) *Failure {
	var failure *Failure
	if errors.As(err, &failure) {
		return failure
	}
	return Fail(http.StatusInternalServerError, "Something went wrong. Try again.", err)
}

func JSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

type Handler func(w http.ResponseWriter, r *http.Request) error

func (h Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	defer func() {
		if value := recover(); value != nil {
			slog.Error("handler crashed", "path", r.URL.Path, "value", value, "stack", string(debug.Stack()))
			JSON(w, http.StatusInternalServerError, map[string]string{"error": "Something went wrong. Try again."})
		}
	}()
	if err := h(w, r); err != nil {
		failure := AsFailure(err)
		if failure.Cause != nil && r.Context().Err() == nil {
			slog.Error("request failed", "path", r.URL.Path, "status", failure.Status, "error", failure.Cause)
		}
		JSON(w, failure.Status, map[string]string{"error": failure.Message})
	}
}

func Read(w http.ResponseWriter, r *http.Request, into any, strict bool) error {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10))
	if strict {
		decoder.DisallowUnknownFields()
	}
	return decoder.Decode(into)
}

type recorder struct {
	http.ResponseWriter
	status int
}

func (r *recorder) WriteHeader(status int) {
	r.status = status
	r.ResponseWriter.WriteHeader(status)
}
func (r *recorder) Unwrap() http.ResponseWriter { return r.ResponseWriter }

func Log(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		started := time.Now()
		record := &recorder{w, http.StatusOK}
		next.ServeHTTP(record, r)
		if r.URL.Path != "/healthz" {
			slog.Info("request", "method", r.Method, "path", r.URL.Path, "status", record.status, "took", time.Since(started).Round(time.Millisecond).String())
		}
	})
}
