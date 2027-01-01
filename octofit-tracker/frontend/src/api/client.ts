// Relative /api paths go through Vite so the API can remain private in Codespaces.
export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

const REQUEST_TIMEOUT_MS = 15_000;

export async function getJson<T>(path: string): Promise<T> {
  if (import.meta.env.MODE === 'demo') {
    const { demo } = await import('./demo.js');
    return demo.get(path) as T;
  }
  const response = await fetch(`${apiBaseUrl}${path}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Request failed with ${response.status}`);
  return response.json() as Promise<T>;
}

export async function postJson(path: string, body: unknown) {
  if (import.meta.env.MODE === 'demo') {
    const { demo } = await import('./demo.js');
    return demo.post(path, body);
  }
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  }).catch(() => {
    throw new Error('Unable to confirm the save. Check the list before trying again.');
  });
  if (!response.ok) {
    const details = response.status < 500 ? await response.json().catch(() => null) : null;
    throw new Error(details?.error || 'Unable to save. Please try again.');
  }
}
