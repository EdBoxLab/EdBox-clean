import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import flashcards from '../../../public/landing/flashcards.webp';
import lesson from '../../../public/landing/lesson.webp';
import simulator from '../../../public/landing/simulator.webp';

const STEPS = [
  ['Bring what you’re stuck on', 'A topic, a question from class, or your own notes as a PDF.'],
  ['Get taught, not told', 'Genie explains it in plain words, works through an example, then asks what you think.'],
  ['Check that it stuck', 'Practise with flashcards and quizzes made from the same material.'],
];

const START = 'inline-flex h-13 items-center justify-center rounded-xl bg-primary px-7 text-lg font-semibold text-white transition-colors hover:bg-primary/90';

const Shot = ({ src, alt, priority }: { src: StaticImageData; alt: string; priority?: boolean }) => (
  <Image src={src} alt={alt} priority={priority} sizes="(min-width: 1152px) 1088px, 100vw" className="h-auto w-full rounded-2xl border border-border" />
);

export default function LandingPage() {
  return (
    <>
      <header className="mx-auto flex h-18 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <img src="/logo%20(1).ico" alt="" width={30} height={30} className="rounded-lg" />
          <span className="text-xl font-semibold tracking-tight">EdBox</span>
        </Link>
        <nav className="flex items-center gap-1 text-[15px] font-medium sm:gap-2">
          <Link href="/about" className="hidden h-11 items-center rounded-lg px-3 hover:bg-muted sm:flex">About</Link>
          <Link href="/login" className="flex h-11 items-center rounded-lg px-3 hover:bg-muted">Sign in</Link>
          <Link href="/signup" className="flex h-11 items-center rounded-xl bg-foreground px-4 font-semibold text-background">Start free</Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-20">
          <h1 className="max-w-3xl text-balance text-5xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-7xl">You’ll actually understand this.</h1>
          <p className="mt-6 max-w-xl text-pretty text-xl leading-relaxed text-muted-foreground">
            Ask EdBox anything you’re studying. It teaches you with a clear lesson, worked examples and diagrams you can follow.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/signup" className={START}>Start learning free</Link>
            <span className="text-muted-foreground">No card needed</span>
          </div>
          <div className="mt-14"><Shot src={lesson} alt="Genie teaching a lesson in EdBox, with the conversation on the left and the full lesson on the right" priority /></div>
        </section>

        <section className="bg-foreground text-background">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
            <h2 className="max-w-2xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Some things you have to play with to get.</h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed opacity-75">When words aren’t enough, Genie builds you something to try. Here, change the length and gravity to see what really slows a pendulum down.</p>
            <div className="mt-12"><Shot src={simulator} alt="An interactive pendulum simulator made by Genie, with sliders for length and gravity" /></div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="max-w-2xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Your notes, ready to revise.</h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">Upload a PDF or type a topic. EdBox turns it into flashcards, quizzes, notes and mind maps.</p>
          <div className="mt-12"><Shot src={flashcards} alt="Flashcards about photosynthesis made by EdBox" /></div>
        </section>

        <section className="border-t border-border bg-background">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
            <h2 className="text-4xl font-semibold tracking-tight">How it works</h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3">
              {STEPS.map(([title, text], index) => (
                <li key={title}>
                  <span className="text-lg font-semibold text-primary">{index + 1}</span>
                  <h3 className="mt-2 text-xl font-semibold">{title}</h3>
                  <p className="mt-2 leading-relaxed text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>
            <div className="mt-14"><Link href="/signup" className={START}>Start learning free</Link></div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[15px] text-muted-foreground sm:px-8">
          <p>© {new Date().getFullYear()} EdBox</p>
          <nav className="flex gap-6">
            <Link href="/about" className="hover:text-foreground">About</Link>
            <Link href="/pricing" className="hover:text-foreground">Pricing</Link>
            <Link href="/login" className="hover:text-foreground">Sign in</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
