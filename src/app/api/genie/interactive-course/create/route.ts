import { NextRequest, NextResponse } from 'next/server';
import { KnowledgeManager } from '@/lib/genie/brain/knowledge';
import { SessionManager } from '@/lib/genie/brain/session';
import { VectorBrain } from '@/lib/genie/brain/vector';
import { guard } from '@/lib/api/guard';

export async function POST(request: NextRequest) {
  try {
    const auth = await guard({ ai: true });
    if (!auth.ok) return auth.response;

    const { courseId, content, timeLimit } = await request.json();
    const userId = auth.user.id;

    if (!courseId) {
      return NextResponse.json(
        { error: 'Missing required field: courseId' },
        { status: 400 }
      );
    }

    // 1. Extract Hierarchical Knowledge Graph (HKG)
    const { data: kit } = await auth.supabase
      .from('study_kit_content')
      .select('source_content')
      .eq('id', courseId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!kit) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    const courseContent = content || kit.source_content;

    if (!courseContent) {
      return NextResponse.json({ error: 'Course content not found' }, { status: 404 });
    }

    const nodes = await KnowledgeManager.extractHKG(courseId, courseContent, timeLimit);

    // 2. Index nodes for vector search
    for (const node of nodes) {
      await VectorBrain.indexNode(node.id, `${node.title}: ${node.description}\n\n${node.content}`);
    }

    // 3. Initialize session
    const session = await SessionManager.getOrCreateSession(userId, courseId);
    
    // 4. Set initial node
    if (nodes.length > 0) {
      await SessionManager.updateCurrentNode(session.id, nodes[0].id);
    }

    return NextResponse.json({
      success: true,
      sessionId: session.id,
      nodes_count: nodes.length
    });

  } catch (error) {
    console.error('Failed to create interactive course:', error);
    return NextResponse.json(
      { error: 'Failed to create session' },
      { status: 500 }
    );
  }
}
