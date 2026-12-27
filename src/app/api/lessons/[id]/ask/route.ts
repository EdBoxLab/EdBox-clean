import { NextResponse, type NextRequest } from 'next/server';
import { answerQuestion } from '@/lib/lessons/generate';
import { findLesson } from '@/lib/lessons/store';
import { consumeUsage } from '@/lib/usage';

export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const body = await request.json().catch(() => ({}));
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 600) : '';
  if (!question) return NextResponse.json({ error: 'Type a question first' }, { status: 400 });

  const found = await findLesson((await params).id, { ai: true });
  if (!found.ok) return found.response;

  const overLimit = await consumeUsage(found.user.id, 'genie_message');
  if (overLimit) return overLimit;

  try {
    const step = Number.isInteger(body.step) ? Math.max(0, body.step) : found.lesson.step;
    return NextResponse.json({ answer: await answerQuestion({ ...found.lesson, step }, question) });
  } catch (error) {
    console.error('Lesson question failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Genie couldn’t answer that. Ask again.' }, { status: 502 });
  }
}
