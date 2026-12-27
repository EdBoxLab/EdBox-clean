import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { activateSubscription, updateSubscription } from '@/lib/services/billing';

const isValidSignature = (body: string, signature: string | null) => {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || !signature) return false;

  const expected = Buffer.from(crypto.createHmac('sha512', secret).update(body).digest('hex'));
  const received = Buffer.from(signature);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};

export async function POST(req: Request) {
  const body = await req.text();

  if (!isValidSignature(body, req.headers.get('x-paystack-signature'))) {
    return new NextResponse('Invalid signature', { status: 401 });
  }

  try {
    const { event, data } = JSON.parse(body);
    const customerCode = data.customer?.customer_code;

    switch (event) {
      case 'charge.success': {
        const result = await activateSubscription(data);
        if (result === 'ignored') console.error('Paystack charge has no matching user:', data.reference);
        break;
      }
      case 'subscription.create':
        await updateSubscription(customerCode, {
          paystack_subscription_code: data.subscription_code,
          ...(data.next_payment_date && { current_period_end: new Date(data.next_payment_date).toISOString() }),
        });
        break;
      case 'subscription.disable':
      case 'subscription.not_renew':
        await updateSubscription(customerCode, { status: 'cancelled' });
        break;
      case 'invoice.payment_failed':
        await updateSubscription(customerCode, { status: 'past_due' });
        break;
    }

    return new NextResponse('OK');
  } catch (error) {
    console.error('Paystack webhook error:', error);
    return new NextResponse('Internal Error', { status: 500 });
  }
}
