package lessons

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"time"

	"edbox/backend/internal/supabase"
	"edbox/backend/internal/web"
)

const freeMessagesPerDay = 50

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

func (s store) spendMessage(ctx context.Context, user supabase.User) error {
	var plans []subscription
	query := url.Values{"user_id": {"eq." + user.ID}, "select": {"plan_id,status,current_period_end"}, "limit": {"1"}}
	if err := s.db.Rows(ctx, user, http.MethodGet, "user_subscriptions", query, nil, &plans); err != nil {
		slog.Warn("could not read the plan, using free limits", "error", err)
	}
	if len(plans) > 0 && plans[0].premium(time.Now()) {
		return nil
	}

	var allowed bool
	body := map[string]any{"p_user_id": user.ID, "p_type": "genie_message", "p_limit": freeMessagesPerDay}
	if err := s.db.CallAsService(ctx, "consume_usage", body, &allowed); err != nil {
		slog.Error("usage check failed, allowing request", "error", err)
		return nil
	}
	if !allowed {
		return web.Fail(http.StatusTooManyRequests, fmt.Sprintf("You have used all %d Genie messages today. Upgrade to Premium for unlimited access.", freeMessagesPerDay), nil)
	}
	return nil
}
