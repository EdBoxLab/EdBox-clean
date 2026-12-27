'use client';

import OnboardingForm from '@/components/OnboardingForm';
import { LearnComposer } from '@/components/dashboard/LearnComposer';
import { StudyKitList } from '@/components/dashboard/StudyKitList';
import { WeekStreak } from '@/components/dashboard/WeekStreak';
import { useDashboardData } from '@/hooks/useDashboardData';

const Dashboard = () => {
  const { profile, setProfile, loading, studyKits, kitsStatus, deleteStudyKit } = useDashboardData();

  if (!loading && !profile?.onboarding_completed) {
    return <OnboardingForm onComplete={(newProfile) => setProfile(newProfile)} />;
  }

  const firstName = profile?.full_name?.split(' ')[0] || profile?.username;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-8 sm:pt-14">
      <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-[2.5rem] sm:leading-tight">
        {firstName ? `${firstName}, what are you learning today?` : 'What are you learning today?'}
      </h1>
      <div className="mt-6"><LearnComposer /></div>

      <div className="mt-12 grid items-start gap-10 lg:grid-cols-[1fr_20rem]">
        <section className="min-w-0">
          <h2 className="mb-4 text-xl font-semibold">Pick up where you left off</h2>
          <StudyKitList kits={studyKits} status={kitsStatus} onDelete={deleteStudyKit} />
        </section>
        <WeekStreak />
      </div>
    </div>
  );
};

export default Dashboard;
