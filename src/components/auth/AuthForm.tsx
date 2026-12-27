'use client';

import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';

export const authLink = 'font-semibold text-primary underline-offset-4 hover:underline';
const primaryButton = 'flex h-12 w-full items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60';

interface AuthPageProps {
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}

export const AuthPage = ({ title, subtitle, children, footer }: AuthPageProps) => (
  <div className="desk flex min-h-dvh flex-col bg-card px-5 py-6 sm:px-8">
    <Link href="/" className="flex w-fit items-center gap-2.5">
      <img src="/logo%20(1).ico" alt="" width={28} height={28} className="rounded-lg" />
      <span className="text-lg font-semibold tracking-tight">EdBox</span>
    </Link>
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
      <h1 className="text-balance text-3xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}
      {children && <div className="mt-8">{children}</div>}
      {footer && <div className="mt-8 space-y-2 text-[15px] text-muted-foreground">{footer}</div>}
    </main>
  </div>
);

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: ReactNode;
}

export const AuthField = ({ label, hint, type = 'text', ...props }: AuthFieldProps) => {
  const id = useId();
  const [isVisible, setIsVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && isVisible ? 'text' : type}
          required
          className={`h-12 w-full rounded-xl border border-input bg-card px-4 text-base outline-none transition-shadow focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:opacity-60 ${isPassword ? 'pr-12' : ''}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setIsVisible(!isVisible)}
            aria-label={isVisible ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-1 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            {isVisible ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
          </button>
        )}
      </div>
      {hint && <p className="mt-1.5 text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
};

export const AuthSubmit = ({ isLoading, children, loadingText }: { isLoading: boolean; children: ReactNode; loadingText: string }) => (
  <button type="submit" disabled={isLoading} className={primaryButton}>{isLoading ? loadingText : children}</button>
);

export const AuthLinkButton = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className={primaryButton}>{children}</Link>
);

export const AuthError = ({ children }: { children: ReactNode }) =>
  children ? <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-[15px] text-destructive">{children}</p> : null;

export const GoogleButton = ({ onClick }: { onClick: () => void }) => (
  <>
    <button
      type="button"
      onClick={onClick}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-input font-semibold transition-colors hover:bg-muted"
    >
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden>
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.2 3.5-8.8Z" />
        <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.3 7.3 0 0 1-10.9-3.8h-4v3.1A12 12 0 0 0 12 24Z" />
        <path fill="#FBBC05" d="M5.2 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.2 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8Z" />
      </svg>
      Continue with Google
    </button>
    <p className="my-5 flex items-center gap-4 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or</p>
  </>
);
