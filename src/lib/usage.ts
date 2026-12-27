import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from './supabase/admin';
import { createSupabaseServerClient } from './supabase/server';
import { PLANS, resolveTier, type PlanFeatures, type SubscriptionTier } from './plans';

export type UsageType = 'course' | 'study_kit' | 'genie_message';

const LIMIT_KEYS = {
  course: 'courses_per_month',
  study_kit: 'study_kits_per_month',
  genie_message: 'genie_messages_per_day',
} as const satisfies Record<UsageType, keyof PlanFeatures>;

const LABELS: Record<UsageType, string> = {
  course: 'courses this month',
  study_kit: 'study kits this month',
  genie_message: 'Genie messages today',
};

export async function getUserTier(): Promise<SubscriptionTier> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'free';

  const { data } = await supabase
    .from('user_subscriptions')
    .select('plan_id, status, current_period_end')
    .eq('user_id', user.id)
    .maybeSingle();

  return resolveTier(data);
}

export async function consumeUsage(userId: string, type: UsageType): Promise<NextResponse | null> {
  const limit = PLANS[await getUserTier()][LIMIT_KEYS[type]];
  if (limit === 'unlimited') return null;

  const { data: allowed, error } = await createServerSupabaseClient().rpc('consume_usage', {
    p_user_id: userId,
    p_type: type,
    p_limit: limit,
  });

  if (error) {
    console.error('Usage check failed, allowing request:', error.message);
    return null;
  }

  if (allowed) return null;

  const message = `You have used all ${limit} ${LABELS[type]}. Upgrade to Premium for unlimited access.`;
  return NextResponse.json({ error: message, message, code: 'usage_limit' }, { status: 429 });
}
