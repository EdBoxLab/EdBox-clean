import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.STUDIO_PORT ?? 4400);
const NOTES = path.join(ROOT, 'notes.json');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', mp4: 'video/mp4', glb: 'model/gltf-binary' };
const listeners = new Set();

const readNotes = () => { try { return JSON.parse(fs.readFileSync(NOTES, 'utf8')); } catch { return {}; } };
const meta = (html, name) => html.match(new RegExp(`<meta name="${name}" content="([^"]*)"`))?.[1];

const listFrames = () => fs.readdirSync(path.join(ROOT, 'frames'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name: group }) => ({
    group,
    frames: fs.readdirSync(path.join(ROOT, 'frames', group)).filter((file) => file.endsWith('.html')).sort().map((file) => {
      const full = path.join(ROOT, 'frames', group, file);
      const html = fs.readFileSync(full, 'utf8');
      const [width, height] = (meta(html, 'size') ?? '1280x800').split('x').map(Number);
      const poster = full.replace(/\.html$/, '.jpg');
      return {
        id: `${group}/${file.replace('.html', '')}`,
        title: html.match(/<title>([^<]*)/)?.[1] ?? file,
        idea: meta(html, 'idea') ?? '',
        width, height,
        src: `/frames/${group}/${file}?v=${fs.statSync(full).mtimeMs}`,
        poster: fs.existsSync(poster) ? `/frames/${group}/${path.basename(poster)}?v=${fs.statSync(poster).mtimeMs}` : null,
      };
    }),
  }));

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${PORT}`);
  const json = (data, status = 200) => { response.writeHead(status, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(data)); };

  if (url.pathname === '/api/frames') return json({ groups: listFrames(), notes: readNotes() });
  if (url.pathname === '/api/events') {
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    response.write('\n');
    listeners.add(response);
    return request.on('close', () => listeners.delete(response));
  }
  if (url.pathname === '/api/notes' && request.method === 'POST') {
    if (![`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`].includes(request.headers.origin)) return json({ error: 'Forbidden' }, 403);
    let body = '';
    for await (const chunk of request) body += chunk;
    const { id, ...note } = JSON.parse(body);
    fs.writeFileSync(NOTES, JSON.stringify({ ...readNotes(), [String(id)]: note }, null, 2));
    return json({ ok: true });
  }

  const file = path.resolve(ROOT, `.${decodeURIComponent(url.pathname === '/' ? '/canvas.html' : url.pathname)}`);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return json({ error: 'Not found' }, 404);
  response.writeHead(200, { 'Content-Type': TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream', 'Cache-Control': url.searchParams.has('v') ? 'max-age=31536000' : 'no-cache' });
  fs.createReadStream(file).pipe(response);
});

let timer;
fs.watch(path.join(ROOT, 'frames'), { recursive: true }, (_event, file) => {
  if (!file?.endsWith('.html')) return;
  clearTimeout(timer);
  timer = setTimeout(() => listeners.forEach((listener) => listener.write('data: changed\n\n')), 250);
});

server.listen(PORT, '127.0.0.1', () => console.log(`EdBox studio: http://localhost:${PORT}`));
