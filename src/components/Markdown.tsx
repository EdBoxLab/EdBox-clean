'use client';

import { useEffect, useId, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

const Diagram = ({ chart }: { chart: string }) => {
  const id = useId().replace(/\W/g, '');
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    import('mermaid')
      .then(({ default: mermaid }) => {
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', suppressErrorRendering: true });
        return mermaid.render(`diagram${id}`, chart);
      })
      .then((result) => isCurrent && setSvg(result.svg))
      .catch(() => isCurrent && setFailed(true));
    return () => { isCurrent = false; };
  }, [chart, id]);

  if (failed) return <pre className="overflow-x-auto rounded-xl bg-muted p-4 text-sm">{chart}</pre>;
  return <div className="my-6 flex min-h-24 justify-center overflow-x-auto rounded-xl border border-border bg-white p-5" dangerouslySetInnerHTML={{ __html: svg ?? '' }} />;
};

export const Markdown = ({ children, className = '' }: { children: string; className?: string }) => (
  <div className={`prose prose-slate max-w-none prose-headings:font-semibold prose-headings:tracking-tight prose-a:text-primary prose-code:rounded prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:font-medium prose-code:before:content-none prose-code:after:content-none prose-pre:rounded-xl prose-pre:bg-[#0f172a] [&_pre_code]:bg-transparent [&_pre_code]:p-0 ${className}`}>
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        pre: ({ node, children: content, ...props }) => {
          const code = node?.children[0];
          const isDiagram = code?.type === 'element' && String(code.properties.className).includes('language-mermaid');
          const text = isDiagram && code.children[0]?.type === 'text' ? code.children[0].value.trim() : null;
          return text ? <Diagram chart={text} /> : <pre {...props}>{content}</pre>;
        },
        table: ({ node: _node, ...props }) => <div className="overflow-x-auto"><table {...props} /></div>,
      }}
    >
      {children}
    </ReactMarkdown>
  </div>
);
