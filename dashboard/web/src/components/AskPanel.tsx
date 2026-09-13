import { useCallback, useEffect, useRef, useState } from 'react';

import { askStream } from '../lib/api';
import type { AskEvent, SystemStatus } from '../lib/types';
import { Panel } from './ui';

interface ToolTrace {
  system: string;
  tool: string;
  ok: boolean | null;
  preview?: string;
}

interface Turn {
  role: 'user' | 'assistant';
  content: string;
  traces?: ToolTrace[];
  error?: string;
  usage?: { inputTokens: number; outputTokens: number; iterations: number };
}

const SUGGESTIONS = [
  'What is behind schedule right now, and which customers do I need to call today?',
  'Compare month-to-date revenue across all three businesses and tell me which is off pace.',
  'Who owes us the most money past 30 days, and what should I chase first?',
  'What do I need to order this week to avoid running a job short?',
  'Where is the shop floor bottlenecked, and what would clear it?',
];

const SYSTEM_COLORS: Record<string, string> = {
  erp: 'border-sky-700/50 bg-sky-500/10 text-sky-300',
  mcp: 'border-violet-700/50 bg-violet-500/10 text-violet-300',
};

function systemChipClass(system: string, known: Set<string>): string {
  if (system === 'erp') return SYSTEM_COLORS['erp']!;
  if (known.has(system)) return 'border-violet-700/50 bg-violet-500/10 text-violet-300';
  return 'border-ink-600 bg-ink-800 text-slate-400';
}

/** Very small markdown subset: bold, inline code, bullets. Enough for answers, no dependency. */
function renderAnswer(text: string): JSX.Element[] {
  return text.split('\n').map((line, index) => {
    const bullet = /^\s*[-*•]\s+/.test(line);
    const body = bullet ? line.replace(/^\s*[-*•]\s+/, '') : line;
    const parts = body.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);

    const rendered = parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold text-slate-100">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={i} className="rounded bg-ink-800 px-1 py-0.5 font-mono text-2xs text-sky-300">
            {part.slice(1, -1)}
          </code>
        );
      }
      return <span key={i}>{part}</span>;
    });

    if (!body.trim()) return <div key={index} className="h-2" />;
    if (bullet) {
      return (
        <div key={index} className="flex gap-2 pl-1">
          <span className="select-none text-slate-600">•</span>
          <span>{rendered}</span>
        </div>
      );
    }
    return <p key={index}>{rendered}</p>;
  });
}

