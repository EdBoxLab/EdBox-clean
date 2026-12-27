import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { signIn } from './local-session.mjs';

const { APP = 'http://localhost:3000', PORT = '9450', OUT = os.tmpdir(), SIGNED_IN } = process.env;
const BROWSER = process.env.STUDIO_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const [name, url, size, ...steps] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'edbox-shoot-'));
const browser = spawn(BROWSER, ['--headless=new', '--no-first-run', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

let target;
for (let i = 0; i < 80 && !target; i++) {
  await wait(250);
  target = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((list) => list.find(({ type }) => type === 'page')).catch(() => null);
}
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => { socket.onopen = resolve; });
const pending = new Map();
let id = 0;
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) pending.get(message.id)?.(message.result);
  if (message.method === 'Runtime.exceptionThrown') console.log('  error:', message.params.exceptionDetails.exception?.description?.slice(0, 300));
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') console.log('  console:', message.params.args.map((arg) => arg.value ?? arg.description).join(' ').slice(0, 300));
};
const send = (method, params = {}) => new Promise((resolve) => { pending.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) console.log('  step failed:', exceptionDetails.exception?.description?.slice(0, 200));
  return result?.value;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 900 });
if (SIGNED_IN) {
  const { value } = await signIn();
  await send('Network.setCookie', { name: 'sb-127-auth-token', value, url: APP });
}
await send('Page.navigate', { url: APP + url });
await wait(4000);
for (const [index, step] of ['0', ...steps].entries()) {
  if (step.startsWith('until:')) {
    const started = Date.now();
    while (Date.now() - started < 200000 && !await run(step.slice(6))) await wait(500);
    console.log(`  waited ${((Date.now() - started) / 1000).toFixed(1)}s`);
  } else {
    const value = await run(/^[.\d]+$/.test(step) ? `(()=>{const t=document.querySelector('main > div')??document.body;scrollTo(0,(t.offsetHeight-innerHeight)*${step})})()` : step);
    if (value !== undefined) console.log(' ', JSON.stringify(value));
  }
  await wait(1700);
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 84 });
  fs.writeFileSync(path.join(OUT, `${name}-${index}.jpg`), Buffer.from(data, 'base64'));
}
console.log(name, 'overflow', await run('document.documentElement.scrollWidth-innerWidth'));
await Promise.race([send('Browser.close'), wait(1500)]);
browser.kill();
try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
process.exit(0);
