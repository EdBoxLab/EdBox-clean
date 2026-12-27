import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/api/guard';
import { getCompetency } from '@/lib/competency';

export async function POST(request: NextRequest) {
  try {
    const auth = await guard();
    if (!auth.ok) return auth.response;

    const { skillGraphId } = await request.json();
    if (!skillGraphId) return NextResponse.json({ error: 'Skill graph ID required' }, { status: 400 });

    const result = await getCompetency(auth.supabase, auth.user.id, skillGraphId);
    if (!result) return NextResponse.json({ error: 'Skill graph not found' }, { status: 404 });

    const { competencies, summary } = result;
    return NextResponse.json({ success: true, competencies, summary });
  } catch (error) {
    console.error('Competency tracking error:', error);
    return NextResponse.json({ error: 'Failed to fetch competencies' }, { status: 500 });
  }
}
