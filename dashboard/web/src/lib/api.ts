import type { AskEvent, Business, Overview, SystemsResponse, WorkOrdersResponse } from './types';

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${res.status} ${res.statusText}${body ? ` — ${body.slice(0, 200)}` : ''}`);
  }
  return (await res.json()) as T;
}

const scope = (business: string): string => (business === 'all' ? '' : `?business=${encodeURIComponent(business)}`);

export const api = {
  businesses: () => getJson<{ businesses: Business[] }>('/api/businesses'),
  systems: () => getJson<SystemsResponse>('/api/systems'),
  overview: (business: string) => getJson<Overview>(`/api/overview${scope(business)}`),
  workOrders: (business: string) => getJson<WorkOrdersResponse>(`/api/work-orders${scope(business)}`),
  refresh: () => fetch('/api/refresh', { method: 'POST' }),
};

export interface AskOptions {
  question: string;
  business: string;
  systems?: string[];
  history?: { role: 'user' | 'assistant'; content: string }[];
  signal?: AbortSignal;
  onEvent: (event: AskEvent) => void;
}

/**
 * Reads the SSE stream from POST /api/ask. EventSource cannot POST, so this
 * parses the `data:` frames off the fetch body directly.
 */
export async function askStream({ question, business, systems, history, signal, onEvent }: AskOptions): Promise<void> {
  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ question, business, systems, history }),
    signal,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: `${res.status} ${res.statusText}` }));
    onEvent({ type: 'error', message: (body as { error?: string }).error ?? 'Request failed' });
    onEvent({ type: 'done' });
    return;
  }

  if (!res.body) {
    onEvent({ type: 'error', message: 'Streaming is not supported by this browser.' });
    onEvent({ type: 'done' });
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // Frames are separated by a blank line; a partial frame stays buffered.
    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const frame = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const payload = frame
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim())
        .join('');
      if (payload) {
        try {
          onEvent(JSON.parse(payload) as AskEvent);
        } catch {
          // A malformed frame should not kill the stream.
        }
      }
      boundary = buffer.indexOf('\n\n');
    }
  }
}
