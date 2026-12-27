/** @jest-environment node */
import { NextRequest } from 'next/server';
import { createFakeDb } from '@/test/fake-db';

const mockDb = createFakeDb();

jest.mock('@/lib/supabase/server', () => ({ createSupabaseServerClient: async () => mockDb.client }));
jest.mock('@/lib/supabase/admin', () => ({ createServerSupabaseClient: () => mockDb.client }));

import { GET as list, POST as create } from '../route';
import { POST as join } from '../join/route';
import { DELETE as leave, GET as members } from '../[circleId]/members/route';

const request = (body: object = {}) => new NextRequest('http://localhost/api', { method: 'POST', body: JSON.stringify(body) });
const circle = (circleId: string) => ({ params: Promise.resolve({ circleId }) });

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  mockDb.reset({
    study_circles: [
      { id: 1, name: 'Biology crew', creator_id: 'u1', invite_code: 'BIO', created_at: '2026-01-01' },
      { id: 2, name: 'Private group', creator_id: 'u2', invite_code: 'SHH', created_at: '2026-01-02' },
    ],
    circle_members: [
      { id: 1, circle_id: 1, user_id: 'u1', is_admin: true, joined_at: '2026-01-01' },
      { id: 2, circle_id: 1, user_id: 'u2', is_admin: false, joined_at: '2026-01-02' },
      { id: 3, circle_id: 2, user_id: 'u2', is_admin: true, joined_at: '2026-01-02' },
    ],
    profiles: [{ id: 'u1', full_name: 'Ada', email: 'ada@example.com' }],
  });
  mockDb.procedures.generate_invite_code = () => 'NEW123';
  mockDb.procedures.join_circle_by_invite = ({ invite }: { invite: string }) => {
    const found = mockDb.tables.study_circles.find(({ invite_code }) => invite_code === invite);
    if (!found) throw new Error('Invalid invite code');
    return { circle_id: found.id };
  };
  mockDb.signIn({ id: 'u1' });
});

afterEach(() => jest.restoreAllMocks());

it('needs sign-in for everything', async () => {
  mockDb.signIn(null);
  const responses = await Promise.all([list(), create(request({ name: 'x' })), join(request({ invite_code: 'BIO' })), members(request(), circle('1')), leave(request(), circle('1'))]);
  expect(responses.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401]);
});

it('lists only your own circles, with how many are in each', async () => {
  const circles = await (await list()).json();
  expect(circles).toEqual([expect.objectContaining({ name: 'Biology crew', member_count: 2, is_admin: true })]);
});

it('makes you the admin of a circle you create', async () => {
  const response = await create(request({ name: '  Chemistry  ', creator_id: 'u2' }));
  const made = await response.json();
  expect(response.status).toBe(201);
  expect(made).toMatchObject({ name: 'Chemistry', creator_id: 'u1', invite_code: 'NEW123' });
  expect(mockDb.tables.circle_members.at(-1)).toMatchObject({ circle_id: made.id, user_id: 'u1', is_admin: true });
});

it('will not create a circle without a name', async () => {
  expect((await create(request({ name: '   ' }))).status).toBe(400);
});

it('leaves no empty circle behind when you cannot be added to it', async () => {
  mockDb.fail('insert', 'circle_members');
  expect((await create(request({ name: 'Chemistry' }))).status).toBe(500);
  expect(mockDb.tables.study_circles.map(({ name }) => name)).not.toContain('Chemistry');
});

it('lets you in with the right code and not the wrong one', async () => {
  const right = await join(request({ invite_code: 'SHH' }));
  expect(right.status).toBe(201);
  expect(await right.json()).toMatchObject({ circle_id: 2 });
  expect((await join(request({ invite_code: 'nope' }))).status).toBe(400);
});

it('shows members to members only, without their emails', async () => {
  const shown = await (await members(request(), circle('1'))).json();
  expect(shown.map(({ full_name }: { full_name: string }) => full_name)).toEqual(['Ada', 'Anonymous']);
  expect(JSON.stringify(shown)).not.toContain('ada@example.com');
  expect((await members(request(), circle('2'))).status).toBe(403);
  expect((await members(request(), circle('abc'))).status).toBe(400);
});

it('lets you leave without touching anyone else', async () => {
  expect((await leave(request(), circle('1'))).status).toBe(200);
  expect(mockDb.tables.circle_members.map(({ circle_id, user_id }) => [circle_id, user_id])).toEqual([[1, 'u2'], [2, 'u2']]);
});
