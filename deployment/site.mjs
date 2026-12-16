// The Sites host bundles this module with a tested HTML snapshot as its fallback.
// Always load the same trusted public branch. Never forward request data to GitHub.
const source = 'https://raw.githubusercontent.com/frost9223/skills-build-applications-w-copilot-agent-mode/refs/heads/octofit-live/index.html';
const marker = /<meta name="octofit-revision" content="([a-f0-9]{40})">/;

export function createSite(snapshot, get = fetch) {
  const backup = marker.exec(snapshot)?.[1];
  if (!backup) throw new Error('The bundled release needs a revision');
  return {
    async fetch(request) {
      const path = new URL(request.url).pathname;
      if (path !== '/' && path !== '/index.html') return new Response(null, { status: 404 });
      if (!['GET', 'HEAD'].includes(request.method)) {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      let content = snapshot;
      let revision = backup;
      let servedFrom = 'snapshot';
      try {
        const response = await get(source, {
          redirect: 'error',
          signal: AbortSignal.timeout(4500),
        });
        if (response.ok && Number(response.headers.get('content-length')) <= 1_000_000) {
          const html = await response.text();
          const sha = marker.exec(html.slice(0, 512))?.[1];
          if (sha && html.length < 1_000_000 && html.trimEnd().endsWith('</html>')) {
            content = html;
            revision = sha;
            servedFrom = 'github';
          }
        }
      } catch {
        // A timeout or network failure serves the bundled, known-good copy.
      }
      return new Response(request.method === 'HEAD' ? null : content, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
          'X-Octofit-Revision': revision,
          'X-Octofit-Source': servedFrom,
          'Content-Security-Policy': "connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'",
        },
      });
    },
  };
}
