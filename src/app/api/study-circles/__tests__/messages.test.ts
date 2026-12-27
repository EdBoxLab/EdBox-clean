/** @jest-environment node */
import { NextRequest } from 'next/server';
import { createFakeDb } from '@/test/fake-db';

const mockDb = createFakeDb();
const mockEmail = jest.fn();

jest.mock('@/lib/supabase/server', () => ({ createSupabaseServerClient: async () => mockDb.client }));
jest.mock('@/lib/supabase/admin', () => ({ createServerSupabaseClient: () => mockDb.client }));
jest.mock('@/lib/email/resend', () => ({ sendStudyCircleNotification: (...args: unknown[]) => mockEmail(...args) }));

import { DELETE, GET, POST } from '../[circleId]/messages/route';

const inCircle = (circleId: string) => ({ params: Promise.resolve({ circleId }) });
const read = (circleId = '1') => GET(new NextRequest('http://localhost/api'), inCircle(circleId));
const send = (body: object, circleId = '1') => POST(new NextRequest('http://localhost/api', { method: 'POST', body: JSON.stringify(body) }), inCircle(circleId));
const remove = (id?: string) => DELETE(new NextRequest(`http://localhost/api${id ? `?messageId=${id}` : ''}`), inCircle('1'));
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  mockEmail.mockReset();
  mockDb.reset({
    study_circles: [{ id: 1, name: 'Biology crew' }, { id: 2, name: 'Private group' }],
    circle_members: [
      { id: 1, circle_id: 1, user_id: 'u1' },
      { id: 2, circle_id: 1, user_id: 'u2', profiles: { email: 'ada@example.com', full_name: 'Ada' } },
    ],
    profiles: [{ id: 'u1', full_name: 'Tobi' }],
    messages: [
      { id: 'm1', circle_id: 1, user_id: 'u1', content: 'Mine' },
      { id: 'm2', circle_id: 1, user_id: 'u2', content: 'Not mine' },
    ],
    shared_content: [{ id: 's1', content_type: 'study_kit', content_id: 'k1' }, { id: 's2', content_type: 'study_kit', content_id: 'deleted' }],
    study_kit_content: [{ id: 'k1', title: 'Tides' }],
  });
  mockDb.procedures.get_messages_for_circle = ({ p_circle_id }: { p_circle_id: number }) => mockDb.tables.messages.filter(({ circle_id }) => circle_id === p_circle_id);
  mockDb.signIn({ id: 'u1', email: 'tobi@example.com' });
});

afterEach(() => jest.restoreAllMocks());

it('keeps outsiders from reading or posting', async () => {
  expect([(await read('2')).status, (await send({ content: 'hi' }, '2')).status]).toEqual([403, 403]);
  mockDb.signIn(null);
  expect([(await read()).status, (await send({ content: 'hi' })).status, (await remove('m1')).status]).toEqual([401, 401, 401]);
  expect(mockDb.tables.messages).toHaveLength(2);
});

it('shows shared kits by name and skips ones that are gone', async () => {
  mockDb.tables.messages[0].shared_content_ids = ['s1', 's2'];
  const [first] = await (await read()).json();
  expect(first.shared_content).toEqual([expect.objectContaining({ title: 'Tides', type: 'study-kit' })]);
});

it('signs messages with your real name, not one the browser sends', async () => {
  const response = await send({ content: 'Hello', username: 'Ada', user_id: 'u2' });
  expect(response.status).toBe(201);
  expect(mockDb.tables.messages.at(-1)).toMatchObject({ content: 'Hello', user_id: 'u1', username: 'Tobi', circle_id: 1 });
});

it('never shows an email address as a name', async () => {
  mockDb.tables.profiles = [];
  await send({ content: 'Hello', username: 'tobi@example.com' });
  expect(mockDb.tables.messages.at(-1)!.username).toBe('Anonymous');
});

it('emails the others on every fifth message', async () => {
  await send({ content: 'three' });
  await send({ content: 'four' });
  await settle();
  expect(mockEmail).not.toHaveBeenCalled();
  await send({ content: 'five' });
  await settle();
  expect(mockEmail.mock.calls).toEqual([['ada@example.com', 'Ada', 'Biology crew', 5]]);
});

it('deletes your own message and refuses to touch others', async () => {
  expect((await remove('m1')).status).toBe(200);
  expect((await remove('m2')).status).toBe(404);
  expect((await remove()).status).toBe(400);
  expect(mockDb.tables.messages.map(({ id }) => id)).toEqual(['m2']);
});
