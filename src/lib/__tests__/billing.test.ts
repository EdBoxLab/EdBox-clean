/** @jest-environment node */
import crypto from 'crypto';
import { resolveTier } from '../plans';
import { cleanJsonResponse } from '../ai-providers';

const mockUpsert = jest.fn().mockResolvedValue({ error: null });
const mockLookup = jest.fn().mockResolvedValue({ data: null });

jest.mock('@/lib/supabase/admin', () => ({
  createServerSupabaseClient: () => ({
    from: () => ({
      upsert: mockUpsert,
      select: () => ({ eq: () => ({ maybeSingle: mockLookup }) }),
      update: () => ({ eq: async () => ({ error: null }) }),
    }),
  }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  process.env.PAYSTACK_SECRET_KEY = 'test-secret';
});

const sendWebhook = async (payload: object, signature?: string) => {
  const { POST } = await import('@/app/api/payments/paystack/webhook/route');
  const body = JSON.stringify(payload);
  const valid = crypto.createHmac('sha512', 'test-secret').update(body).digest('hex');
  return POST(new Request('http://localhost/webhook', {
    method: 'POST',
    body,
    headers: { 'x-paystack-signature': signature ?? valid },
  }));
};

describe('resolveTier', () => {
  const future = new Date(Date.now() + 86400000).toISOString();
  const past = new Date(Date.now() - 86400000).toISOString();

  it.each([
    [null, 'free'],
    [{ plan_id: 'free', status: 'active' }, 'free'],
    [{ plan_id: 'premium', status: 'active' }, 'premium'],
    [{ plan_id: 'premium_monthly', status: 'active' }, 'premium'],
    [{ plan_id: 'premium', status: 'cancelled', current_period_end: future }, 'premium'],
    [{ plan_id: 'premium', status: 'cancelled', current_period_end: past }, 'free'],
  ])('resolves %j to %s', (subscription, tier) => {
    expect(resolveTier(subscription)).toBe(tier);
  });
});

describe('paystack webhook', () => {
  const customer = { customer_code: 'CUS_1' };

  it('rejects a bad signature', async () => {
    expect((await sendWebhook({ event: 'charge.success', data: {} }, 'nope')).status).toBe(401);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('gives yearly buyers a full year of premium', async () => {
    const data = { customer, paid_at: '2026-01-15T00:00:00Z', metadata: { user_id: 'u1', plan_id: 'premium_yearly' } };
    expect((await sendWebhook({ event: 'charge.success', data })).status).toBe(200);
    expect(mockUpsert.mock.calls[0][0]).toMatchObject({ user_id: 'u1', plan_id: 'premium', billing_interval: 'year' });
    expect(mockUpsert.mock.calls[0][0].current_period_end).toMatch(/^2027-01-1[45]/);
  });

  it('matches renewals without metadata by customer code', async () => {
    mockLookup.mockResolvedValueOnce({ data: { user_id: 'u2' } });
    await sendWebhook({ event: 'charge.success', data: { customer, plan: { interval: 'monthly' } } });
    expect(mockUpsert.mock.calls[0][0]).toMatchObject({ user_id: 'u2', billing_interval: 'month' });
  });
});

describe('cleanJsonResponse', () => {
  it.each([
    ['[{"a":1},{"a":2}]', [{ a: 1 }, { a: 2 }]],
    ['Here you go: {"a":[1,2]} done', { a: [1, 2] }],
    ['```json\n[{"a":1}]\n```', [{ a: 1 }]],
  ])('parses %s', (text, expected) => {
    expect(JSON.parse(cleanJsonResponse(text))).toEqual(expected);
  });
});
