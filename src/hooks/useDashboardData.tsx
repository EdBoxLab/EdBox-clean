import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';

interface Profile {
  id: string;
  full_name?: string | null;
  username?: string | null;
  onboarding_completed?: boolean | null;
}

export const useDashboardData = () => {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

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

  return { profile, setProfile, loading };
};
