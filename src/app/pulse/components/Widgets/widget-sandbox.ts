export type WidgetMessage =
  | { type: 'waiting' }
  | { type: 'ready' }
  | { type: 'rendered' }
  | { type: 'error'; message: string }
  | { type: 'update'; data: Record<string, unknown> };

export interface WidgetRuntime {
  script: string;
  styles: string;
}

const POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval'",
  "style-src 'unsafe-inline'",
  'font-src data:',
  'img-src data: blob:',
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

export const WIDGET_DOCUMENT = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<style>
html, body, #root { height: 100%; margin: 0; }
* { scrollbar-width: none; }
body { background: #ffffff; color: #123f3b; font-family: ui-sans-serif, system-ui, sans-serif; overflow: auto; }
.widget-markdown > * + * { margin-top: .5rem; }
</style>
</head>
<body>
<div id="root"></div>
<script>
addEventListener('message', function boot(event) {
  if (event.source !== parent || event.data.type !== 'boot') return;
  removeEventListener('message', boot);
  for (const [tag, text] of [['style', event.data.runtime.styles], ['script', event.data.runtime.script]]) {
    const element = document.createElement(tag);
    element.textContent = text;
    document.head.append(element);
  }
});
parent.postMessage({ type: 'waiting' }, '*');
</script>
</body>
</html>`;

const loadText = async (path: string) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error('The widget engine could not be loaded.');
  return response.text();
};

let runtime: Promise<WidgetRuntime> | null = null;

export const loadWidgetRuntime = () => {
  runtime ??= Promise.all([loadText('/widget-runtime.js'), loadText('/widget-runtime.css')])
    .then(([script, styles]) => ({ script, styles }))
    .catch((error) => {
      runtime = null;
      throw error;
    });
  return runtime;
};
