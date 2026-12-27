import { NextResponse } from 'next/server';
import { guard } from '@/lib/api/guard';
import { activateSubscription } from '@/lib/services/billing';
import { verifyTransaction } from '@/lib/services/paystack';

const redirectTo = (path: string) => NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}${path}`);

export async function GET(req: Request) {
  const reference = new URL(req.url).searchParams.get('reference');
  if (!reference) return redirectTo('/pricing?error=no_reference');

  try {
    const auth = await guard();
    if (!auth.ok) return redirectTo('/pricing?error=unauthorized');

    const { status, data } = await verifyTransaction(reference);
    if (!status || data.status !== 'success') return redirectTo('/pricing?error=payment_failed');
    if (data.metadata?.user_id !== auth.user.id) return redirectTo('/pricing?error=unauthorized');

    const paidAt = new Date(data.paid_at ?? data.paidAt ?? Date.now());
    const isRecent = Date.now() - paidAt.getTime() < 24 * 60 * 60 * 1000;
    if (isRecent) await activateSubscription({ ...data, paid_at: paidAt.toISOString() });

    return redirectTo('/settings?success=subscription_activated');
  } catch (error) {
    console.error('Paystack callback error:', error);
    return redirectTo('/pricing?error=unknown_error');
  }
}
