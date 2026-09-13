import { count, daysPast, money, moneyCompact, STATUS_LABELS, STATUS_STYLES } from '../lib/format';
import type { InventoryItem, Invoice, Overview, SalesOrder } from '../lib/types';
import { Bar, Empty, Panel } from './ui';

type NameOf = (businessId: string) => string;

function BusinessTag({ id, nameOf, show }: { id: string; nameOf: NameOf; show: boolean }) {
  if (!show) return null;
  return <span className="ml-2 rounded bg-ink-700/70 px-1.5 py-0.5 text-2xs text-slate-400">{nameOf(id)}</span>;
}

export function LateOrdersPanel({
  orders,
  nameOf,
  showBusiness,
}: {
  orders: SalesOrder[];
  nameOf: NameOf;
  showBusiness: boolean;
}) {
  return (
    <Panel
      title="Past promise date"
      subtitle="Live orders whose promise date has already gone by, worst first"
      actions={
        <span className={`chip ${orders.length === 0 ? 'border-emerald-600/50 bg-emerald-500/10 text-emerald-300' : 'border-rose-600/50 bg-rose-500/10 text-rose-300'}`}>
          {orders.length === 0 ? 'all clear' : `${orders.length} late`}
        </span>
      }
    >
      {orders.length === 0 ? (
        <Empty>Nothing is past its promise date. Ship it and keep it that way.</Empty>
      ) : (
        <div className="max-h-[19rem] overflow-y-auto">
          <table className="w-full border-collapse">
            <thead className="sticky top-0 z-10 bg-ink-900/95 backdrop-blur">
              <tr className="border-b border-ink-700/70">
                <th className="th">Order</th>
                <th className="th">Customer</th>
                <th className="th">Stage</th>
                <th className="th text-right">Late</th>
                <th className="th text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const late = daysPast(order.promisedAt);
                return (
                  <tr key={`${order.business}-${order.id}`} className="row-hover border-b border-ink-800/70 last:border-0">
                    <td className="td whitespace-nowrap font-mono text-2xs text-slate-400">
                      {order.id}
                      {order.rush ? <span className="ml-1.5 rounded bg-rose-500/15 px-1 text-2xs text-rose-300">RUSH</span> : null}
                    </td>
                    <td className="td max-w-[14rem] truncate">
                      {order.customer}
                      <BusinessTag id={order.business} nameOf={nameOf} show={showBusiness} />
                    </td>
                    <td className="td">
                      <span className={`chip ${STATUS_STYLES[order.status] ?? ''}`}>
                        {order.stage ?? STATUS_LABELS[order.status] ?? order.status}
                      </span>
                    </td>
                    <td className={`td tnum text-right font-semibold ${late > 7 ? 'text-rose-300' : 'text-amber-300'}`}>
                      {late}d
                    </td>
                    <td className="td tnum text-right text-slate-200">{money(order.total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

export function StockPanel({
  items,
  nameOf,
  showBusiness,
}: {
  items: InventoryItem[];
  nameOf: NameOf;
  showBusiness: boolean;
}) {
  const replenish = items.reduce(
    (total, item) => total + Math.max(0, item.reorderPoint - (item.onHand - item.committed)) * item.unitCost,
    0,
  );

  return (
    <Panel
      title="Buy list"
      subtitle="At or below reorder point, by how short it is"
      actions={<span className="chip border-ink-600 bg-ink-800 text-slate-300">{moneyCompact(replenish)} to replenish</span>}
    >
      {items.length === 0 ? (
        <Empty>Every SKU is above its reorder point.</Empty>
      ) : (
        <div className="max-h-[19rem] overflow-y-auto">
          <table className="w-full border-collapse">
            <thead className="sticky top-0 z-10 bg-ink-900/95 backdrop-blur">
              <tr className="border-b border-ink-700/70">
                <th className="th">SKU</th>
                <th className="th">Item</th>
                <th className="th text-right">Avail</th>
                <th className="th text-right">Reorder</th>
                <th className="th text-right">Short</th>
                <th className="th text-right">Lead</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const available = item.onHand - item.committed;
                const short = Math.max(0, item.reorderPoint - available);
                return (
                  <tr key={`${item.business}-${item.sku}`} className="row-hover border-b border-ink-800/70 last:border-0">
                    <td className="td whitespace-nowrap font-mono text-2xs text-slate-400">{item.sku}</td>
                    <td className="td max-w-[15rem] truncate">
                      {item.name}
                      <BusinessTag id={item.business} nameOf={nameOf} show={showBusiness} />
                    </td>
                    <td className={`td tnum text-right ${available <= 0 ? 'font-semibold text-rose-300' : 'text-slate-200'}`}>
                      {count(available)}
                    </td>
                    <td className="td tnum text-right text-slate-500">{count(item.reorderPoint)}</td>
                    <td className="td tnum text-right font-semibold text-amber-300">{short > 0 ? count(short) : '—'}</td>
                    <td className="td tnum text-right text-slate-500">{item.leadTimeDays === null ? '—' : `${item.leadTimeDays}d`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

export function ArPanel({
  aging,
  invoices,
  nameOf,
  showBusiness,
}: {
  aging: Overview['arAging'];
  invoices: Invoice[];
  nameOf: NameOf;
  showBusiness: boolean;
}) {
  const max = Math.max(...aging.map((b) => b.amount), 1);
  const total = aging.reduce((t, b) => t + b.amount, 0);

  return (
    <Panel
      title="Receivables"
      subtitle="Aging by days past due, then the biggest overdue balances"
      actions={<span className="chip border-ink-600 bg-ink-800 text-slate-300">{moneyCompact(total)} open</span>}
    >
      <div className="space-y-2.5 px-4 py-3">
        {aging.map((bucket) => (
          <div key={bucket.label}>
            <div className="mb-1 flex items-baseline justify-between text-2xs">
              <span className="text-slate-400">
                {bucket.label === 'Current' ? 'Current' : `${bucket.label} days`}
                <span className="ml-1.5 text-slate-600">({bucket.count})</span>
              </span>
              <span className="tnum text-slate-300">{money(bucket.amount)}</span>
            </div>
            <Bar
              value={bucket.amount}
              max={max}
              tone={bucket.label === 'Current' ? 'emerald' : bucket.label === '90+' ? 'rose' : bucket.label === '61–90' ? 'amber' : 'sky'}
            />
          </div>
        ))}
      </div>

      {invoices.length > 0 ? (
        <div className="max-h-40 overflow-y-auto border-t border-ink-700/70">
          <table className="w-full border-collapse">
            <tbody>
              {invoices.map((invoice) => (
                <tr key={`${invoice.business}-${invoice.id}`} className="row-hover border-b border-ink-800/70 last:border-0">
                  <td className="td whitespace-nowrap font-mono text-2xs text-slate-400">{invoice.id}</td>
                  <td className="td max-w-[12rem] truncate">
                    {invoice.customer}
                    <BusinessTag id={invoice.business} nameOf={nameOf} show={showBusiness} />
                  </td>
                  <td className="td tnum whitespace-nowrap text-right text-2xs text-amber-300">
                    {daysPast(invoice.dueAt)}d past due
                  </td>
                  <td className="td tnum text-right font-semibold text-slate-100">{money(invoice.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Panel>
  );
}

export function StagePanel({ stages }: { stages: Overview['stageLoad'] }) {
  const max = Math.max(...stages.map((s) => s.units), 1);
  const totalUnits = stages.reduce((t, s) => t + s.units, 0);

  return (
    <Panel
      title="Shop floor"
      subtitle="Work-order units by production stage"
      actions={<span className="chip border-ink-600 bg-ink-800 text-slate-300">{count(totalUnits)} units</span>}
    >
      {stages.length === 0 ? (
        <Empty>No open work orders.</Empty>
      ) : (
        <div className="max-h-[21rem] space-y-2.5 overflow-y-auto px-4 py-3">
          {stages.map((stage) => (
            <div key={stage.stage}>
              <div className="mb-1 flex items-baseline justify-between text-2xs">
                <span className="truncate text-slate-300">{stage.stage}</span>
                <span className="tnum shrink-0 pl-2 text-slate-400">
                  {count(stage.units)} <span className="text-slate-600">/ {stage.jobs} jobs</span>
                </span>
              </div>
              <Bar value={stage.units} max={max} tone="violet" />
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
