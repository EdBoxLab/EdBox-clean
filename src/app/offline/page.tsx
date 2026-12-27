'use client';

import { Genie } from '@/components/brand/Genie';
import { Logo } from '@/components/brand/Logo';

export default function OfflinePage() {
  return (
    <div className="desk grid min-h-dvh grid-rows-[auto_1fr] bg-white px-[clamp(20px,5vw,96px)] py-6">
      <Logo href="/dashboard" />
      <main className="max-w-xl self-center">
        <Genie className="h-24 w-24" />
        <h1 className="mt-5 text-[clamp(2.4rem,6vw,4.6rem)] leading-none">You’ve drifted offline.</h1>
        <p className="mt-4 text-lg">Your island is safe. Check your connection and we’ll pick up where you left off.</p>
        <button onClick={() => window.location.reload()} className="btn btn-fill mt-7">Try again</button>
      </main>
    </div>
  );
}
