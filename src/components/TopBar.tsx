'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NotebookText, Sparkles, TreeDeciduous } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { useSubscription } from '@/lib/hooks/useSubscription';
import { ContactSupport } from './ContactSupport';
import { UserMenu } from './UserMenu';

const NAV_ITEMS = [
  { label: 'Island', icon: TreeDeciduous, href: '/dashboard' },
  { label: 'Notes and kits', icon: NotebookText, href: '/tools/study-kit' },
  { label: 'Genie', icon: Sparkles, href: '/pulse' },
];

export const TopBar = () => {
  const pathname = usePathname();
  const { isPremium, loading } = useSubscription();
  const [showSupport, setShowSupport] = useState(false);
  const isHome = pathname === '/dashboard';
  const link = 'flex h-11 items-center border-b-2 border-transparent font-medium transition-colors hover:border-foreground';

  return (
    <>
      <header className={`inset-x-0 top-0 z-40 flex h-16 items-center gap-7 px-[clamp(20px,3.4vw,64px)] lg:h-20 ${isHome ? 'absolute' : 'sticky border-b border-border bg-card'}`}>
        <div data-tour="step-1"><Logo href="/dashboard" /></div>
        <nav className="ml-auto hidden items-center gap-7 lg:flex" aria-label="Main">
          {NAV_ITEMS.map(({ label, href }, index) => (
            <Link key={href} href={href} data-tour={`step-${index + 2}`} aria-current={pathname.startsWith(href) ? 'page' : undefined} className={`${link} aria-[current=page]:border-foreground`}>{label}</Link>
          ))}
          <button onClick={() => setShowSupport(true)} className={link}>Help</button>
          {!loading && !isPremium && <Link href="/pricing" className={link}>Go Premium</Link>}
        </nav>
        <div className="max-lg:ml-auto"><UserMenu isMobileHeader /></div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main">
        {NAV_ITEMS.map(({ label, icon: Icon, href }, index) => (
          <Link
            key={href}
            href={href}
            data-tour={`step-${index + 2}-mobile`}
            aria-current={pathname.startsWith(href) ? 'page' : undefined}
            className="flex h-16 flex-col items-center justify-center gap-1 text-[13px] font-medium text-muted-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
          >
            <Icon size={22} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>

      {showSupport && <ContactSupport onClose={() => setShowSupport(false)} />}
    </>
  );
};
