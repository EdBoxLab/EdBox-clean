import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { Story } from './Story';

export default function LandingPage() {
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-[clamp(20px,5vw,96px)] py-4 sm:py-6">
        <Logo />
        <nav className="flex items-center gap-2 font-medium sm:gap-5">
          <Link href="/login" className="flex h-11 items-center px-2 underline-offset-[6px] hover:underline">Sign in</Link>
          <Link href="/signup" className="btn btn-fill min-h-11 px-4 py-2 max-[430px]:hidden">Start free</Link>
        </nav>
      </header>

      <main>
        <Story />
        <section className="relative bg-[#123f3b] text-white">
          <div className="mx-auto grid max-w-6xl gap-12 px-[clamp(20px,5vw,96px)] py-20 sm:py-28 lg:grid-cols-[1.1fr_1fr] lg:items-end">
            <div>
              <h2 className="text-[clamp(2.2rem,5.4vw,4.4rem)] leading-[1.03]">Got an exam? Bring your notes.</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#d3e4dc]">Upload what your teacher gave you. EdBox turns it into flashcards, quizzes and a summary you’ll want to read.</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4 lg:justify-end">
              <Link href="/signup" className="btn border-white bg-white text-[#123f3b] hover:bg-[#d3e4dc]">Start free</Link>
              <span className="text-[#d3e4dc]">No card needed</span>
            </div>
          </div>
          <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-[clamp(20px,5vw,96px)] pb-10 text-[#d3e4dc]">
            <p>© {new Date().getFullYear()} EdBox</p>
            <nav className="flex gap-6">
              <Link href="/about" className="py-2 hover:text-white">About</Link>
              <Link href="/pricing" className="py-2 hover:text-white">Pricing</Link>
              <Link href="/login" className="py-2 hover:text-white">Sign in</Link>
            </nav>
          </footer>
        </section>
      </main>
    </>
  );
}
