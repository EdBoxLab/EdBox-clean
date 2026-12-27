import type { SupabaseClient } from '@supabase/supabase-js';

const MASTERY_THRESHOLD = 0.8;

export async function getCompetency(supabase: SupabaseClient, userId: string, skillGraphId: string) {
  const [{ data: graph }, { data: progress }] = await Promise.all([
    supabase.from('skill_graphs').select('*').eq('id', skillGraphId).eq('user_id', userId).maybeSingle(),
    supabase.from('user_progress').select('*').eq('skill_graph_id', skillGraphId).eq('user_id', userId),
  ]);

  if (!graph) return null;

  const competencies = (progress ?? []).map((record) => ({
    skillId: record.skill_id,
    masteryLevel: record.mastery_level,
    challengesCompleted: record.challenges_completed?.length || 0,
    lastPracticed: record.last_practiced,
    isMastered: record.mastery_level >= MASTERY_THRESHOLD,
  }));

  const totalSkills = graph.nodes?.length ?? 0;
  const masteredSkills = competencies.filter(({ isMastered }) => isMastered).length;
  const overallMastery = competencies.length
    ? competencies.reduce((sum, { masteryLevel }) => sum + masteryLevel, 0) / competencies.length
    : 0;

  return {
    graph,
    competencies,
    summary: {
      totalSkills,
      masteredSkills,
      inProgress: competencies.filter(({ masteryLevel, isMastered }) => masteryLevel > 0 && !isMastered).length,
      notStarted: totalSkills - competencies.length,
      overallMastery,
      eligibleForCertificate: totalSkills > 0 && masteredSkills >= totalSkills * MASTERY_THRESHOLD,
    },
  };
}
