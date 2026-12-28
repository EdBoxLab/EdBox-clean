import { spawn } from 'child_process';
import { mkdtemp, rm, writeFile } from 'fs/promises';
import os from 'os';
import path from 'path';
import pLimit from 'p-limit';

interface LocalAttachment {
  mimeType: string;
  data: string;
}

interface LocalOptions {
  prompt: string;
  systemPrompt?: string;
  schema?: unknown;
  attachments?: LocalAttachment[];
}

type LocalEvent = { text: string } | { result: string };

const TIMEOUT_MS = 4 * 60 * 1000;
const queue = pLimit(3);

const isObjectSchema = (schema: unknown): schema is Record<string, unknown> =>
  typeof schema === 'object' && schema !== null && (schema as { type?: unknown }).type === 'object';

const toBlock = ({ mimeType, data }: LocalAttachment) => ({
  type: mimeType === 'application/pdf' ? 'document' : 'image',
  source: { type: 'base64', media_type: mimeType, data },
});

const unfence = (text: string) => text.trim().replace(/^```\w*\n([\s\S]*?)\n```$/, '$1');

const quote = (part: string) => /^[\w.,:/\\=@-]+$/.test(part) ? part : `"${part.replaceAll('"', '\\"')}"`;

const canAttach = ({ mimeType }: LocalAttachment) =>
  mimeType === 'application/pdf' || /^image\/(png|jpeg|gif|webp)$/.test(mimeType);

