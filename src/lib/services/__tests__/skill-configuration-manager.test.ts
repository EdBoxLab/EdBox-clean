const mockSaved = new Map<string, any>();
jest.mock('../skill-progression-db', () => ({
  skillProgressionDb: {
    getSkillConfiguration: async (id: string) => mockSaved.get(id) ?? null,
    getSkillConfigurations: async (ids: string[]) => ids.flatMap((id) => mockSaved.get(id) ?? []),
    upsertSkillConfiguration: async (config: any) => { mockSaved.set(config.skillId, config); return config; },
  },
}));

import { SkillConfigurationManager } from '../skill-configuration-manager';

const settings = (skillId: string, changes: any = {}): any => ({
  skillId,
  masteryThreshold: { minSuccessRate: 0.8, challengesRequired: 3, maxChallenges: 10, ...changes.masteryThreshold },
  difficultyProgression: { startingDifficulty: 'Medium', adaptiveScaling: true, ...changes.difficultyProgression },
  challengeTypes: changes.challengeTypes ?? ['quiz'],
});
const node = (id: string, difficulty: string, prerequisites: string[] = [], engine = 'default') => ({ id, title: id, description: '', difficulty, prerequisites, engine });
const graph: any = { nodes: [node('cells', 'Easy'), node('genes', 'Hard', ['cells'], 'mathlab')], edges: [] };
const manager = new SkillConfigurationManager();

beforeEach(() => mockSaved.clear());

it('accepts sensible settings', () => {
  expect(manager.validateConfiguration(settings('genes'), graph)).toEqual({ isValid: true, errors: [], warnings: [] });
});

it.each([
  ['a pass mark over 100%', { masteryThreshold: { minSuccessRate: 1.5 } }],
  ['a pass mark that is not a number', { masteryThreshold: { minSuccessRate: NaN } }],
  ['no challenges', { masteryThreshold: { challengesRequired: 0 } }],
  ['fewer allowed than required', { masteryThreshold: { challengesRequired: 5, maxChallenges: 4 } }],
  ['an unknown difficulty', { difficultyProgression: { startingDifficulty: 'Impossible' } }],
])('refuses %s, and saves nothing', async (_name, changes) => {
  expect(manager.validateConfiguration(settings('cells', changes)).isValid).toBe(false);
  await expect(manager.updateSkillConfiguration(settings('cells', changes))).rejects.toThrow('validation failed');
  expect(mockSaved.size).toBe(0);
});

it('refuses a skill that is not in the course', () => {
  expect(manager.validateConfiguration(settings('history'), graph).errors).toEqual(['Skill history not found in skill graph']);
});

it('warns when a course gets easier as it goes', async () => {
  const backwards: any = { nodes: [node('hard', 'Hard'), node('easy', 'Easy', ['hard'])], edges: [] };
  const { isValid, warnings } = await manager.checkDependencyConsistency(backwards, [settings('hard'), settings('easy')]);
  expect(isValid).toBe(true);
  expect(warnings.join()).toContain('is harder than dependent skill');
});

it('starts each skill with settings that suit it, and keeps them', async () => {
  expect(await manager.getSkillConfigurationWithDefaults('cells', graph)).toMatchObject({ masteryThreshold: { minSuccessRate: 0.7, challengesRequired: 2 } });
  expect(await manager.getSkillConfigurationWithDefaults('genes', graph)).toMatchObject({ masteryThreshold: { minSuccessRate: 0.85 }, challengeTypes: ['calculation', 'proof', 'problem-solving'] });
  mockSaved.set('cells', settings('cells', { masteryThreshold: { minSuccessRate: 0.99 } }));
  expect((await manager.getSkillConfigurationWithDefaults('cells', graph)).masteryThreshold.minSuccessRate).toBe(0.99);
});

it('saves the good ones in a batch and explains the bad ones', async () => {
  const { successful, failed } = await manager.bulkUpdateConfigurations([settings('cells'), settings('genes', { masteryThreshold: { challengesRequired: 0 } })], graph);
  expect(successful.map(({ skillId }) => skillId)).toEqual(['cells']);
  expect(failed).toEqual([expect.objectContaining({ error: 'Challenges required must be at least 1' })]);
});

it('does not overwrite settings on import unless asked', async () => {
  mockSaved.set('cells', settings('cells'));
  const stricter = [settings('cells', { masteryThreshold: { minSuccessRate: 0.9 } })];
  expect(await manager.importConfigurations(stricter, graph)).toMatchObject({ imported: 0, skipped: 1 });
  expect(mockSaved.get('cells').masteryThreshold.minSuccessRate).toBe(0.8);
  expect(await manager.importConfigurations(stricter, graph, true)).toMatchObject({ imported: 1 });
  expect(mockSaved.get('cells').masteryThreshold.minSuccessRate).toBe(0.9);
});

it('asks for a person to check before making a skill harder for people already on it', async () => {
  const [now, harder]: any[] = [settings('cells'), settings('cells', { masteryThreshold: { challengesRequired: 6 } })];
  expect((await manager.migrateUserProgress('cells', now, harder)).success).toBe(false);
  expect((await manager.migrateUserProgress('cells', harder, now)).success).toBe(true);
});
