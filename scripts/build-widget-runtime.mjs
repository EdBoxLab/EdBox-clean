import { build } from 'esbuild';

await build({
  entryPoints: { 'widget-runtime': 'src/app/pulse/components/Widgets/runtime/index.js' },
  outdir: 'public',
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  legalComments: 'none',
  jsx: 'transform',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.woff2': 'dataurl', '.woff': 'empty', '.ttf': 'empty' },
});
