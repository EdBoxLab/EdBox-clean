package account

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"time"

	"edbox/backend/internal/limit"
	"edbox/backend/internal/supabase"
	"edbox/backend/internal/web"
)

type Allowance struct {
	kind  string
	free  int
	label string
}

var (
	GenieMessage = Allowance{"genie_message", 50, "Genie messages today"}
	StudyKit     = Allowance{"study_kit", 60, "study kits this month"}
)

type Route func(w http.ResponseWriter, r *http.Request, user supabase.User) error

func SignedIn(db *supabase.Client, next Route) http.Handler {
	return web.Handler(func(w http.ResponseWriter, r *http.Request) error {
		user, err := db.SignedIn(r)
		if errors.Is(err, supabase.ErrSignedOut) {
			return web.Fail(http.StatusUnauthorized, "Unauthorized", nil)
		}
		if err != nil {
			return web.Fail(http.StatusServiceUnavailable, "We can’t check your sign-in right now. Try again soon.", err)
		}
		return next(w, r, user)
	})
}

func Allow(ctx context.Context, limiter *limit.Limiter, user supabase.User) error {
	if !limiter.Allow(ctx, user.ID) {
		return web.Fail(http.StatusTooManyRequests, "Too many requests. Please wait a few minutes.", nil)
	}
	return nil
}

type subscription struct {
	Plan   *string    `json:"plan_id"`
	Status *string    `json:"status"`
	PaidTo *time.Time `json:"current_period_end"`
}

func (s subscription) premium(now time.Time) bool {
	if s.Plan == nil || !strings.HasPrefix(*s.Plan, "premium") {
		return false
	}
	if s.Status == nil || *s.Status == "" || *s.Status == "active" {
		return true
	}
	return s.PaidTo != nil && s.PaidTo.After(now)
}

func IsPremium(ctx context.Context, db *supabase.Client, user supabase.User) bool {
	var plans []subscription
	query := url.Values{"user_id": {"eq." + user.ID}, "select": {"plan_id,status,current_period_end"}, "limit": {"1"}}
	if err := db.Rows(ctx, user, http.MethodGet, "user_subscriptions", query, nil, &plans); err != nil {
		slog.Warn("could not read the plan, using free limits", "error", err)
	}
	return len(plans) > 0 && plans[0].premium(time.Now())
}

func Spend(ctx context.Context, db *supabase.Client, user supabase.User, allowance Allowance) error {
	if IsPremium(ctx, db, user) {
		return nil
	}
	var allowed bool
	body := map[string]any{"p_user_id": user.ID, "p_type": allowance.kind, "p_limit": allowance.free}
	if err := db.CallAsService(ctx, "consume_usage", body, &allowed); err != nil {
		slog.Error("usage check failed, allowing request", "error", err)
		return nil
	}
	if !allowed {
		return web.Fail(http.StatusTooManyRequests, fmt.Sprintf("You have used all %d %s. Upgrade to Premium for unlimited access.", allowance.free, allowance.label), nil)
	}
	return nil
}
