import type { AuthConfig } from './config.js';

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

interface RequestOptions {
  baseUrl: string;
  path: string;
  query?: Record<string, string>;
  auth: AuthConfig;
  timeoutMs: number;
  /** Total attempts, including the first. Only 429/5xx/network errors retry. */
  attempts?: number;
}

function applyAuth(url: URL, headers: Record<string, string>, auth: AuthConfig): void {
  switch (auth.type) {
    case 'bearer':
      if (auth.token) headers['Authorization'] = `Bearer ${auth.token}`;
      break;
    case 'basic':
      if (auth.username) {
        const encoded = Buffer.from(`${auth.username}:${auth.password ?? ''}`).toString('base64');
        headers['Authorization'] = `Basic ${encoded}`;
      }
      break;
    case 'header':
      if (auth.apiKey) headers[auth.headerName || 'X-API-Key'] = auth.apiKey;
      break;
    case 'query':
      if (auth.apiKey) url.searchParams.set(auth.queryParam || 'api_key', auth.apiKey);
      break;
    case 'none':
      break;
  }
}

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * One place for every outbound ERP call: URL assembly, auth, timeout, and
 * bounded exponential backoff. An ERP under load should slow the dashboard
 * down, never hang it.
 */
export async function getJson<T = unknown>(options: RequestOptions): Promise<T> {
  const attempts = options.attempts ?? 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const url = new URL(options.path.replace(/^\//, ''), options.baseUrl.replace(/\/?$/, '/'));
    for (const [k, v] of Object.entries(options.query ?? {})) url.searchParams.set(k, v);

    const headers: Record<string, string> = { Accept: 'application/json' };
    applyAuth(url, headers, options.auth);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);

    try {
      const res = await fetch(url, { headers, signal: controller.signal });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        const error = new HttpError(`${res.status} ${res.statusText} from ${url.pathname}`, res.status, body.slice(0, 400));
        if (RETRYABLE_STATUS.has(res.status) && attempt < attempts) {
          lastError = error;
          await sleep(2 ** attempt * 250);
          continue;
        }
        throw error;
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      const retryable = !(err instanceof HttpError) && attempt < attempts;
      if (!retryable) throw err;
      await sleep(2 ** attempt * 250);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
