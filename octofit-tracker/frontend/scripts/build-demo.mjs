import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const revision = process.env.GITHUB_SHA ?? 'local';
assert.match(revision, /^(local|[a-f0-9]{40})$/);

// One atomic release. A visitor can never mix two builds of HTML, JS and CSS.
await build({
  mode: 'demo',
  publicDir: false,
  build: { outDir: 'dist-demo' },
  plugins: [
    {
      name: 'octofit-revision',
      transformIndexHtml: () => [{
        tag: 'meta', attrs: { name: 'octofit-revision', content: revision }, injectTo: 'head-prepend',
      }],
    },
    viteSingleFile(),
  ],
});

assert.deepEqual(await readdir('dist-demo'), ['index.html']);
const html = await readFile('dist-demo/index.html', 'utf8');
assert.ok(Buffer.byteLength(html) < 1_000_000, 'Demo exceeds release size limit');
assert.ok(html.includes('Robocats comeback') && html.includes('Reset demo'));
assert.doesNotMatch(html, /<script\b[^>]*\bsrc=|<link\b[^>]*\bhref="(?!data:)/i);
