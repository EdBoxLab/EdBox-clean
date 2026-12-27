import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/api/guard';

export async function PATCH(request: NextRequest) {
  try {
    const auth = await guard();
    if (!auth.ok) return auth.response;

    const { user, supabase } = auth;
    const { skillGraphId, currentSkill } = await request.json();

    if (!skillGraphId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Update learner state
    const { data, error } = await supabase
      .from('learner_states')
      .update({
        current_skill: currentSkill,
        last_active: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', user.id)
      .eq('skill_graph_id', skillGraphId)
      .select()
      .single();

    if (error) {
      throw new Error(`Database error: ${error.message}`);
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Failed to update learner state:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to update state',
      },
      { status: 500 }
    );
  }
}
