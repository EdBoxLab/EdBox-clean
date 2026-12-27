/** @jest-environment node */
import { NextRequest } from 'next/server';
import { createFakeDb } from '@/test/fake-db';

const mockDb = createFakeDb();
const mockDecide = jest.fn();

jest.mock('@/lib/supabase/server', () => ({ createSupabaseServerClient: async () => mockDb.client }));
jest.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: (table: string) => mockDb.client.from(table) }) }));
jest.mock('@/lib/genie/brain/reasoning', () => ({ CognitiveReasoning: { determineNextAction: (...args: unknown[]) => mockDecide(...args) } }));

import { SessionManager } from '@/lib/genie/brain/session';
import { MasteryTracker } from '@/lib/genie/brain/mastery';
import { POST } from '../route';

const decision = (changes: object) => ({ action: 'explain', evaluation_score: 40, sub_state: 'DISCOVERY', remediation_flag: false, feedback: 'Nearly there.', content: null, ...changes });
const say = async (body: object) => {
  const response = await POST(new NextRequest('http://localhost/api', { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  ['log', 'error', 'warn'].forEach((level) => jest.spyOn(console, level as 'log').mockImplementation(() => undefined));
  mockDecide.mockReset().mockResolvedValue(decision({}));
  jest.spyOn(SessionManager, 'saveMessage').mockResolvedValue(undefined as never);
  jest.spyOn(SessionManager, 'updateCurrentNode').mockResolvedValue(undefined as never);
  jest.spyOn(MasteryTracker, 'updateMastery').mockResolvedValue(true);
  jest.spyOn(MasteryTracker, 'getEligibleNodes').mockResolvedValue(['n2']);
  mockDb.reset({
    interactive_course_sessions: [
      { id: 's1', user_id: 'u1', course_id: 'c1', current_topic: 'n1', progress_state: { node_metadata: { n1: { explanation_count: 2, interaction_count: 0 } } } },
      { id: 's2', user_id: 'u2', course_id: 'c1', current_topic: 'n1', progress_state: {} },
    ],
    genie_knowledge_nodes: [{ id: 'n1', course_id: 'c1', title: 'Cells' }],
    genie_user_mastery: [],
  });
  mockDb.signIn({ id: 'u1' });
});

afterEach(() => jest.restoreAllMocks());

it('needs a message, a session and a signed-in learner', async () => {
  expect((await say({ sessionId: 's1' })).status).toBe(400);
  expect((await say({ userMessage: 'hi' })).status).toBe(400);
  mockDb.signIn(null);
  expect((await say({ userMessage: 'hi', sessionId: 's1' })).status).toBe(401);
  expect(mockDecide).not.toHaveBeenCalled();
});

it('will not open someone else’s course', async () => {
  expect((await say({ userMessage: 'hi', sessionId: 's2' })).status).toBe(404);
  expect(mockDecide).not.toHaveBeenCalled();
});

it('answers and remembers how many times it has explained', async () => {
  const { body } = await say({ userMessage: 'What is a cell?', sessionId: 's1' });
  expect(body).toMatchObject({ success: true, response: 'Nearly there.', next_action: 'explain', current_node_id: 'n1' });
  expect(mockDb.tables.interactive_course_sessions[0].progress_state.node_metadata.n1.explanation_count).toBe(3);
  expect(SessionManager.saveMessage).toHaveBeenCalledTimes(2);
});

it('moves on when you are ready, and back when you are stuck', async () => {
  mockDecide.mockResolvedValue(decision({ action: 'advance', evaluation_score: 90 }));
  expect((await say({ userMessage: 'Got it', sessionId: 's1' })).body.current_node_id).toBe('n2');
  mockDecide.mockResolvedValue(decision({ action: 'remediate', remediation_node_id: 'n0' }));
  expect((await say({ userMessage: 'Lost', sessionId: 's1' })).body.current_node_id).toBe('n0');
});
