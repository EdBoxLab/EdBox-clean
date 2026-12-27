/** @jest-environment node */
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';

const mockInitialize = jest.fn().mockResolvedValue({ status: true, data: { authorization_url: 'x' } });
let mockUser: { id: string; email: string } | null = null;
let mockRow: object | null = null;

const mockQuery: any = {};
['select', 'eq', 'match', 'order', 'limit'].forEach((method) => { mockQuery[method] = () => mockQuery; });
mockQuery.maybeSingle = async () => ({ data: mockRow });
mockQuery.single = async () => ({ data: mockRow });

jest.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user: mockUser } }) },
    from: () => mockQuery,
  }),
}));
jest.mock('@/lib/supabase/admin', () => ({ createServerSupabaseClient: () => ({ from: () => mockQuery }) }));
jest.mock('@/lib/services/paystack', () => ({
  initializeTransaction: (...args: unknown[]) => mockInitialize(...args),
}));

const post = (body: object) => new NextRequest('http://localhost/api', { method: 'POST', body: JSON.stringify(body) });
const signIn = () => { mockUser = { id: 'u1', email: 'u1@example.com' }; };

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service';
  process.env.GEMINI_API_KEY_1 = 'secret-gemini-key';
});

beforeEach(() => {
  mockUser = null;
  mockRow = null;
  jest.clearAllMocks();
});

const PUBLIC_ROUTES = [
  'analytics/share', 'analytics/share-count', 'beta-status', 'certificate/[id]', 'log-error',
  'monitor/vercel-logs/drain', 'payments/paystack/webhook', 'study-kit/[id]', 'waitlist',
];

it('has an auth check in every route that is not deliberately public', () => {
  const root = path.join(process.cwd(), 'src/app/api');
  const open = (fs.readdirSync(root, { recursive: true }) as string[])
    .map((file) => file.replace(/\\/g, '/'))
    .filter((file) => file.endsWith('/route.ts'))
    .filter((file) => !/guard\(|findLesson\(|auth\.getUser\(|requireAdmin\(/.test(fs.readFileSync(path.join(root, file), 'utf8')))
    .map((file) => file.replace('/route.ts', ''))
    .filter((route) => !PUBLIC_ROUTES.includes(route));
  expect(open).toEqual([]);
});

it('keeps every lesson route behind sign-in', async () => {
  const context = { params: Promise.resolve({ id: 'l1' }) };
  const [list, lesson, ask, play] = await Promise.all([
    import('../lessons/route'), import('../lessons/[id]/route'), import('../lessons/[id]/ask/route'), import('../lessons/[id]/play/route'),
  ]);
  const responses = await Promise.all([
    list.GET(), list.POST(post({ topic: 'tides' })),
    lesson.GET(post({}), context), lesson.PATCH(post({ step: 1 }), context), lesson.DELETE(post({}), context),
    ask.POST(post({ question: 'why?' }), context), play.POST(post({}), context),
  ]);
  expect(responses.map(({ status }) => status)).toEqual(Array(7).fill(401));
});

it('never returns the Gemini key', async () => {
  const { GET } = await import('../pulse/live/route');
  expect((await GET()).status).toBe(401);
  signIn();
  expect(await (await GET()).text()).not.toContain('secret-gemini-key');
});

it('blocks non-admins from admin routes', async () => {
  const { POST } = await import('../admin/performance/route');
  expect((await POST(post({ action: 'clear_cache' }))).status).toBe(401);
  signIn();
  expect((await POST(post({ action: 'clear_cache' }))).status).toBe(403);
});

it('ignores a price sent by the browser', async () => {
  const { POST } = await import('../payments/paystack/initialize/route');
  signIn();
  await POST(post({ amount: 1, plan: 'premium_monthly', currency: 'USD', metadata: { user_id: 'other' } }));
  expect(mockInitialize).toHaveBeenCalledWith(
    'u1@example.com', 699, 'USD', 'premium_monthly', { user_id: 'u1', interval: 'monthly' }
  );
  expect((await POST(post({ amount: 1, plan: 'free', currency: 'USD' }))).status).toBe(400);
});

it('refuses to fetch arbitrary image URLs or touch sessions the user does not own', async () => {
  const { POST } = await import('../genie/interactive-course/evaluate-challenge/route');
  const fetchSpy = jest.spyOn(global, 'fetch');
  signIn();
  const challenge = { title: 't' };
  expect((await POST(post({ challenge, imageUrl: 'http://169.254.169.254/latest' }))).status).toBe(400);
  expect((await POST(post({ challenge, answer: 'a', sessionId: 'someone-elses' }))).status).toBe(404);
  expect(fetchSpy).not.toHaveBeenCalled();
});
