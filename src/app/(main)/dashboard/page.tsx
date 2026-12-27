'use client';

import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import OnboardingForm from '@/components/OnboardingForm';
import { Island, MAX_TREES } from '@/components/dashboard/Island';
import { StudyKitList } from '@/components/dashboard/StudyKitList';
import { TreePanel } from '@/components/dashboard/TreePanel';
import { WeekStreak } from '@/components/dashboard/WeekStreak';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useLessons } from '@/hooks/useLessons';
import { takeFirstQuestion } from '@/lib/first-question';
import styles from './home.module.css';

const greet = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
};

const Dashboard = () => {
  const router = useRouter();
  const { profile, setProfile, loading, studyKits, kitsStatus, deleteStudyKit } = useDashboardData();
  const { trees, unfinished, status, markReviewed } = useLessons();
  const [question, setQuestion] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [watered, setWatered] = useState<string | null>(null);
  const [isGrowing, setIsGrowing] = useState<boolean | null>(null);
  const [islandBottom, setIslandBottom] = useState(0);
  const needsOnboarding = !loading && !profile?.onboarding_completed;

  useEffect(() => {
    setIsGrowing(new URLSearchParams(location.search).has('grew'));
    history.replaceState(null, '', location.pathname);
  }, []);

  useEffect(() => {
    if (loading || needsOnboarding) return;
    const first = takeFirstQuestion();
    if (first) router.push(`/learn?ask=${encodeURIComponent(first)}`);
  }, [loading, needsOnboarding, router]);

  const onPlace = useCallback((bottom: number) => setIslandBottom(bottom), []);

  if (needsOnboarding) return <OnboardingForm onComplete={(newProfile) => setProfile(newProfile)} />;

  const firstName = profile?.full_name?.split(' ')[0] || profile?.username;
  const tree = trees.find(({ subject }) => subject === selected);
  const others = trees.slice(MAX_TREES);

  const learn = (event: FormEvent) => {
    event.preventDefault();
    if (question.trim()) router.push(`/learn?ask=${encodeURIComponent(question.trim())}`);
  };

  return (
    <>
      <section className={styles.home} style={islandBottom ? { '--island': `${islandBottom}px` } as CSSProperties : undefined}>
        <Island
          trees={trees}
          isReady={status !== 'loading' && isGrowing !== null}
          isGrowing={!!isGrowing}
          selected={selected}
          watered={watered}
          onSelect={(subject) => { setSelected(subject); setWatered(null); }}
          onPlace={onPlace}
        />
        <div className={styles.side}>
          {tree ? (
            <TreePanel
              key={tree.subject}
              tree={tree}
              onBack={() => setSelected(null)}
              onWater={async ({ id }) => {
                const saved = await markReviewed(id);
                if (saved) setWatered(tree.subject);
                return saved;
              }}
            />
          ) : (
            <section>
              <h1 className={styles.greeting}>{greet()}{firstName ? `, ${firstName}` : ''}. What’s on your mind?</h1>
              <form onSubmit={learn} className="askbox mt-6">
                <input value={question} onChange={(event) => setQuestion(event.target.value)} aria-label="What’s on your mind?" placeholder="Ask anything" maxLength={600} />
                <button className="btn btn-fill">Teach me</button>
              </form>
              <Link href="/tools/study-kit" className="mt-3 inline-block py-2 font-semibold underline decoration-1 underline-offset-4 hover:text-genie">Or add your class notes</Link>

              {status === 'error' && <p role="alert" className="mt-5">We couldn’t load your island. Refresh to try again.</p>}

              {unfinished.length > 0 && (
                <div className="mt-6">
                  <h2 className={styles.label}>Carry on with</h2>
                  <ul>
                    {unfinished.slice(0, 3).map(({ id, title, step }) => (
                      <li key={id} className="border-b-[1.5px] border-foreground/20">
                        <Link href={`/learn/${id}`} className="flex items-baseline justify-between gap-4 py-3 hover:text-genie">
                          <span className="font-semibold">{title}</span>
                          <span className="shrink-0 text-[15px] text-muted-foreground">Part {step + 1}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {others.length > 0 && (
                <div className="mt-6">
                  <h2 className={styles.label}>Also growing</h2>
                  <div className="mt-2 flex flex-wrap gap-x-5">
                    {others.map(({ subject, thirsty }) => (
                      <button key={subject} onClick={() => setSelected(subject)} className="py-2 font-semibold underline decoration-1 underline-offset-4 hover:text-genie">{subject}{thirsty ? ' (thirsty)' : ''}</button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl items-start gap-10 px-[clamp(20px,5vw,80px)] py-14 lg:grid-cols-[1fr_20rem] lg:py-20">
        <section className="min-w-0">
          <h2 className="mb-5 text-[clamp(1.9rem,3.6vw,2.8rem)] leading-tight">Your notes and kits</h2>
          <StudyKitList kits={studyKits} status={kitsStatus} onDelete={deleteStudyKit} />
        </section>
        <WeekStreak />
      </div>
    </>
  );
};

export default Dashboard;
