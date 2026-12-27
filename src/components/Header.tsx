'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter, usePathname } from 'next/navigation';
import { UserMenu } from './UserMenu';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useState, useEffect } from 'react';

export const Header = () => {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createSupabaseBrowserClient();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    getUser();
  }, []);
  return (
    <header className="bg-muted dark:bg-card sticky top-0 z-50 border-b border-slate-200 dark:border-border">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16">
          <div className="flex items-center min-w-0">
            {pathname !== '/' && (
              <button
                onClick={() => router.back()}
                className="mr-2 p-2 rounded-md text-muted-foreground hover:bg-slate-100 dark:text-muted-foreground dark:hover:bg-muted"
                aria-label="Go back"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
              </button>
            )}
            <Link href="/dashboard" className="flex items-center">
              <Image src="/logo.jpg" style={{ borderRadius: '500px' }} alt="EdBox Logo" width={40} height={40} className="h-10 w-10 mr-2" />
              <span className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 dark:text-foreground truncate">EdBox</span>
            </Link>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <nav className="hidden md:flex gap-4 lg:gap-8">
              <Link href="/about" className="text-sm lg:text-base font-medium text-muted-foreground hover:text-slate-900 dark:text-muted-foreground dark:hover:text-foreground whitespace-nowrap">About</Link>
              <Link href="/contact" className="text-sm lg:text-base font-medium text-muted-foreground hover:text-slate-900 dark:text-muted-foreground dark:hover:text-foreground whitespace-nowrap">Contact</Link>
            </nav>
            <div className="flex items-center gap-2 sm:gap-4 ml-2 sm:ml-4 md:ml-8">
              {user ? <UserMenu /> : <Link href="/login" className="text-sm lg:text-base font-medium text-muted-foreground hover:text-slate-900 dark:text-muted-foreground dark:hover:text-foreground whitespace-nowrap">Login</Link>}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
