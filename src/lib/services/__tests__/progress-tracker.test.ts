jest.mock('../skill-progression-db', () => ({ skillProgressionDb: { recordChallengeAttempt: jest.fn(), getChallengeAttempts: jest.fn(), getUserProgressAll: jest.fn() } }));
jest.mock('../skill-progression-manager', () => ({ skillProgressionManager: { calculateMasteryProgress: jest.fn(), getSkillState: jest.fn() } }));
jest.mock('../cache-service', () => ({ skillProgressionCache: { getProgress: jest.fn(), invalidateProgress: jest.fn() } }));

import { skillProgressionCache } from '../cache-service';
import { ProgressTracker } from '../progress-tracker';
import { skillProgressionDb } from '../skill-progression-db';
import { skillProgressionManager } from '../skill-progression-manager';

const mockDb = skillProgressionDb as unknown as Record<string, jest.Mock>;
const mockManager = skillProgressionManager as unknown as Record<string, jest.Mock>;
const mockCache = skillProgressionCache as unknown as Record<string, jest.Mock>;

const saved = (changes = {}) => ({ masteryAchieved: false, successRate: 0.5, challengesCompleted: 1, challengesRequired: 3, ...changes });
const summary = (changes = {}) => ({ progressPercentage: 33, challengesCompleted: 1, challengesRequired: 3, successRate: 0.5, masteryAchieved: false, xpEarned: 10, totalAttempts: 2, ...changes });
const results = (pattern: string) => [...pattern].map((mark) => ({ success: mark === '1' }));
let tracker: ProgressTracker;
const attempt = (success: boolean, options = {}) => tracker.recordChallengeAttempt('u1', 'cells', 'c1', success, options);

beforeEach(() => {
  jest.resetAllMocks();
  mockDb.recordChallengeAttempt.mockResolvedValue(saved());
  mockDb.getChallengeAttempts.mockResolvedValue([]);
  mockManager.calculateMasteryProgress.mockResolvedValue(summary());
  tracker = new ProgressTracker();
});

describe('points', () => {
  it.each([['Easy', 10], ['Medium', 15], ['Hard', 20]])('%s earns %i', async (difficultyLevel, points) => {
    expect((await attempt(true, { difficultyLevel })).xpAwarded).toBe(points);
  });

  it('gives nothing for a wrong answer', async () => {
    expect((await attempt(false, { difficultyLevel: 'Hard' })).xpAwarded).toBe(0);
  });

  it('takes off for hints, but never more than half', async () => {
    expect((await attempt(true, { difficultyLevel: 'Hard', hintsUsed: 2 })).xpAwarded).toBe(16);
    expect((await attempt(true, { difficultyLevel: 'Hard', hintsUsed: 50 })).xpAwarded).toBe(10);
  });

  it('rewards quick work only when no hints were used', async () => {
    expect((await attempt(true, { difficultyLevel: 'Easy', timeSpent: 60 })).xpAwarded).toBe(20);
    expect((await attempt(true, { difficultyLevel: 'Easy', timeSpent: 60, hintsUsed: 1 })).xpAwarded).toBe(9);
  });

  it('adds a streak bonus that stops at the last mistake', async () => {
    mockDb.getChallengeAttempts.mockResolvedValue(results('1101111'));
    expect((await attempt(true, { difficultyLevel: 'Easy' })).xpAwarded).toBe(20);
  });

  it('adds a bonus for mastering the skill', async () => {
    mockDb.recordChallengeAttempt.mockResolvedValue(saved({ masteryAchieved: true }));
    expect((await attempt(true, { difficultyLevel: 'Easy' })).xpAwarded).toBe(60);
  });

  it('adds up points across every skill', async () => {
    mockDb.getUserProgressAll.mockResolvedValue([{ xpEarned: 30 }, { xpEarned: 12 }]);
    expect(await tracker.getTotalUserXP('u1')).toBe(42);
  });
});

it('tells listeners about progress and mastery until they stop listening', async () => {
  const heard: string[] = [];
  const stop = tracker.onProgressUpdate(({ type }) => heard.push(type));
  mockDb.recordChallengeAttempt.mockResolvedValue(saved({ masteryAchieved: true }));
  await attempt(true);
  stop();
  await attempt(true);
  expect(heard).toEqual(['challenge_completed', 'mastery_achieved']);
});

it('forgets the old numbers after a new attempt', async () => {
  await attempt(true);
  expect(mockCache.invalidateProgress).toHaveBeenCalledWith('u1', 'cells');
});

it('reports a clear error when an attempt cannot be saved', async () => {
  mockDb.recordChallengeAttempt.mockRejectedValue(new Error('offline'));
  await expect(attempt(true)).rejects.toThrow('Failed to record challenge attempt');
});

describe('what the learner sees', () => {
  it.each([['11111111110000000000', 'improving'], ['00000000001111111111', 'declining'], ['1010101010', 'stable'], ['11', 'stable']])('reads %s as %s', async (pattern, trend) => {
    mockDb.getChallengeAttempts.mockResolvedValue(results(pattern));
    expect((await tracker.getProgressDisplayData('u1', 'cells', 'Cells')).recentPerformance.trend).toBe(trend);
  });

  it('estimates the time left from how often they get it right', async () => {
    expect((await tracker.getProgressDisplayData('u1', 'cells', 'Cells')).estimatedTimeToMastery).toBe(40);
    mockManager.calculateMasteryProgress.mockResolvedValue(summary({ masteryAchieved: true }));
    expect(await tracker.getProgressDisplayData('u1', 'cells', 'Cells')).toMatchObject({ estimatedTimeToMastery: 0, state: 'mastered' });
  });

  it('uses fresh saved numbers, ignores stale ones, and never passes 100%', async () => {
    const progress = { skillId: 'cells', challengesCompleted: 5, challengesRequired: 3, updatedAt: new Date() };
    mockCache.getProgress.mockReturnValue(progress);
    expect((await tracker.getProgressDisplayData('u1', 'cells', 'Cells')).progressPercentage).toBe(100);
    mockCache.getProgress.mockReturnValue({ ...progress, updatedAt: new Date(Date.now() - 300000) });
    expect((await tracker.getProgressDisplayData('u1', 'cells', 'Cells')).progressPercentage).toBe(33);
  });
});
