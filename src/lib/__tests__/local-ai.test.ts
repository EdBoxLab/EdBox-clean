/** @jest-environment node */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { generateLocal, streamLocal } from '../local-ai';

const AGENT = `
const fs = require('fs');
const prompt = fs.readFileSync(0, 'utf8');
if (prompt.includes('break')) { console.error('not signed in'); process.exit(1); }
const picture = fs.existsSync('file-1.png') ? fs.readFileSync('file-1.png', 'utf8') : '';
if (prompt.includes('valid JSON')) console.log('\`\`\`json\\n' + JSON.stringify({ picture }) + '\\n\`\`\`');
else console.log(prompt.includes('Be kind') && prompt.includes('ships') ? 'They push water away.' : 'lost the question');
`;

let folder = '';
const before = { ...process.env };

beforeAll(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'edbox agent '));
  const script = path.join(folder, 'agent.js');
  fs.writeFileSync(script, AGENT);
  Object.assign(process.env, { NODE_ENV: 'development', LOCAL_AI: 'command', LOCAL_AI_COMMAND: JSON.stringify(['node', script]) });
});

afterAll(() => {
  process.env = before;
  fs.rmSync(folder, { recursive: true, force: true });
});

it('lets any agent answer through its command', async () => {
  expect(await generateLocal({ systemPrompt: 'Be kind.', prompt: 'Why do ships float?' })).toBe('They push water away.');
  let streamed = '';
  for await (const text of streamLocal({ systemPrompt: 'Be kind.', prompt: 'Why do ships float?' })) streamed += text;
  expect(streamed.trim()).toBe('They push water away.');
});

it('hands over pictures and returns clean JSON', async () => {
  const answer = await generateLocal({ prompt: 'Read it', schema: {}, attachments: [{ mimeType: 'image/png', data: Buffer.from('a boat').toString('base64') }] });
  expect(JSON.parse(answer)).toEqual({ picture: 'a boat' });
});

it('says why the agent failed', async () => {
  await expect(generateLocal({ prompt: 'break' })).rejects.toThrow('not signed in');
});
