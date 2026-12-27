'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { Check } from 'lucide-react';
import { AuthError, AuthField, AuthLinkButton, AuthPage, AuthSubmit } from '@/components/auth/AuthForm';
import { supabase } from '@/lib/supabase/client';

const RULES: [string, RegExp][] = [
  ['At least 8 characters', /.{8,}/],
  ['An uppercase letter', /[A-Z]/],
  ['A lowercase letter', /[a-z]/],
  ['A number', /[0-9]/],
];

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'checking' | 'expired' | 'ready' | 'saving' | 'saved'>('checking');

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      if (session) setStatus((current) => current === 'checking' || current === 'expired' ? 'ready' : current);
      else if (event === 'INITIAL_SESSION') setStatus('expired');
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!RULES.every(([, rule]) => rule.test(password))) return setError('Your password needs everything on the list.');
    setError(null);
    setStatus('saving');

    const { error: updateError } = await supabase.auth.updateUser({ password });
    setError(updateError?.message ?? null);
    setStatus(updateError ? 'ready' : 'saved');
  };

  if (status === 'checking') return <AuthPage title="Checking your link..." />;
  if (status === 'expired') {
    return (
      <AuthPage title="This link has expired" subtitle="Reset links only work once, and only for a short time.">
        <AuthLinkButton href="/forgot-password">Send a new link</AuthLinkButton>
      </AuthPage>
    );
  }
  if (status === 'saved') {
    return (
      <AuthPage title="Password changed" subtitle="You’re signed in and ready to go.">
        <AuthLinkButton href="/dashboard">Go to EdBox</AuthLinkButton>
      </AuthPage>
    );
  }

  return (
    <AuthPage title="Choose a new password">
      <form onSubmit={save} className="space-y-5">
        <AuthField label="New password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <ul className="grid gap-1.5 text-[15px] text-muted-foreground sm:grid-cols-2">
          {RULES.map(([label, rule]) => (
            <li key={label} className={`flex items-center gap-2 ${rule.test(password) ? 'text-foreground' : ''}`}>
              <Check size={16} strokeWidth={3} className={rule.test(password) ? 'text-green-600' : 'opacity-25'} aria-hidden /> {label}
            </li>
          ))}
        </ul>
        <AuthError>{error}</AuthError>
        <AuthSubmit isLoading={status === 'saving'} loadingText="Saving...">Save password</AuthSubmit>
      </form>
    </AuthPage>
  );
}
