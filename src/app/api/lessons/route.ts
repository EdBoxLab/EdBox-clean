import { NextResponse, type NextRequest } from 'next/server';
import { guard } from '@/lib/api/guard';
import { createLesson } from '@/lib/lessons/generate';
import { consumeUsage } from '@/lib/usage';

export const maxDuration = 180;

const SUMMARY = 'id, title, subject, step, finished_at, reviewed_at, created_at';
const REPEAT_WINDOW = 10 * 60 * 1000;

export async function GET() {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from('lessons')
    .select(SUMMARY)
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    console.error('Could not load lessons:', error.message);
    return NextResponse.json({ error: 'Could not load your lessons' }, { status: 500 });
  }
  return NextResponse.json({ lessons: data });
}

export async function POST(request: NextRequest) {
  const { topic } = await request.json().catch(() => ({}));
  const question = typeof topic === 'string' ? topic.trim().slice(0, 600) : '';
  if (!question) return NextResponse.json({ error: 'Tell Genie what you want to learn' }, { status: 400 });

  const auth = await guard({ ai: true });
  if (!auth.ok) return auth.response;
  const { supabase, user } = auth;

  const [{ data: past, error: pastError }, { data: profile }] = await Promise.all([
    supabase.from('lessons')
      .select('id, topic, title, subject, way, simplified, finished_at, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase.from('profiles').select('country').eq('id', user.id).maybeSingle(),
  ]);

  if (pastError) {
    console.error('Could not read past lessons:', pastError.message);
    return NextResponse.json({ error: 'Lessons aren’t available right now. Try again soon.' }, { status: 503 });
  }

  const repeat = past.find((lesson) => lesson.topic === question && !lesson.finished_at && Date.now() - Date.parse(lesson.created_at) < REPEAT_WINDOW);
  if (repeat) return NextResponse.json({ id: repeat.id });

  const overLimit = await consumeUsage(user.id, 'genie_message');
  if (overLimit) return overLimit;

  const latest = past.slice(0, 6);
  const favourite = latest[0]?.way ?? 'show';
  try {
    const content = await createLesson(question, {
      subjects: [...new Set(past.map(({ subject }) => subject as string))],
      recent: past.filter(({ finished_at }) => finished_at).slice(0, 8).map(({ title }) => title as string),
      favourite,
      country: String(profile?.country ?? '').slice(0, 60),
      needsSimple: latest.reduce((sum, { simplified }) => sum + simplified, 0) >= Math.max(2, latest.length),
    });

    const { data, error } = await supabase
      .from('lessons')
      .insert({ user_id: user.id, topic: question, subject: content.subject, title: content.title, content, way: favourite })
      .select('id')
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ id: data.id }, { status: 201 });
  } catch (error) {
    console.error('Lesson failed:', error instanceof Error ? error.message.slice(0, 600) : error);
    return NextResponse.json({ error: 'Genie couldn’t finish that lesson. Try again.' }, { status: 502 });
  }
}
