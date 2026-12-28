import fs from 'fs';
import path from 'path';
import { AGENTS, readChoice, run, saveChoice } from './ai.mjs';

const WINDOWS = process.platform === 'win32';
const PLATFORMS = ['win32-x64', 'linux-x64', 'darwin-arm64'];
const [name, ...custom] = process.argv.slice(2);

const isAtLeast = (version, [major, minor]) => {
  const [a, b] = version.split('.').map(Number);
  return a > major || (a === major && b >= minor);
};

const hasPostgres = () => {
  const root = path.join(process.env.ProgramFiles ?? '', 'PostgreSQL');
  return fs.existsSync(root) && fs.readdirSync(root).some((version) => fs.existsSync(path.join(root, version, 'bin', 'libpq.dll')));
};

const choose = () => {
  if (!name) return readChoice();
  if (name === 'claude') return { name };
  if (name === 'app') return { name, command: [process.execPath, path.resolve('scripts/app.mjs'), 'ask'] };
  if (name === 'custom') return { name, command: custom };
  return { name, command: AGENTS[name] };
};

const checkGo = async () => {
  const { output } = await run(['go', 'version']);
  const version = output.match(/go(\d+\.\d+)/)?.[1];
  return !!version && isAtLeast(version, [1, 25]);
};

const checkAI = async ({ name: agent, command }) => {
  if (agent === 'app') return '';
  const { isOk, output, failure } = await run(agent === 'claude' ? AGENTS.claude : command, 'Reply with the single word READY and nothing else.');
  return isOk && /ready/i.test(output) ? '' : failure || output || 'no answer';
};

const main = async () => {
  if (name && name !== 'app' && !AGENTS[name] && !(name === 'custom' && custom.length)) {
    throw new Error('Choose an AI: npm run setup -- app | claude | codex | gemini | custom <command that reads a prompt from stdin and prints the answer>');
  }
  const choice = choose();
  console.log('Checking this computer and its AI...\n');
  const [hasGo, problem] = await Promise.all([checkGo(), checkAI(choice)]);

  const checks = [
    [PLATFORMS.includes(`${process.platform}-${process.arch}`), 'This computer is supported', `EdBox runs on 64-bit Windows, 64-bit Intel or AMD Linux, and Apple silicon Macs. This is ${process.platform}-${process.arch}.`],
    [isAtLeast(process.versions.node, [22, 0]), 'Node.js 22 or newer', 'Install it from https://nodejs.org'],
    [hasGo, 'Go 1.25 or newer', 'Install it from https://go.dev/dl, then open a new terminal'],
    ...(WINDOWS ? [[hasPostgres(), 'PostgreSQL (only one file from it is used)', 'Install it from https://www.postgresql.org/download/windows/. It does not need to be running']] : []),
    [fs.existsSync('node_modules/next'), 'EdBox’s packages', 'Run: npm install'],
    [!problem, choice.name === 'app' ? 'Your AI app will answer' : `${choice.name} answers`, `${problem.slice(0, 400)}\n    Sign in to ${choice.name} by opening it once, then run this again`],
  ];
  checks.forEach(([isOk, label, fix]) => console.log(isOk ? `  OK    ${label}` : `  FIX   ${label}\n    ${fix}`));

  if (!checks.every(([isOk]) => isOk)) {
    console.log('\nNot ready yet. Fix the lines marked FIX and run this again.');
    process.exit(1);
  }
  saveChoice(choice);
  console.log(`\nReady. ${choice.name === 'app' ? 'Your AI app' : choice.name} is now the AI inside EdBox. Start it with: npm run local`);
  if (choice.name === 'app') console.log('Then the app gets each question with: node scripts/app.mjs next');
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
