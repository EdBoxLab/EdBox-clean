import Link from 'next/link';
import { Story } from '@/app/(landing)/Story';
import { Logo } from '@/components/brand/Logo';
import { Prompt } from './Prompt';

const SOURCE = 'https://github.com/EdBoxLab/EdBox-clean';
const APPS = [
  ['Claude’s app', 'https://claude.com/download', 'open the Code tab'],
  ['ChatGPT’s app', 'https://chatgpt.com/download', 'choose Codex'],
];
const link = 'font-semibold text-[#ffc93d] hover:text-white';

export default function SitePage() {
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-[clamp(20px,5vw,96px)] py-4 sm:py-6">
        <Logo />
        <nav className="flex items-center gap-2 font-medium sm:gap-5">
          <Link href="/learn" className="flex h-11 items-center px-2">Try Genie</Link>
          <a href={SOURCE} className="flex h-11 items-center px-2">GitHub</a>
          <a href="#run" className="btn btn-fill min-h-11 px-4 py-2 max-[430px]:hidden">Get EdBox</a>
        </nav>
      </header>

      <main>
        <Story ending={<a href="#run" className="btn btn-fill mt-7">Grow your own</a>} />
        <section id="run" className="relative z-30 bg-[#123f3b] text-white">
          <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-12 px-[clamp(20px,5vw,96px)] py-20 sm:py-28 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div>
              <h2 className="text-[clamp(2.2rem,5.4vw,4.4rem)] leading-[1.03]">Run it with the AI you already have.</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#d3e4dc]">EdBox is free and open source. It lives on your computer and thinks with your own Claude or ChatGPT plan. No API keys.</p>
              <ul className="mt-7 space-y-2 text-lg text-[#d3e4dc]">
                {APPS.map(([name, href, where]) => <li key={name}>In <a href={href} className={link}>{name}</a>, {where}.</li>)}
              </ul>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#d3e4dc]">Start in an empty folder, paste this, and it does the rest.</p>
            </div>
            <div>
              <Prompt />
              <p className="pen mt-5 rotate-1 text-[#ffc93d]">Next time, just say “power EdBox”</p>
            </div>
          </div>
          <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-[clamp(20px,5vw,96px)] pb-10 text-[#d3e4dc]">
            <p>© {new Date().getFullYear()} EdBox. AGPL-3.0 licence.</p>
            <a href={SOURCE} className="py-2 hover:text-white">Read the code</a>
          </footer>
        </section>
      </main>
    </>
  );
}
