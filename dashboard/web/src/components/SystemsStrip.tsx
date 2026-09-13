import type { SystemStatus } from '../lib/types';

/**
 * The honesty bar. Every system the dashboard can reach, how it is reached
 * (typed REST vs. MCP), and whether the numbers behind it are live.
 */
export function SystemsStrip({
  systems,
  selected,
  onToggle,
}: {
  systems: SystemStatus[];
  selected: Set<string>;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {systems.map((system) => {
        const on = selected.has(system.id);
        const live = system.configured;
        return (
          <button
            key={system.id}
            type="button"
            onClick={() => onToggle(system.id)}
            title={`${system.description}\n${system.detail}${system.goodFor ? `\n\nAsk about: ${system.goodFor}` : ''}\n\nClick to ${on ? 'exclude from' : 'include in'} plain-language queries.`}
            className={`group rounded-lg border px-3 py-2.5 text-left transition-all ${
              on
                ? 'border-ink-600 bg-ink-800/80 hover:border-ink-500'
                : 'border-ink-700/60 bg-ink-900/40 opacity-50 hover:opacity-80'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[0.8125rem] font-semibold text-slate-100">{system.label}</span>
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  live ? 'bg-emerald-400 live-dot' : 'bg-slate-600'
                }`}
              />
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span
                className={`chip ${
                  system.kind === 'erp-rest'
                    ? 'border-sky-700/50 bg-sky-500/10 text-sky-300'
                    : 'border-violet-700/50 bg-violet-500/10 text-violet-300'
                }`}
              >
                {system.kind === 'erp-rest' ? 'REST API' : 'MCP'}
              </span>
              {system.latencyMs !== null ? (
                <span className="text-2xs tnum text-slate-500">{system.latencyMs} ms</span>
              ) : null}
            </div>
            <p className="mt-1.5 truncate text-2xs text-slate-500">{live ? system.detail : 'not configured'}</p>
          </button>
        );
      })}
    </div>
  );
}
