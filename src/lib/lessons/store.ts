import { NextResponse } from 'next/server';
import { guard } from '@/lib/api/guard';
import type { Lesson } from './schema';

export const findLesson = async (id: string, options?: Parameters<typeof guard>[0]) => {
  const auth = await guard(options);
  if (!auth.ok) return auth;

  const { data } = await auth.supabase
    .from('lessons')
    .select('id, topic, title, subject, way, step, content, finished_at, reviewed_at, created_at')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  return data
    ? { ...auth, lesson: data as Lesson }
    : { ok: false as const, response: NextResponse.json({ error: 'We can’t find that lesson' }, { status: 404 }) };
};
