/** @jest-environment node */
import { NextRequest } from 'next/server';
import { createFakeDb } from '@/test/fake-db';

const mockDb = createFakeDb();
const mockGenerate = jest.fn();

jest.mock('@/lib/supabase/server', () => ({ createSupabaseServerClient: async () => mockDb.client }));
jest.mock('@/lib/ai-providers', () => ({ generateWithRetry: (...args: unknown[]) => mockGenerate(...args) }));

import { POST } from '../generate/route';

const fact = (title: string) => ({ type: 'fact', topic: 'Space', title, image_keywords: 'space, stars', explanation: 'Because.' });
const quiz = (changes: object) => ({ type: 'quiz', topic: 'Space', title: 'Quick one', image_keywords: 'moon', question: 'Which is biggest?', options: ['Mars', 'Jupiter'], correctIndex: 1, explanation: 'Jupiter.', ...changes });
const answer = (items: object[]) => mockGenerate.mockResolvedValue({ success: true, provider: 'test', text: JSON.stringify({ items }) });

const generate = async (body: object = {}) => {
  const response = await POST(new NextRequest('http://localhost/api', { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  ['log', 'error', 'warn'].forEach((level) => jest.spyOn(console, level as 'log').mockImplementation(() => undefined));
  mockGenerate.mockReset();
  mockDb.reset({
    skill_graphs: [{ id: 1, user_id: 'u1', goal: 'Learn Yoruba' }, { id: 2, user_id: 'u2', goal: 'Secret plan' }],
    study_kit_content: [{ id: 1, user_id: 'u1', title: 'Photosynthesis', generated_content: {} }],
    profiles: [{ id: 'u1', interests: ['football'], country: 'Nigeria' }],
    user_preferences: [],
    feed_items_history: [],
  });
  mockDb.signIn({ id: 'u1' });
});

afterEach(() => jest.restoreAllMocks());

it('does not spend AI on people who are not signed in', async () => {
  mockDb.signIn(null);
  answer([fact('Hello')]);
  expect((await generate()).status).toBe(401);
  expect(mockGenerate).not.toHaveBeenCalled();
});

it('is built around the learner, and nobody else', async () => {
  answer([fact('Hello')]);
  await generate();
  const { prompt } = mockGenerate.mock.calls[0][0];
  ['Learn Yoruba', 'Photosynthesis', 'football', 'Nigeria'].forEach((mine) => expect(prompt).toContain(mine));
  expect(prompt).not.toContain('Secret plan');
});

it('leaves out things they have already seen', async () => {
  answer([fact('Old news'), fact('Fresh')]);
  const { body } = await generate({ seenTitles: ['OLD NEWS'] });
  expect(body.map(({ title }: { title: string }) => title)).toEqual(['Fresh']);
  expect(mockDb.tables.feed_items_history).toHaveLength(1);
});

it('drops quizzes that have no real answer', async () => {
  answer([quiz({ title: 'Good' }), quiz({ title: 'Out of range', correctIndex: 4 }), quiz({ title: 'No options', options: [] }), quiz({ title: 'No answer', correctIndex: undefined })]);
  const { body } = await generate();
  expect(body.map(({ title }: { title: string }) => title)).toEqual(['Good']);
  expect(body[0].answer).toBe('Jupiter');
});

it('copes with an answer wrapped in a code fence', async () => {
  mockGenerate.mockResolvedValue({ success: true, provider: 'test', text: `\`\`\`json\n${JSON.stringify({ items: [fact('Fenced')] })}\n\`\`\`` });
  expect((await generate()).body[0].title).toBe('Fenced');
});

it('still shows the feed when history cannot be saved', async () => {
  answer([fact('Hello')]);
  mockDb.fail('insert', 'feed_items_history');
  expect((await generate()).status).toBe(200);
});

it('reports a failure when the AI is down', async () => {
  mockGenerate.mockRejectedValue(new Error('No keys left'));
  expect((await generate()).status).toBe(500);
});
