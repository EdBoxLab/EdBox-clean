import { Story } from '@/app/(landing)/Story';
import { Logo } from '@/components/brand/Logo';
import { Commands } from './Commands';

const SOURCE = 'https://github.com/EdBoxLab/EdBox-clean/tree/rebuild-frontend-and-security';
const NEEDS = [
  ['Node.js', 'https://nodejs.org'],
  ['Go', 'https://go.dev/dl'],
  ['Claude Code', 'https://code.claude.com/docs'],
];
const link = 'font-semibold text-[#ffc93d] hover:text-white';

export default function SitePage() {
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-[clamp(20px,5vw,96px)] py-4 sm:py-6">
        <Logo />
        <nav className="flex items-center gap-2 font-medium sm:gap-5">
          <a href={SOURCE} className="flex h-11 items-center px-2">GitHub</a>
          <a href="#run" className="btn btn-fill min-h-11 px-4 py-2 max-[430px]:hidden">Get EdBox</a>
        </nav>
      </header>

      <main>
        <Story ending={<a href="#run" className="btn btn-fill mt-7">Grow your own</a>} />
        <section id="run" className="relative z-30 bg-[#123f3b] text-white">
          <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-12 px-[clamp(20px,5vw,96px)] py-20 sm:py-28 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div>
              <h2 className="text-[clamp(2.2rem,5.4vw,4.4rem)] leading-[1.03]">Run it with your own Claude.</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#d3e4dc]">EdBox is free and open source. It lives on your computer, thinks with your Claude plan, and keeps your chats with you.</p>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#d3e4dc]">
                First get {NEEDS.map(([name, href], index) => <span key={name}>{index === 0 ? '' : index === NEEDS.length - 1 ? ' and ' : ', '}<a href={href} className={link}>{name}</a></span>)}, and sign in to Claude Code. On Windows, get <a href="https://www.postgresql.org/download/windows/" className={link}>PostgreSQL</a> too.
              </p>
            </div>
            <div>
              <Commands />
              <p className="pen mt-5 rotate-1 text-[#ffc93d]">Then open localhost:3000</p>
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
