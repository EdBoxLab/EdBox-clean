import { createServerSupabaseClient } from '@/lib/supabase/admin';

interface PaystackCharge {
  amount?: number;
  currency?: string;
  paid_at?: string;
  metadata?: { user_id?: string; plan_id?: string } | string | null;
  customer?: { customer_code?: string };
  plan?: { interval?: string } | string | null;
}

const addPeriod = (from: Date, yearly: boolean) => {
  const end = new Date(from);
  if (yearly) end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end.toISOString();
};

export async function activateSubscription(charge: PaystackCharge): Promise<'activated' | 'ignored'> {
  const db = createServerSupabaseClient();
  const metadata = typeof charge.metadata === 'object' ? charge.metadata : null;
  const customerCode = charge.customer?.customer_code;
  let userId = metadata?.user_id;

  if (!userId && customerCode) {
    const { data } = await db
      .from('user_subscriptions')
      .select('user_id')
      .eq('paystack_customer_code', customerCode)
      .maybeSingle();
    userId = data?.user_id;
  }

  if (!userId) return 'ignored';

  const interval = typeof charge.plan === 'object' ? charge.plan?.interval : undefined;
  const yearly = interval === 'annually' || !!metadata?.plan_id?.includes('yearly');
  const paidAt = charge.paid_at ? new Date(charge.paid_at) : new Date();

  const { error } = await db.from('user_subscriptions').upsert({
    user_id: userId,
    plan_id: 'premium',
    status: 'active',
    billing_interval: yearly ? 'year' : 'month',
    paystack_customer_code: customerCode,
    currency: charge.currency,
    amount: charge.amount ? charge.amount / 100 : null,
    current_period_end: addPeriod(paidAt, yearly),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });

  if (error) throw error;
  return 'activated';
}

export async function updateSubscription(customerCode: string | undefined, values: Record<string, unknown>) {
  if (!customerCode) return;

  const { error } = await createServerSupabaseClient()
    .from('user_subscriptions')
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq('paystack_customer_code', customerCode);

  if (error) throw error;
}
