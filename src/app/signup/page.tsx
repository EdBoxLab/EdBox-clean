'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import posthog from 'posthog-js';
import { AuthError, AuthField, AuthPage, AuthSubmit, authLink, GoogleButton } from '@/components/auth/AuthForm';
import { supabase } from '@/lib/supabase/client';

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const callbackUrl = () => `${window.location.origin}/auth/callback`;

  const signUp = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name }, emailRedirectTo: callbackUrl() },
    });

    setIsLoading(false);
    if (signUpError) return setError(signUpError.message);

    if (data.user) {
      posthog.identify(data.user.id, { email, name });
      posthog.capture('user_signed_up', { method: 'email' });
    }
    if (data.session) router.push('/dashboard');
    else setNeedsConfirmation(true);
  };

  if (needsConfirmation) {
    return (
      <AuthPage
        title="Check your email"
        subtitle={<>We sent a link to <strong className="font-semibold text-foreground">{email}</strong>. Open it to finish creating your account.</>}
        footer={<p>Can&apos;t find it? Look in your spam folder.</p>}
      />
    );
  }

  return (
    <AuthPage
      title="Create your account"
      subtitle="Free to start. No card needed."
      footer={<p>Already have an account? <Link href="/login" className={authLink}>Sign in</Link></p>}
    >
      <GoogleButton onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callbackUrl() } })} />
      <form onSubmit={signUp} className="space-y-5">
        <AuthField label="Your name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        <AuthField label="Email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <AuthField label="Password" type="password" autoComplete="new-password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} />
        <AuthError>{error}</AuthError>
        <AuthSubmit isLoading={isLoading} loadingText="Creating your account...">Create account</AuthSubmit>
      </form>
    </AuthPage>
  );
}
