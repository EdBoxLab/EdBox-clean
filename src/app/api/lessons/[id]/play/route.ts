import { NextResponse, type NextRequest } from 'next/server';
import { createPlay } from '@/lib/lessons/generate';
import { findLesson } from '@/lib/lessons/store';
import { consumeUsage } from '@/lib/usage';

export const maxDuration = 180;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { again } = await request.json().catch(() => ({ again: false }));
  const found = await findLesson((await params).id, { ai: true });
  if (!found.ok) return found.response;
  const { lesson, supabase, user } = found;
  if (lesson.content.play && !again) return NextResponse.json({ code: lesson.content.play });

  const overLimit = await consumeUsage(user.id, 'genie_message');
  if (overLimit) return overLimit;

  try {
    const code = await createPlay(lesson);
    const { error } = await supabase.from('lessons').update({ content: { ...lesson.content, play: code } }).eq('id', lesson.id).eq('user_id', user.id);
    if (error) console.error('Activity was not saved:', error.message);
    return NextResponse.json({ code });
  } catch (error) {
    console.error('Activity failed:', error instanceof Error ? error.message.slice(0, 400) : error);
    return NextResponse.json({ error: 'Genie couldn’t build that. Try again.' }, { status: 502 });
  }
}
