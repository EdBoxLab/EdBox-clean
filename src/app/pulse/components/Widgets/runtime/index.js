import '@tailwindcss/browser';
import 'katex/dist/katex.min.css';
import { transform } from '@babel/standalone';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import * as Recharts from 'recharts';
import * as FramerMotion from 'framer-motion';
import * as Lucide from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

const h = React.createElement;
const send = (message) => parent.postMessage(message, '*');
const fail = (error) => send({ type: 'error', message: String(error?.message ?? error) });

const Markdown = (props) => h('div', { className: 'widget-markdown' },
  h(ReactMarkdown, { remarkPlugins: [remarkGfm, remarkMath], rehypePlugins: [rehypeKatex], ...props }));

const Latex = ({ children, block = false, className = '' }) => {
  const text = String(children);
  const fence = block ? '$$' : '$';
  return h('span', { className }, h(ReactMarkdown, {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    components: { p: ({ node, ...props }) => h('span', props) },
  }, text.trim().startsWith('$') ? text : fence + text + fence));
};

const pick = (library, keep = () => true) => Object.fromEntries(
  Object.entries(library).filter(([name]) => name !== 'default' && !(name in globalThis) && keep(name)));

const scope = {
  ...pick(Lucide),
  ...pick(Recharts),
  ...pick(FramerMotion),
  ...pick(React, (name) => /^[a-z]/.test(name) || name === 'Fragment'),
  React, Lucide, LucideIcons: Lucide, Recharts, FramerMotion,
  ReactMarkdown, remarkGfm, remarkMath, rehypeKatex, Markdown, Latex,
  MarkdownTools: { ReactMarkdown, remarkGfm, remarkMath, rehypeKatex, Markdown, Latex },
};

class Boundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { fail(error); }
  render() { return this.state.failed ? null : this.props.children; }
}

const toBody = (source) => {
  const code = source
    .replace(/^\s*import\s[\s\S]*?from\s*['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*import\s*['"][^'"]+['"];?\s*$/gm, '')
    .trim();
  if (/^\s*export\s+default\s+/m.test(code)) {
    return code.replace(/^\s*export\s+default\s+/m, 'return ').replace(/^\s*export\s+/gm, '');
  }
  return /^(const|let|var|function|class|return|export)\b/.test(code)
    ? code.replace(/^\s*export\s+/gm, '')
    : 'return ' + code;
};

const compile = (source) => {
  const build = (code) => transform('(function () {' + toBody(code) + '\n})()', {
    presets: ['react'],
    filename: 'widget.js',
  }).code;

  let compiled;
  try {
    compiled = build(source);
  } catch (error) {
    if (!String(error.message).includes('Unicode escape sequence')) throw error;
    compiled = build(source.replace(/\\u(?![0-9a-fA-F]{4})/g, '\\\\u'));
  }

  const component = new Function('scope', 'with (scope) { return ' + compiled + ' }')(scope);
  if (typeof component !== 'function') throw new Error('The widget did not return a component');
  return component;
};

const root = createRoot(document.getElementById('root'));
const onUpdate = (data) => {
  try { send({ type: 'update', data: JSON.parse(JSON.stringify(data ?? {})) }); } catch (error) { fail(error); }
};

let current = { code: null, component: null, version: 0 };
const Rendered = ({ children }) => {
  React.useEffect(() => send({ type: 'rendered' }), []);
  return children;
};

addEventListener('error', (event) => fail(event.error ?? event.message));
addEventListener('unhandledrejection', (event) => fail(event.reason));
addEventListener('message', (event) => {
  if (event.source !== parent || event.data?.type !== 'render') return;
  const { code, data } = event.data;
  try {
    if (code !== current.code) current = { code, component: compile(code), version: current.version + 1 };
    root.render(h(Boundary, { key: current.version },
      h(Rendered, null, h(current.component, { ...data, data, onUpdate }))));
  } catch (error) {
    fail(error);
  }
});

send({ type: 'ready' });
