'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import posthog from 'posthog-js';
import { AuthError, AuthField, AuthPage, AuthSubmit, authLink, GoogleButton } from '@/components/auth/AuthForm';
import { supabase } from '@/lib/supabase/client';

const describeError = (message: string) => {
  if (message.includes('Email not confirmed')) return 'Confirm your email first. We sent you a link when you signed up.';
  if (message === 'Invalid login credentials') return 'That email and password don’t match. Try again.';
  return message;
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const urlError = new URLSearchParams(window.location.search).get('error');
    if (urlError) setError(urlError === 'auth_code_error' ? 'We couldn’t sign you in. Please try again.' : urlError);

    const { data } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      if (session) router.replace('/dashboard');
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  const signIn = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      posthog.capture('login_failed', { reason: signInError.message });
      setError(describeError(signInError.message));
      setIsLoading(false);
      return;
    }

    posthog.identify(data.user.id, { email: data.user.email });
    posthog.capture('user_logged_in', { method: 'email' });
    router.push('/dashboard');
  };

  const signInWithGoogle = () => {
    posthog.capture('user_logged_in', { method: 'google' });
    return supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } });
  };

  return (
    <AuthPage
      title="Welcome back"
      footer={<p>New to EdBox? <Link href="/signup" className={authLink}>Create an account</Link></p>}
    >
      <GoogleButton onClick={signInWithGoogle} />
      <form onSubmit={signIn} className="space-y-5">
        <AuthField label="Email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <AuthField
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint={<Link href="/forgot-password" className={authLink}>Forgot your password?</Link>}
        />
        <AuthError>{error}</AuthError>
        <AuthSubmit isLoading={isLoading} loadingText="Signing in...">Sign in</AuthSubmit>
      </form>
    </AuthPage>
  );
}
