export type SubscriptionTier = 'free' | 'premium';

export interface PlanFeatures {
  genie_messages_per_day: number | 'unlimited';
  ads_in_feed: boolean;
  unlimited_notes: boolean;
  circles_per_month: number | 'unlimited';
  advanced_notes_details: boolean;
}

export const PLANS: Record<SubscriptionTier, PlanFeatures> = {
  free: {
    genie_messages_per_day: 50,
    ads_in_feed: true,
    unlimited_notes: true,
    circles_per_month: 10,
    advanced_notes_details: false,
  },
  premium: {
    genie_messages_per_day: 'unlimited',
    ads_in_feed: false,
    unlimited_notes: true,
    circles_per_month: 'unlimited',
    advanced_notes_details: true,
  },
};

export interface SubscriptionRecord {
  plan_id?: string | null;
  status?: string | null;
  current_period_end?: string | null;
}

export function resolveTier(subscription?: SubscriptionRecord | null): SubscriptionTier {
  if (!subscription?.plan_id?.startsWith('premium')) return 'free';
  if (!subscription.status || subscription.status === 'active') return 'premium';

  const paidUntil = subscription.current_period_end;
  return paidUntil && new Date(paidUntil).getTime() > Date.now() ? 'premium' : 'free';
}
