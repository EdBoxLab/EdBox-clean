'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AuthError, AuthField, AuthPage, AuthSubmit, authLink } from '@/components/auth/AuthForm';
import { supabase } from '@/lib/supabase/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'sent'>('idle');

  const sendLink = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setStatus('loading');

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setError(resetError?.message ?? null);
    setStatus(resetError ? 'idle' : 'sent');
  };

  const footer = <p><Link href="/login" className={authLink}>Back to sign in</Link></p>;

  if (status === 'sent') {
    return (
      <AuthPage
        title="Check your email"
        subtitle={<>If <strong className="font-semibold text-foreground">{email}</strong> has an account, a reset link is on its way. Look in your spam folder too.</>}
        footer={footer}
      />
    );
  }

  return (
    <AuthPage title="Reset your password" subtitle="Enter your email and we’ll send you a link." footer={footer}>
      <form onSubmit={sendLink} className="space-y-5">
        <AuthField label="Email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <AuthError>{error}</AuthError>
        <AuthSubmit isLoading={status === 'loading'} loadingText="Sending...">Send link</AuthSubmit>
      </form>
    </AuthPage>
  );
}
