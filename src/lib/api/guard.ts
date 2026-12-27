import { NextResponse } from 'next/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isRateLimited } from '@/lib/rate-limit';

interface GuardOptions {
  admin?: boolean;
  ai?: boolean;
}

type GuardResult =
  | { ok: true; user: User; supabase: SupabaseClient }
  | { ok: false; response: NextResponse };

const deny = (error: string, status: number): GuardResult => ({
  ok: false,
  response: NextResponse.json({ error }, { status }),
});

export async function guard({ admin = false, ai = false }: GuardOptions = {}): Promise<GuardResult> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return deny('Unauthorized', 401);

  if (admin) {
    const { data } = await supabase
      .from('admins')
      .select('is_active')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (!data) return deny('Admin access required', 403);
  }

  if (ai && await isRateLimited('ai', user.id, 60, '10 m')) {
    return deny('Too many requests. Please wait a few minutes.', 429);
  }

  return { ok: true, user, supabase };
}

export async function ownsSession(supabase: SupabaseClient, userId: string, sessionId: string) {
  const { data } = await supabase
    .from('interactive_course_sessions')
    .select('id')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .maybeSingle();

  return !!data;
}

export async function ownsIteration(supabase: SupabaseClient, sessionId: string, iterationId: string) {
  const { data } = await supabase
    .from('learning_loop_iterations')
    .select('id')
    .eq('id', iterationId)
    .eq('session_id', sessionId)
    .maybeSingle();

  return !!data;
}

export function clampInt(value: unknown, min: number, max: number, fallback: number) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}
