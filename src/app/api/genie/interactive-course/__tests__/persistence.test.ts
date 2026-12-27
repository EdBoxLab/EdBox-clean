/** @jest-environment node */
import { createFakeDb } from '@/test/fake-db';

const mockDb = createFakeDb();
jest.mock('@/lib/supabase/admin', () => ({ createServerSupabaseClient: () => mockDb.client }));
jest.mock('@/lib/supabase/client', () => ({ createSupabaseBrowserClient: () => mockDb.client }));

import { InteractiveCourseSessionManager } from '@/lib/services/interactive-course-session-manager';

const row = (changes: object) => ({
  id: 's1', user_id: 'u1', course_id: 'c1', is_active: true, current_topic: 'n1', learning_context: { pace: 'slow' }, progress_state: { step: 2 },
  session_start_time: '2026-01-01T00:00:00Z', last_interaction: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...changes,
});
let sessions: InteractiveCourseSessionManager;

beforeEach(() => {
  mockDb.reset({
    interactive_course_sessions: [row({}), row({ id: 's2', user_id: 'u2' }), row({ id: 's3', course_id: 'c2', is_active: false })],
    learning_loop_iterations: [],
    understanding_assessments: [],
    genie_atomic_nodes: [],
    genie_knowledge_nodes: [{ id: 'n1', course_id: 'c1', title: 'Cells', order_index: 1 }, { id: 'n2', course_id: 'c1', title: 'Tissues', order_index: 2 }],
    genie_user_mastery: [{ id: 1, user_id: 'u1', node_id: 'n1', status: 'mastered', mastery_score: 90 }, { id: 2, user_id: 'u2', node_id: 'n2', status: 'mastered', mastery_score: 99 }],
  });
  sessions = new InteractiveCourseSessionManager(true);
});

it('picks up your own course where you left it', async () => {
  expect(await sessions.resumeSession('u1', 'c1')).toMatchObject({ id: 's1', userId: 'u1', currentTopic: 'n1', progressState: { step: 2 } });
  expect(mockDb.tables.interactive_course_sessions[0].last_interaction).not.toBe('2026-01-01T00:00:00Z');
});

it('has nothing to resume once a course has ended', async () => {
  expect(await sessions.resumeSession('u1', 'c2')).toBeNull();
});

it('does not start a second session for a course you are in', async () => {
  mockDb.procedures.create_or_resume_session = jest.fn();
  expect((await sessions.createSession('c1', 'u1')).id).toBe('s1');
  expect(mockDb.procedures.create_or_resume_session).not.toHaveBeenCalled();
});

it('saves progress so that it survives a reload', async () => {
  const session = (await sessions.resumeSession('u1', 'c1'))!;
  await sessions.persistSession({ ...session, currentTopic: 'n2', progressState: { step: 5 } as never });
  expect(await sessions.resumeSession('u1', 'c1')).toMatchObject({ currentTopic: 'n2', progressState: { step: 5 } });
  expect(mockDb.tables.interactive_course_sessions[1].current_topic).toBe('n1');
});

it('says so when progress could not be saved', async () => {
  const session = (await sessions.resumeSession('u1', 'c1'))!;
  mockDb.fail('update', 'interactive_course_sessions');
  await expect(sessions.persistSession(session)).rejects.toThrow('Failed to persist session');
});

it('returns the conversation oldest first', async () => {
  mockDb.procedures.get_session_conversation = () => ['second', 'first'].map((content, i) => ({ message_id: i, role: 'genie', content, timestamp: '2026-01-01T00:00:00Z' }));
  expect((await sessions.getSessionHistory('s1')).map(({ content }) => content)).toEqual(['first', 'second']);
});

it('builds goals from your own mastery, not a classmate’s', async () => {
  const goals = await sessions.syncGoals('s1', 'c1', 'u1');
  expect(goals.map(({ text, status }) => [text, status])).toEqual([['Cells', 'mastered'], ['Tissues', 'not_started']]);
  expect(mockDb.tables.interactive_course_sessions[0].learning_context).toMatchObject({ pace: 'slow', goals });
});
