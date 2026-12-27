import { resolveTier, type SubscriptionTier } from './plans';
import { createSupabaseServerClient } from './supabase/server';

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
