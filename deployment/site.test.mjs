import { createHash } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSite } from './site.mjs';

const html = char => '<html><meta name="octofit-revision" content="' + char.repeat(40) + '"></html>';
const url = 'https://demo.example/';
test('the host reads only the published app and keeps request details private', async () => {
  const site = createSite(html('a'), async (source, options) => {
    assert.equal(source, 'https://raw.githubusercontent.com/frost9223/skills-build-applications-w-copilot-agent-mode/refs/heads/octofit-live/index.html');
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers['User-Agent'], 'OctoFit-Tracker');
    assert.equal(options.headers.Cookie, undefined);
    return new Response(html('b'));
  });
  const response = await site.fetch(new Request(url + '?name=Sample', { headers: { Cookie: 'test=1' } }));
  assert.equal(await response.text(), html('b'));
  assert.equal(response.headers.get('X-Octofit-Source'), 'github');
  assert.equal(response.headers.get('X-Octofit-Sha256'), createHash('sha256').update(html('b')).digest('hex'));
  assert.equal(response.headers.get('X-Octofit-Revision'), 'b'.repeat(40));
  assert.equal((await site.fetch(new Request(url, { method: 'HEAD' }))).body, null);
});

test('redirected, missing, truncated and unavailable releases fall back to the snapshot', async () => {
  for (const upstream of [
    () => Response.redirect('https://example.com/', 302),
    () => new Response('missing', { status: 404 }),
    () => new Response(html('b').slice(0, -6)),
    () => new Response('<html>unrecognized</html>'),
    () => { throw new Error('offline'); },
  ]) {
    const response = await createSite(html('a'), upstream).fetch(new Request(url));
    assert.equal(await response.text(), html('a'));
    assert.equal(response.headers.get('X-Octofit-Source'), 'snapshot');
  }
});

test('no API calls or writes reach upstream', async () => {
  let contacted = false;
  const site = createSite(html('a'), () => { contacted = true; });
  assert.equal((await site.fetch(new Request(url + 'api/teams'))).status, 404);
  assert.equal((await site.fetch(new Request(url, { method: 'POST' }))).status, 405);
  assert.equal(contacted, false);
});