async function* runClaude({ prompt, systemPrompt, schema, attachments = [] }: LocalOptions): AsyncGenerator<LocalEvent> {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local AI only runs in development');

  const workspace = await mkdtemp(path.join(os.tmpdir(), 'edbox-ai-'));
  const systemFile = path.join(workspace, 'system.txt');
  const jsonRule = schema && !isObjectSchema(schema) ? '\n\nReturn only valid JSON with no markdown fences or commentary.' : '';
  await writeFile(systemFile, `${systemPrompt || 'You are a helpful tutor.'}${jsonRule}`);

  const args = [
    '-p', '--safe-mode', '--strict-mcp-config', '--no-session-persistence', '--verbose', '--include-partial-messages',
    '--tools', '', '--setting-sources', '',
    '--model', process.env.LOCAL_AI_MODEL || 'sonnet', '--effort', 'low',
    '--input-format', 'stream-json', '--output-format', 'stream-json',
    '--system-prompt-file', systemFile,
    ...(isObjectSchema(schema) ? ['--json-schema', JSON.stringify(schema)] : []),
  ];

  const { CLAUDECODE: _nested, ...env } = process.env;
  const child = spawn('claude', args, { cwd: workspace, env, windowsHide: true });
  const timer = setTimeout(() => child.kill(), TIMEOUT_MS);
  const closed = new Promise<number | null>((resolve) => child.once('close', resolve));
  let failure = '';
  child.once('error', (error) => { failure = error.message; });
  child.stderr.on('data', (chunk) => { failure += chunk; });
  child.stdin.on('error', () => undefined);

  try {
    const content = [{ type: 'text', text: prompt }, ...attachments.filter(canAttach).map(toBlock)];
    child.stdin.end(`${JSON.stringify({ type: 'user', message: { role: 'user', content } })}\n`);

    let buffer = '';
    let finished = false;
    for await (const chunk of child.stdout.setEncoding('utf8')) {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        const delta = event.type === 'stream_event' ? event.event?.delta : null;
        if (delta?.type === 'text_delta') yield { text: delta.text };
        if (event.type !== 'result') continue;
        if (event.is_error) throw new Error(event.result || 'Claude could not answer');
        finished = true;
        yield { result: event.structured_output ? JSON.stringify(event.structured_output) : event.result };
      }
    }

    await closed;
    if (!finished) throw new Error(`Local Claude failed: ${failure.trim() || 'no answer'}. Run "claude" once to sign in.`);
  } finally {
    clearTimeout(timer);
    child.kill();
    await closed;
    await rm(workspace, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function* runCommand({ prompt, systemPrompt, schema, attachments = [] }: LocalOptions): AsyncGenerator<LocalEvent> {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local AI only runs in development');

  const [program, ...args]: string[] = JSON.parse(process.env.LOCAL_AI_COMMAND ?? '[]');
  const workspace = await mkdtemp(path.join(os.tmpdir(), 'edbox-ai-'));
  const files = attachments.filter(canAttach).map(({ mimeType, data }, index) => ({ name: `file-${index + 1}.${mimeType.split('/')[1]}`, data }));
  await Promise.all(files.map(({ name, data }) => writeFile(path.join(workspace, name), Buffer.from(data, 'base64'))));

  const instructions = [
    'Follow these instructions and print only the answer itself. Don’t use tools, except to look at files named below.',
    systemPrompt || 'You are a helpful tutor.',
    schema && 'Return only valid JSON with no markdown fences or commentary.',
    isObjectSchema(schema) && `Match this JSON schema:\n${JSON.stringify(schema)}`,
    ...files.map(({ name }) => `Look at the file ${name} in the current folder.`),
  ].filter(Boolean).join('\n\n');

  const child = process.platform === 'win32'
    ? spawn([program, ...args].map(quote).join(' '), { cwd: workspace, windowsHide: true, shell: true })
    : spawn(program, args, { cwd: workspace });
  const timer = setTimeout(() => child.kill(), TIMEOUT_MS);
  const closed = new Promise<number | null>((resolve) => child.once('close', resolve));
  let failure = '';
  child.once('error', (error) => { failure = error.message; });
  child.stderr.on('data', (chunk) => { failure += chunk; });
  child.stdin.on('error', () => undefined);

  try {
    child.stdin.end(`${instructions}\n\n---\n\n${prompt}`);
    let answer = '';
    for await (const chunk of child.stdout.setEncoding('utf8')) {
      answer += chunk;
      yield { text: chunk };
    }
    if (await closed !== 0 || !answer.trim()) throw new Error(`${program} failed: ${failure.trim() || 'no answer'}`);
    yield { result: schema ? unfence(answer) : answer.trim() };
  } finally {
    clearTimeout(timer);
    child.kill();
    await closed;
    await rm(workspace, { recursive: true, force: true }).catch(() => undefined);
  }
}

const runLocal = (options: LocalOptions) => process.env.LOCAL_AI === 'command' ? runCommand(options) : runClaude(options);

export const generateLocal = (options: LocalOptions) => queue(async () => {
  let text = '';
  for await (const event of runLocal(options)) {
    if ('result' in event) text = event.result;
  }
  return text;
});

export async function* streamLocal(options: LocalOptions): AsyncGenerator<string> {
  for await (const event of runLocal(options)) {
    if ('text' in event) yield event.text;
  }
}

export async function generateLocalWithTools(options: LocalOptions & { tools: unknown }) {
  const text = await generateLocal({
    prompt: options.prompt,
    systemPrompt: `${options.systemPrompt}\n\nCall tools by listing them in toolCalls. Available tools:\n${JSON.stringify(options.tools)}`,
    schema: {
      type: 'object',
      properties: {
        response: { type: 'string' },
        toolCalls: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' }, args: { type: 'object' } },
            required: ['name', 'args'],
          },
        },
      },
      required: ['response', 'toolCalls'],
    },
  });
  return JSON.parse(text) as { response: string; toolCalls: { name: string; args: Record<string, unknown> }[] };
}

export function embedLocal(text: string, size = 1024): number[] {
  const vector = new Array<number>(size).fill(0);
  for (const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    let hash = 0;
    for (const char of word) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
    vector[hash % size] += 1;
  }
  const length = Math.hypot(...vector) || 1;
  return vector.map((value) => value / length);
}
