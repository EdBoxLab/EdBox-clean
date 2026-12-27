'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { KitShelf } from '@/components/dashboard/KitShelf';
import { useStudyKits } from '@/hooks/useDashboardData';
import { supabase } from '@/lib/supabase/client';
import { KitView, type StudyKit } from './_components/KitView';
import { Maker } from './_components/Maker';

const Library = ({ topic }: { topic: string }) => {
  const { kits, status, deleteKit } = useStudyKits();
  return (
    <>
      <Maker initialTopic={topic} />
      {(status === 'error' || kits.length > 0) && (
        <section className="mt-[clamp(72px,11vw,150px)]">
          <h2 className="mb-8 text-[clamp(2.1rem,4.6vw,3.8rem)] leading-none">Your kits</h2>
          <KitShelf kits={kits} status={status} limit={15} onDelete={deleteKit} />
        </section>
      )}
    </>
  );
};

const OpenKit = ({ id }: { id: string }) => {
  const [kit, setKit] = useState<StudyKit | null>(null);
  const [error, setError] = useState('');
  const [user, setUser] = useState<{ id: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/study-kit/${id}`);
      const { studyKit, error: reason } = await response.json();
      if (studyKit) setKit(studyKit);
      else setError(reason);
    } catch {
      setError('You seem to be offline. Try again when you’re back.');
    }
  }, [id]);

  useEffect(() => {
    load();
    supabase.auth.getUser().then(({ data }: { data: { user: { id: string } | null } }) => setUser(data.user));
  }, [load]);

  if (kit) return <KitView kit={kit} user={user} onChange={load} />;
  return (
    <div className="grid min-h-[50vh] place-items-center text-center">
      {error ? <div><h1 className="text-4xl">{error}</h1><Link href="/tools/study-kit" className="btn btn-fill mt-6">See all kits</Link></div> : <p role="status" className="pen">Opening your kit</p>}
    </div>
  );
};

const StudyKits = () => {
  const params = useSearchParams();
  const id = params.get('id');
  return (
    <div className="mx-auto max-w-[80rem] px-[clamp(20px,5vw,80px)] pb-24 pt-[clamp(16px,2.4vw,36px)]">
      {id ? <OpenKit key={id} id={id} /> : <Library topic={params.get('prompt') ?? ''} />}
    </div>
  );
};

export default function StudyKitPage() {
  return <Suspense><StudyKits /></Suspense>;
}
