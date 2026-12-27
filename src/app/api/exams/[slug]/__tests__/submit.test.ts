/** @jest-environment node */
import { NextRequest } from 'next/server';
import { createFakeDb } from '@/test/fake-db';

const mockDb = createFakeDb();
const mockRuntime = { examId: 'exam-1', domains: [{ id: 'd1', slug: 'biology', exam_id: 'exam-1' }, { id: 'd2', slug: 'physics', exam_id: 'exam-1' }] };

jest.mock('@/lib/supabase/server', () => ({ createSupabaseServerClient: async () => mockDb.client }));
jest.mock('@/lib/supabase/admin', () => ({ createServerSupabaseClient: () => mockDb.client }));
jest.mock('@/lib/exams/engine', () => ({
  ...jest.requireActual('@/lib/exams/engine'),
  getExamRuntimeBySlug: async () => mockRuntime,
}));

import { POST } from '../submit/route';

const question = (id: string, answer: string, domain = 'd1') => ({ id, exam_id: 'exam-1', domain_id: domain, question_text: id, correct_answer: answer, created_at: id });
const submit = async (body: object) => {
  const response = await POST(new NextRequest('http://localhost/api', { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ slug: 'jamb' }) });
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  mockDb.reset({
    exam_questions: [question('q1', 'Cell'), question('q2', 'B'), question('q3', 'C'), question('q4', 'D'), question('p1', 'A', 'd2')],
    user_question_sm2: [],
    exam_attempts: [],
  });
  mockDb.signIn({ id: 'u1' });
});

afterEach(() => jest.restoreAllMocks());

it('turns away anyone who is not signed in', async () => {
  mockDb.signIn(null);
  expect((await submit({ responses: {} })).status).toBe(401);
  expect(mockDb.tables.exam_attempts).toEqual([]);
});

it('marks only the chosen section, ignoring case and spaces', async () => {
  const { body } = await submit({ domainSlug: 'biology', responses: { q1: ' cell ', q2: 'b', q3: 'C', q4: 'wrong', p1: 'A' } });
  expect(body).toMatchObject({ score: 75, passed: true, correctCount: 3, total: 4 });
});

it('works out the score itself, whatever the browser claims', async () => {
  const { body } = await submit({ domainSlug: 'biology', responses: { q1: 'no' }, score: 100, passed: true, user_id: 'someone-else' });
  expect(body).toMatchObject({ score: 0, passed: false });
  expect(mockDb.tables.exam_attempts[0]).toMatchObject({ user_id: 'u1', score: 0, passed: false });
});

it('saves how long it took', async () => {
  await submit({ domainSlug: 'biology', startedAt: '2026-01-01T10:00:00Z', submittedAt: '2026-01-01T10:02:30Z' });
  expect(mockDb.tables.exam_attempts[0].duration_seconds).toBe(150);
});

it('still saves the attempt when the browser sends a broken time', async () => {
  const { status } = await submit({ domainSlug: 'biology', startedAt: 'not a date', submittedAt: 'nor this' });
  expect(status).toBe(200);
  expect(mockDb.tables.exam_attempts[0].duration_seconds).toBe(0);
});

it('brings missed questions back sooner than ones you know', async () => {
  const known = { user_id: 'u1', interval_days: 6, ease_factor: 2.5, repetitions: 2 };
  mockDb.tables.user_question_sm2.push({ ...known, id: 1, question_id: 'q1' }, { ...known, id: 2, question_id: 'q2' });
  await submit({ domainSlug: 'biology', responses: { q1: 'cell', q2: 'wrong' } });

  const [right, wrong] = ['q1', 'q2'].map((id) => mockDb.tables.user_question_sm2.find((row) => row.question_id === id)!);
  expect(right.interval_days).toBeGreaterThan(6);
  expect(wrong).toMatchObject({ interval_days: 1, repetitions: 0 });
  expect(mockDb.tables.user_question_sm2).toHaveLength(4);
});

it('says so when the attempt could not be saved', async () => {
  mockDb.fail('insert', 'exam_attempts');
  expect((await submit({ domainSlug: 'biology' })).status).toBe(500);
});
