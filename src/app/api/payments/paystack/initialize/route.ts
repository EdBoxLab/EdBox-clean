import { NextResponse } from 'next/server';
import { z } from 'zod';
import { guard } from '@/lib/api/guard';
import { initializeTransaction } from '@/lib/services/paystack';
import { PRICING_PLANS } from '@/lib/utils/pricing';

const RequestSchema = z.object({
  plan: z.enum(['premium_monthly', 'premium_yearly']),
  currency: z.enum(['USD', 'NGN']),
});

export async function POST(req: Request) {
  try {
    const auth = await guard();
    if (!auth.ok) return auth.response;

    const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
    const plan = parsed.success
      ? PRICING_PLANS[parsed.data.currency].find(({ id }) => id === parsed.data.plan)
      : undefined;

    if (!plan || !auth.user.email) {
      return NextResponse.json({ error: 'Invalid plan or currency' }, { status: 400 });
    }

    const result = await initializeTransaction(
      auth.user.email,
      Math.round(plan.price * 100),
      plan.currency,
      plan.id,
      { user_id: auth.user.id, interval: plan.interval }
    );

    if (!result.status) return NextResponse.json({ error: result.message }, { status: 400 });
    return NextResponse.json(result.data);
  } catch (error) {
    console.error('Paystack initialization error:', error);
    return NextResponse.json({ error: 'Failed to start payment' }, { status: 500 });
  }
}
