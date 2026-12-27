'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House, LifeBuoy, NotebookText, Sparkles } from 'lucide-react';
import { useSubscription } from '@/lib/hooks/useSubscription';
import { ContactSupport } from './ContactSupport';
import { UserMenu } from './UserMenu';

const NAV_ITEMS = [
  { label: 'Home', icon: House, href: '/dashboard' },
  { label: 'Study kits', icon: NotebookText, href: '/tools/study-kit' },
  { label: 'Genie', icon: Sparkles, href: '/pulse' },
];

const Logo = () => (
  <Link href="/dashboard" className="flex items-center gap-2.5 rounded-lg">
    <img src="/logo%20(1).ico" alt="" width={28} height={28} className="rounded-lg" />
    <span className="text-lg font-semibold tracking-tight">EdBox</span>
  </Link>
);

const SideMenu = () => {
  const pathname = usePathname();
  const { isPremium, loading } = useSubscription();
  const [showSupport, setShowSupport] = useState(false);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-card px-3 py-5 lg:flex">
        <div className="px-2" data-tour="step-1"><Logo /></div>

        <nav className="mt-8 space-y-1" aria-label="Main">
          {NAV_ITEMS.map(({ label, icon: Icon, href }, index) => {
            const isActive = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                data-tour={`step-${index + 2}`}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors ${isActive
                  ? 'bg-primary-soft font-semibold text-primary'
                  : 'font-medium text-muted-foreground hover:bg-muted hover:text-foreground'}`}
              >
                <Icon size={19} aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-1">
          <button
            onClick={() => setShowSupport(true)}
            className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <LifeBuoy size={19} aria-hidden />
            Get help
          </button>
          {!loading && !isPremium && (
            <Link href="/pricing" className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted">
              You&apos;re on Free. <span className="font-semibold text-primary">Go Premium</span>
            </Link>
          )}
          <div className="border-t border-border pt-3"><UserMenu /></div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-4 lg:hidden">
        <Logo />
        <UserMenu isMobileHeader />
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main">
        {NAV_ITEMS.map(({ label, icon: Icon, href }, index) => {
          const isActive = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              data-tour={`step-${index + 2}-mobile`}
              aria-current={isActive ? 'page' : undefined}
              className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${isActive ? 'text-primary' : 'text-muted-foreground'}`}
            >
              <Icon size={22} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      {showSupport && <ContactSupport onClose={() => setShowSupport(false)} />}
    </>
  );
};

export default SideMenu;
