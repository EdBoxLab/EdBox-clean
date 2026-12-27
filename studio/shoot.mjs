import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const STUDIO = 'http://127.0.0.1:4400';
const BROWSER = process.env.STUDIO_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = process.env.STUDIO_PORT ?? '9444';
const [filter = '', ...steps] = process.argv.slice(2);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'edbox-studio-'));
const browser = spawn(BROWSER, ['--headless=new', '--no-first-run', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

let target;
for (let i = 0; i < 60 && !target; i++) {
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
  if (message.method === 'Runtime.exceptionThrown') console.log('  error:', message.params.exceptionDetails.exception?.description?.slice(0, 200));
};
const send = (method, params = {}) => new Promise((resolve) => { pending.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })); });

await send('Page.enable');
await send('Runtime.enable');
const { groups } = await fetch(`${STUDIO}/api/frames`).then((r) => r.json());
for (const frame of groups.flatMap((group) => group.frames).filter((frame) => frame.id.includes(filter))) {
  await send('Emulation.setDeviceMetricsOverride', { width: frame.width, height: frame.height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: STUDIO + frame.src });
  await wait(3200);
  const save = async (file) => {
    const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 84 });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
  };
  await save(path.join(ROOT, 'frames', `${frame.id}.jpg`));
  for (const [index, step] of steps.entries()) {
    await send('Runtime.evaluate', { expression: step, awaitPromise: true });
    await wait(2200);
    await save(path.join(process.env.STUDIO_SHOTS ?? os.tmpdir(), `${path.basename(frame.id)}-${index + 1}.jpg`));
  }
  console.log('shot', frame.id);
}
await send('Browser.close');
await wait(600);
try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
process.exit(0);
