import { Router } from 'express';

import { ask, AskNotConfiguredError, type AskEvent, type AskRequest } from '../mcp/ask.js';

export const askRouter = Router();

function parseBody(body: unknown): AskRequest | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'Body must be a JSON object.' };
  const record = body as Record<string, unknown>;
  const question = typeof record['question'] === 'string' ? record['question'].trim() : '';
  if (!question) return { error: 'A "question" string is required.' };
  if (question.length > 2000) return { error: 'Question is too long (2000 character limit).' };

  const history = Array.isArray(record['history'])
    ? (record['history'] as unknown[])
        .filter((turn): turn is { role: 'user' | 'assistant'; content: string } => {
          if (!turn || typeof turn !== 'object') return false;
          const t = turn as Record<string, unknown>;
          return (t['role'] === 'user' || t['role'] === 'assistant') && typeof t['content'] === 'string';
        })
        .slice(-8)
    : undefined;

  return {
    question,
    business: typeof record['business'] === 'string' ? record['business'] : undefined,
    systems: Array.isArray(record['systems']) ? (record['systems'] as unknown[]).filter((s): s is string => typeof s === 'string') : undefined,
    history,
  };
}

/**
 * Server-sent events. One question can fan out across several systems, so the
 * client sees tool calls and text as they happen rather than waiting for the
 * whole round trip.
 */
askRouter.post('/ask', async (req, res) => {
  const parsed = parseBody(req.body);
  if ('error' in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  // Watch the RESPONSE, not the request: on a POST whose body we have already
  // parsed, the request stream emits 'close' immediately, which would look like
  // a client disconnect on every single call.
  let aborted = false;
  res.on('close', () => {
    if (!res.writableEnded) aborted = true;
  });

  let doneSent = false;
  const send = (event: AskEvent): void => {
    if (res.writableEnded) return;
    if (event.type === 'done') {
      if (doneSent) return;
      doneSent = true;
    }
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  try {
    for await (const event of ask(parsed)) {
      if (aborted) break;
      send(event);
    }
  } catch (err) {
    if (err instanceof AskNotConfiguredError) {
      send({ type: 'error', message: err.message });
    } else {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[ask] failed:', message);
      send({ type: 'error', message: `Query failed: ${message}` });
    }
  } finally {
    send({ type: 'done' });
    if (!res.writableEnded) res.end();
  }
});
