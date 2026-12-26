import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';

await mkdir('docs/vendor', { recursive: true });
await build({
  entryPoints: ['docs/src/document-parsers.mjs'],
  outfile: 'docs/vendor/document-parsers.mjs',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'eof',
});
await copyFile('node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'docs/vendor/pdf.worker.min.mjs');
await copyFile('node_modules/pdfjs-dist/LICENSE', 'docs/vendor/PDFJS-LICENSE.txt');
await copyFile('node_modules/fflate/LICENSE', 'docs/vendor/FFLATE-LICENSE.txt');
