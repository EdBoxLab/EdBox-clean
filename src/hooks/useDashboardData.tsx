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

const loadStudyKits = async (): Promise<StudyKitSummary[]> => {
  const response = await fetch('/api/study-kit/list');
  if (!response.ok) throw new Error('Could not load study kits');
  const { studyKits = [] } = await response.json();
  return studyKits.map((kit: Record<string, any>) => ({
    id: kit.id,
    title: kit.title || 'Untitled study kit',
    createdAt: kit.created_at,
    contents: kit.contents ?? [],
  }));
};

export const useStudyKits = () => {
  const [kits, setKits] = useState<StudyKitSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let isCurrent = true;
    loadStudyKits()
      .then((found) => {
        if (!isCurrent) return;
        setKits(found);
        setStatus('ready');
      })
      .catch(() => isCurrent && setStatus('error'));
    return () => { isCurrent = false; };
  }, []);

  const deleteKit = async (id: string) => {
    const response = await fetch(`/api/study-kit/${id}`, { method: 'DELETE' }).catch(() => null);
    if (!response?.ok) return false;
    setKits((list) => list.filter((kit) => kit.id !== id));
    return true;
  };

  return { kits, status, deleteKit };
};

export const useDashboardData = () => {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const { kits: studyKits, status: kitsStatus, deleteKit: deleteStudyKit } = useStudyKits();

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

    return () => { isCurrent = false; };
  }, [router]);

  return { profile, setProfile, loading, studyKits, kitsStatus, deleteStudyKit };
};
