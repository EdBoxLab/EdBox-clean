package account

import (
	"testing"
	"time"
)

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
