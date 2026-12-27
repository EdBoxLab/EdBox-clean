import { act, fireEvent, render, screen } from '@testing-library/react';

const mockProgress = jest.fn();
jest.mock('@/lib/hooks/useProgressTracker', () => ({
  useMultipleSkillsProgress: () => mockProgress(),
  useProgressTracker: () => ({ recordChallengeAttempt: jest.fn() }),
}));
jest.mock('@/lib/hooks/usePerformanceMonitoring', () => ({ usePerformanceMonitoring: () => ({ timeAsync: jest.fn() }) }));
jest.mock('../utils/sourceMapUtils', () => ({ performSourceMapHealthCheck: jest.fn(), enhanceConsoleLogging: jest.fn(), logComponentError: jest.fn() }));

import SkillGraphRenderer from '../SkillGraphRenderer';

const skill = (id: string, title: string, prerequisites: string[] = []) => ({ id, title, description: `About ${title}`, category: 'Science', prerequisites, engine: 'default', level: 'Beginner', estimatedMinutes: 30, xpReward: 100, masteryThreshold: { minSuccessRate: 0.8, challengesRequired: 3 } });
const graph: any = { id: 'g1', goal: 'Learn biology', nodes: [skill('cells', 'Cells'), skill('tissues', 'Tissues', ['cells'])], edges: [] };
const at = (skillId: string, state: string, changes = {}) => ({ skillId, title: skillId, progressData: { state, xpEarned: 0, masteryAchieved: state === 'mastered', challengesCompleted: 0, challengesRequired: 3, progressPercentage: 0, successRate: 0, totalAttempts: 0, recentPerformance: { trend: 'stable', streakLength: 0 }, ...changes } });
const show = (progressData: object[], changes = {}) => {
  mockProgress.mockReturnValue({ progressData, loading: false, error: null, refreshProgress: jest.fn(), ...changes });
  return <SkillGraphRenderer graph={graph} />;
};

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));
afterEach(() => jest.restoreAllMocks());

it('shows the goal and every skill in it', () => {
  render(show([at('cells', 'unlocked'), at('tissues', 'locked')]));
  expect(screen.getAllByText(/Learn biology/).length).toBeGreaterThan(0);
  expect(screen.getByText('Cells')).toBeInTheDocument();
  expect(screen.getByText('Tissues')).toBeInTheDocument();
});

it('explains what is missing when you open a locked skill', () => {
  render(show([at('cells', 'unlocked'), at('tissues', 'locked')]));
  const before = screen.getAllByText('Cells').length;
  fireEvent.click(screen.getByText('Tissues'));
  expect(screen.getAllByText('Cells').length).toBeGreaterThan(before);
});

it('tells you when you earn points and master something', () => {
  jest.useFakeTimers();
  const { rerender } = render(show([at('cells', 'unlocked'), at('tissues', 'locked')]));
  act(() => { rerender(show([at('cells', 'mastered', { xpEarned: 50 }), at('tissues', 'unlocked')])); });
  expect(screen.getByText(/cells mastered/i)).toBeInTheDocument();
  expect(screen.getByText(/tissues unlocked/i)).toBeInTheDocument();
  expect(screen.getByText(/\+50 XP/)).toBeInTheDocument();
  jest.useRealTimers();
});

it('offers a way out when progress will not load', () => {
  render(show([], { error: 'Could not load your progress' }));
  expect(screen.getByText('Could not load your progress')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
});
