import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { guard } from '@/lib/api/guard';
import { WAYS } from '@/lib/lessons/schema';
import { findLesson } from '@/lib/lessons/store';

type Context = { params: Promise<{ id: string }> };

const changesSchema = z.object({
  step: z.number().int().min(0).max(10).optional(),
  way: z.enum(WAYS).optional(),
  simplified: z.number().int().min(0).max(50).optional(),
  finished: z.literal(true).optional(),
  reviewed: z.literal(true).optional(),
}).strict();

export async function GET(_request: NextRequest, { params }: Context) {
  const found = await findLesson((await params).id);
  return found.ok ? NextResponse.json({ lesson: found.lesson }) : found.response;
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const body = changesSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'That change isn’t valid' }, { status: 400 });

  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { finished, reviewed, ...changes } = body.data;
  const now = new Date().toISOString();
  const update = {
    ...changes,
    ...(finished && { finished_at: now, reviewed_at: now }),
    ...(reviewed && { reviewed_at: now }),
  };
  if (!Object.keys(update).length) return NextResponse.json({ ok: true });

  const { data, error } = await auth.supabase
    .from('lessons')
    .update(update)
    .eq('id', (await params).id)
    .eq('user_id', auth.user.id)
    .select('id');

  if (error) {
    console.error('Could not save lesson:', error.message);
    return NextResponse.json({ error: 'That wasn’t saved. Try again.' }, { status: 500 });
  }
  return data.length ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'We can’t find that lesson' }, { status: 404 });
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  const auth = await guard();
  if (!auth.ok) return auth.response;

  const { error } = await auth.supabase.from('lessons').delete().eq('id', (await params).id).eq('user_id', auth.user.id);
  return error
    ? NextResponse.json({ error: 'That lesson wasn’t deleted. Try again.' }, { status: 500 })
    : NextResponse.json({ ok: true });
}
