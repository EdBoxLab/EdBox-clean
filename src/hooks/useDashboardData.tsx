import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';

export interface StudyKitSummary {
  id: string;
  title: string;
  createdAt: string;
  contents: string[];
}

export interface DashboardItem {
  id: string;
  title: string;
  type: string;
  href?: string;
  icon?: React.ReactNode;
  progress?: number;
}

interface Profile {
  id: string;
  full_name?: string | null;
  username?: string | null;
  onboarding_completed?: boolean | null;
}

const LABELS: Record<string, [string, string]> = {
  flashcards: ['flashcard', 'flashcards'],
  quizzes: ['question', 'questions'],
};

const describeContents = (content: Record<string, unknown> | null): string[] => {
  if (!content) return [];
  if (Array.isArray(content.chapters)) return [`${content.chapters.length} chapters`];

  const counts = Object.entries(LABELS).flatMap(([key, [one, many]]) => {
    const items = content[key];
    return Array.isArray(items) && items.length ? [`${items.length} ${items.length === 1 ? one : many}`] : [];
  });
  return [...counts, ...(content.notes ? ['notes'] : []), ...(content.mindmaps ? ['mind map'] : [])];
};

const loadStudyKits = async (): Promise<StudyKitSummary[]> => {
  const response = await fetch('/api/study-kit/list');
  if (!response.ok) throw new Error('Could not load study kits');
  const { studyKits = [] } = await response.json();
  return studyKits.map((kit: Record<string, any>) => ({
    id: kit.id,
    title: kit.title || 'Untitled study kit',
    createdAt: kit.created_at,
    contents: describeContents(kit.generated_content),
  }));
};

export const useDashboardData = () => {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [studyKits, setStudyKits] = useState<StudyKitSummary[]>([]);
  const [kitsStatus, setKitsStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let isCurrent = true;

    const loadProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.replace('/login');

      const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      const saved = data || error
        ? data
        : (await supabase.from('profiles').insert({ id: user.id, email: user.email }).select().single()).data;
      if (!isCurrent) return;
      setProfile(saved);
      setLoading(false);
    };

    loadProfile().catch(() => isCurrent && setLoading(false));
    loadStudyKits()
      .then((kits) => {
        if (!isCurrent) return;
        setStudyKits(kits);
        setKitsStatus('ready');
      })
      .catch(() => isCurrent && setKitsStatus('error'));

    return () => { isCurrent = false; };
  }, [router]);

  const deleteStudyKit = async (id: string) => {
    const response = await fetch(`/api/study-kit/${id}`, { method: 'DELETE' });
    if (!response.ok) return false;
    setStudyKits((kits) => kits.filter((kit) => kit.id !== id));
    return true;
  };

  return { profile, setProfile, loading, studyKits, kitsStatus, deleteStudyKit };
};
