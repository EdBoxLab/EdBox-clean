import { guard } from '@/lib/api/guard';
import { NextRequest, NextResponse } from 'next/server';
import { genieToolingService } from '@/app/pulse/services/genie-tooling';
import { getNextGeminiKey } from '@/lib/ai-providers';

function log(prefix: string, message: string, data?: any) {
  const timestamp = new Date().toISOString();
  if (data) {
    console.log(`[${prefix}] ${timestamp} - ${message}`, JSON.stringify(data, null, 2));
  } else {
    console.log(`[${prefix}] ${timestamp} - ${message}`);
  }
}

export async function GET() {
  try {
    const auth = await guard({ ai: true });
    if (!auth.ok) return auth.response;

    const model = process.env.GEMINI_LIVE_MODEL;
    const apiKey = getNextGeminiKey();
    if (!model || !apiKey) {
      return NextResponse.json({ configured: false, error: 'Live voice is not configured' }, { status: 503 });
    }

    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1alpha' } });
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(Date.now() + 60 * 1000).toISOString(),
        liveConnectConstraints: { model },
      },
    });

    if (!token.name) throw new Error('No live token returned');
    return NextResponse.json({ configured: true, token: token.name, model });
  } catch (error) {
    console.error('Live token error:', error);
    return NextResponse.json({ configured: false, error: 'Failed to start live voice' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    const auth = await guard();
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const { toolCalls } = body;
    
    log('PULSE-LIVE', 'Tool processing request received', {
      toolCallsCount: toolCalls?.length || 0
    });
    
    if (!toolCalls || !Array.isArray(toolCalls)) {
      log('PULSE-LIVE', 'Error: No tool calls provided');
      return NextResponse.json({ error: 'Tool calls are required' }, { status: 400 });
    }

    const processedResults: any[] = [];
    
    for (const call of toolCalls) {
      log('PULSE-LIVE', 'Processing tool call', {
        name: call.name,
        hasArgs: !!call.args
      });
      
      let result = 'Widget deployed successfully';
      if (call.name === 'write_code') result = 'Code updated in editor';
      if (call.name === 'run_code') result = 'Code execution started';
      if (call.name === 'close_widget') result = 'Widget closed';
      if (call.name === 'update_widget') result = 'Widget state updated';
      if (call.name === 'deploy_widget') result = 'Widget deployed successfully';
      if (call.name === 'create_custom_widget') result = 'Custom widget created';
      
      processedResults.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: { result }
        }
      });
    }
    
    const duration = Date.now() - startTime;
    log('PULSE-LIVE', 'Tool processing completed', {
      resultsCount: processedResults.length,
      duration: `${duration}ms`
    });
    
    return NextResponse.json({
      success: true,
      results: processedResults
    });
    
  } catch (error: any) {
    const duration = Date.now() - startTime;
    log('PULSE-LIVE', 'Tool processing error', {
      error: error.message,
      duration: `${duration}ms`
    });
    
    return NextResponse.json({
      error: 'Failed to process tool calls',
      details: error.message
    }, { status: 500 });
  }
}