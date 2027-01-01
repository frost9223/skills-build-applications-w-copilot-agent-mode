// Relative /api paths go through Vite so the API can remain private in Codespaces.
export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

const REQUEST_TIMEOUT_MS = 15_000;

// Transport failures and server errors do not establish that a write was rejected.
export class SaveUnconfirmedError extends Error {
  constructor() {
    super('Unable to confirm the save. Close this window to refresh the list before entering another.');
  }
}

export async function getJson<T>(path: string): Promise<T> {
  if (import.meta.env.MODE === 'demo') {
    const { demo } = await import('./demo.js');
    return demo.get(path) as T;
  }
  const response = await fetch(`${apiBaseUrl}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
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
    throw new SaveUnconfirmedError();
  });
  if (!response.ok) {
    if (response.status >= 500 || response.status === 408) throw new SaveUnconfirmedError();
    const details = await response.json().catch(() => null);
    throw new Error(details?.error || 'Unable to save. Please try again.');
  }
}