export function AskPanel({
  business,
  businessLabel,
  systems,
  selected,
  enabled,
  model,
}: {
  business: string;
  businessLabel: string;
  systems: SystemStatus[];
  selected: Set<string>;
  enabled: boolean;
  model: string;
}) {
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const mcpIds = new Set(systems.filter((s) => s.kind === 'mcp').map((s) => s.id));
  const liveSystems = systems.filter((s) => s.configured && selected.has(s.id));

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [turns, streaming]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming) return;

      const history = turns
        .filter((turn) => !turn.error)
        .slice(-6)
        .map((turn) => ({ role: turn.role, content: turn.content }));

      setQuestion('');
      setTurns((prev) => [...prev, { role: 'user', content: trimmed }, { role: 'assistant', content: '', traces: [] }]);
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const patchLast = (update: (turn: Turn) => Turn): void => {
        setTurns((prev) => {
          const next = prev.slice();
          const last = next[next.length - 1];
          if (last) next[next.length - 1] = update(last);
          return next;
        });
      };

      const onEvent = (event: AskEvent): void => {
        switch (event.type) {
          case 'text':
            patchLast((turn) => ({ ...turn, content: turn.content + event.text }));
            break;
          case 'tool_call':
            patchLast((turn) => ({
              ...turn,
              traces: [...(turn.traces ?? []), { system: event.system, tool: event.tool, ok: null }],
            }));
            break;
          case 'tool_result':
            patchLast((turn) => {
              const traces = (turn.traces ?? []).slice();
              // Settle the most recent pending call for this tool; fall back to
              // any pending call if the result could not be traced to one.
              let index = -1;
              for (let i = traces.length - 1; i >= 0; i -= 1) {
                if (traces[i]!.ok === null && traces[i]!.tool === event.tool) {
                  index = i;
                  break;
                }
              }
              if (index === -1) index = traces.findIndex((trace) => trace.ok === null);
              if (index !== -1) {
                traces[index] = { ...traces[index]!, ok: event.ok, preview: event.preview };
              }
              return { ...turn, traces };
            });
            break;
          case 'usage':
            patchLast((turn) => ({ ...turn, usage: event }));
            break;
          case 'error':
            patchLast((turn) => ({ ...turn, error: event.message }));
            break;
          default:
            break;
        }
      };

      try {
        await askStream({
          question: trimmed,
          business,
          systems: [...selected],
          history,
          signal: controller.signal,
          onEvent,
        });
      } catch (err) {
        if (!controller.signal.aborted) {
          patchLast((turn) => ({ ...turn, error: err instanceof Error ? err.message : String(err) }));
        }
      } finally {
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [business, selected, streaming, turns],
  );

  return (
    <Panel
      title="Ask anything"
      subtitle={
        enabled
          ? `Plain language across ${liveSystems.length} connected system${liveSystems.length === 1 ? '' : 's'} · scoped to ${businessLabel}`
          : 'Set ANTHROPIC_API_KEY in dashboard/.env to enable'
      }
      actions={
        <>
          {turns.length > 0 ? (
            <button
              type="button"
              onClick={() => setTurns([])}
              className="rounded-md border border-ink-600 px-2 py-1 text-2xs text-slate-400 transition-colors hover:border-ink-500 hover:text-slate-200"
            >
              Clear
            </button>
          ) : null}
          <span className="chip border-ink-600 bg-ink-800 font-mono text-slate-400">{model}</span>
        </>
      }
      className="min-h-[32rem] xl:h-[calc(100vh-2.5rem)]"
    >
      <div className="flex h-full min-h-0 flex-col">
        <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {turns.length === 0 ? (
            <div className="space-y-3">
              <p className="text-[0.8125rem] leading-relaxed text-slate-400">
                Ask in your own words. Order, inventory, AR and production questions go straight to the ERP over REST.
                Anything living in another system is answered through its MCP server, and every call it makes is listed
                under the answer.
              </p>
              <div className="space-y-1.5">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={!enabled}
                    onClick={() => void run(suggestion)}
                    className="block w-full rounded-lg border border-ink-700/70 bg-ink-850/60 px-3 py-2 text-left text-[0.8125rem] text-slate-300 transition-colors enabled:hover:border-ink-600 enabled:hover:bg-ink-800 enabled:hover:text-slate-100 disabled:opacity-40"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            turns.map((turn, index) =>
              turn.role === 'user' ? (
                <div key={index} className="flex justify-end">
                  <p className="max-w-[85%] rounded-xl rounded-br-sm bg-sky-500/15 px-3 py-2 text-[0.8125rem] text-sky-100">
                    {turn.content}
                  </p>
                </div>
              ) : (
                <div key={index} className="space-y-2">
                  {turn.traces && turn.traces.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {turn.traces.map((trace, i) => (
                        <span
                          key={i}
                          title={trace.preview}
                          className={`chip ${systemChipClass(trace.system, mcpIds)} ${trace.ok === null ? 'opacity-60' : ''}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              trace.ok === null ? 'bg-slate-400 live-dot' : trace.ok ? 'bg-emerald-400' : 'bg-rose-400'
                            }`}
                          />
                          <span className="font-mono">{trace.tool}</span>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {turn.content ? (
                    <div className="space-y-1.5 text-[0.875rem] leading-relaxed text-slate-300">
                      {renderAnswer(turn.content)}
                    </div>
                  ) : !turn.error && streaming && index === turns.length - 1 ? (
                    <p className="text-[0.8125rem] text-slate-500">Querying systems…</p>
                  ) : null}

                  {turn.error ? (
                    <p className="rounded-lg border border-rose-800/50 bg-rose-950/40 px-3 py-2 text-[0.8125rem] text-rose-300">
                      {turn.error}
                    </p>
                  ) : null}

                  {turn.usage ? (
                    <p className="tnum text-2xs text-slate-600">
                      {turn.usage.iterations} round{turn.usage.iterations === 1 ? '' : 's'} ·{' '}
                      {turn.usage.inputTokens.toLocaleString()} in / {turn.usage.outputTokens.toLocaleString()} out
                    </p>
                  ) : null}
                </div>
              ),
            )
          )}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(question);
          }}
          className="border-t border-ink-700/70 p-3"
        >
          <div className="flex items-end gap-2">
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void run(question);
                }
              }}
              rows={2}
              disabled={!enabled}
              placeholder={enabled ? `Ask about ${businessLabel}…` : 'Disabled — no ANTHROPIC_API_KEY'}
              className="min-h-[2.75rem] flex-1 resize-none rounded-lg border border-ink-600 bg-ink-950/80 px-3 py-2 text-[0.875rem] text-slate-200 placeholder:text-slate-600 focus:border-sky-600/70 focus:outline-none focus:ring-1 focus:ring-sky-600/40 disabled:opacity-50"
            />
            {streaming ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="h-[2.75rem] rounded-lg border border-rose-700/60 bg-rose-950/40 px-4 text-[0.8125rem] font-medium text-rose-300 transition-colors hover:bg-rose-900/40"
              >
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={!enabled || !question.trim()}
                className="h-[2.75rem] rounded-lg bg-sky-600 px-4 text-[0.8125rem] font-semibold text-white transition-colors hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-ink-700 disabled:text-slate-500"
              >
                Ask
              </button>
            )}
          </div>
          <p className="mt-1.5 text-2xs text-slate-600">
            Enter to send, Shift+Enter for a new line. Read-only: nothing here can write back to a system.
          </p>
        </form>
      </div>
    </Panel>
  );
}
