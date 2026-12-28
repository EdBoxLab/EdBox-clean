import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const CHOICE = path.resolve('.local', 'ai.json');

export const AGENTS = {
  claude: ['claude', '-p', '--model', 'haiku', '--tools', ''],
  codex: ['codex', 'exec', '--skip-git-repo-check', '--ephemeral', '-'],
  gemini: ['gemini', '--approval-mode', 'plan', '-p', 'Answer the request above.'],
};

export const readChoice = () => {
  if (!fs.existsSync(CHOICE)) return { name: 'claude' };
  const { name, command } = JSON.parse(fs.readFileSync(CHOICE, 'utf8'));
  if (name !== 'claude' && !(Array.isArray(command) && command.length && command.every((part) => typeof part === 'string'))) {
    throw new Error('The saved AI choice is broken. Run: npm run setup -- claude');
  }
  return { name, command };
};

export const saveChoice = (choice) => {
  fs.mkdirSync(path.dirname(CHOICE), { recursive: true });
  fs.writeFileSync(CHOICE, JSON.stringify(choice, null, 2));
};

export const toEnv = ({ name, command }) => name === 'claude'
  ? { LOCAL_AI: 'claude' }
  : { LOCAL_AI: 'command', LOCAL_AI_COMMAND: JSON.stringify(command) };

const quote = (part) => /^[\w.,:/\\=@-]+$/.test(part) ? part : `"${part.replaceAll('"', '\\"')}"`;

export const run = ([program, ...args], input = '', timeout = 120000) => new Promise((resolve) => {
  const { CLAUDECODE: _nested, ...env } = process.env;
  const options = { cwd: os.tmpdir(), env, windowsHide: true };
  const child = process.platform === 'win32'
    ? spawn([program, ...args].map(quote).join(' '), { ...options, shell: true })
    : spawn(program, args, options);
  let output = '';
  let failure = '';
  const timer = setTimeout(() => { failure = 'it took too long'; child.kill(); }, timeout);
  const finish = (isOk) => { clearTimeout(timer); resolve({ isOk, output: output.trim(), failure: failure.trim() }); };
  child.on('error', (error) => { failure = error.message; finish(false); });
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { failure += chunk; });
  child.stdin.on('error', () => undefined);
  child.on('close', (code) => finish(code === 0));
  child.stdin.end(input);
});
