/** @jest-environment node */
import { execFile, spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SCRIPT = path.resolve('scripts/app.mjs');
let box = '';

const run = (args: string[], input = '') => new Promise<{ code: number; out: string; error: string }>((resolve) => {
  const child = execFile(process.execPath, [SCRIPT, ...args], { cwd: box, env: { ...process.env, EDBOX_APP_BOX: box } }, (failure, out, error) =>
    resolve({ code: failure ? 1 : 0, out: out.trim(), error: error.trim() }));
  child.stdin!.end(input);
});

beforeEach(() => { box = fs.mkdtempSync(path.join(os.tmpdir(), 'edbox-box-')); });
afterEach(() => fs.rmSync(box, { recursive: true, force: true }));

it('carries a question to the app and the answer back', async () => {
  fs.writeFileSync(path.join(box, 'file-1.png'), 'picture');
  const asked = run(['ask'], 'Why do ships float?');
  const question = await run(['next']);
  expect(question.out).toContain('Why do ships float?');
  expect(question.out).toContain(path.join(fs.realpathSync.native(box), 'file-1.png').split(path.sep).pop());
  const id = question.out.match(/QUESTION (\S+)/)![1];
  expect((await run(['answer', id], 'They push water away.')).out).toContain('Sent');
  expect(await asked).toMatchObject({ code: 0, out: 'They push water away.' });
  expect(fs.readdirSync(box)).toEqual(['file-1.png']);
}, 20000);

it('refuses made-up ids and empty or late answers', async () => {
  expect((await run(['answer', '../../secret'], 'hi')).error).toContain('id is not right');
  expect((await run(['answer', '1798416327428-47c0e605'], ' ')).error).toContain('empty');
  expect((await run(['answer', '1798416327428-47c0e605'], 'hi')).out).toContain('Too late');
  expect(fs.readdirSync(box)).toEqual([]);
}, 20000);

it('offers the same thing as tools for apps without a terminal', async () => {
  const asked = run(['ask'], 'Why is the sky blue?');
  const server = spawn(process.execPath, [SCRIPT, 'mcp'], { env: { ...process.env, EDBOX_APP_BOX: box } });
  const replies: Record<number, any> = {};
  let buffer = '';
  server.stdout.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop()!;
    lines.forEach((line) => { const reply = JSON.parse(line); replies[reply.id] = reply; });
  });
  const call = async (id: number, method: string, params = {}) => {
    server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    while (!replies[id]) await new Promise((resolve) => setTimeout(resolve, 20));
    return replies[id].result;
  };
  try {
    expect((await call(1, 'initialize', { protocolVersion: '2025-06-18' })).serverInfo.name).toBe('edbox');
    expect((await call(2, 'tools/list')).tools.map(({ name }: { name: string }) => name)).toEqual(['next_question', 'send_answer']);
    const text: string = (await call(3, 'tools/call', { name: 'next_question' })).content[0].text;
    const id = text.match(/QUESTION (\S+)/)![1];
    await call(4, 'tools/call', { name: 'send_answer', arguments: { id, answer: 'Blue light scatters most.' } });
    expect((await asked).out).toBe('Blue light scatters most.');
  } finally {
    server.kill();
  }
}, 20000);
