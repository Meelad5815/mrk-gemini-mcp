import { RefreshCw, Trash2 } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { McpLogEntry } from '../types/mcp';

interface RequestLogPanelProps {
  logs: McpLogEntry[];
  t: Translations;
  onRefresh: () => Promise<void>;
  onClear: () => Promise<void>;
  onJumpToInspector: () => void;
}

export function RequestLogPanel({ logs, t, onRefresh, onClear, onJumpToInspector }: RequestLogPanelProps) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t.logs.title}</h2>
          <p className="mt-1 text-sm text-slate-600">{t.logs.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>{t.logs.refresh}</span>
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>{t.logs.clearLog}</span>
          </button>
        </div>
      </div>

      {logs.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-sm font-medium text-slate-900">{t.logs.emptyTitle}</p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">{t.logs.emptyDesc}</p>
          <button
            type="button"
            onClick={onJumpToInspector}
            className="mt-4 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >
            {t.logs.openInspector}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-6 text-start">{t.logs.colTime}</th>
                <th className="py-2.5 px-4 text-start">{t.logs.colSource}</th>
                <th className="py-2.5 px-4 text-start">{t.logs.colMethod}</th>
                <th className="py-2.5 px-4 text-start">{t.logs.colAuth}</th>
                <th className="py-2.5 px-4 text-start">{t.logs.colOutcome}</th>
                <th className="py-2.5 px-4 text-end">{t.logs.colDuration}</th>
                <th className="py-2.5 px-6 text-start">{t.logs.colSummary}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {logs.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                  <td dir="ltr" className="py-3 px-6 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="py-3 px-4 text-slate-700 capitalize whitespace-nowrap">{entry.source}</td>
                  <td dir="ltr" className="py-3 px-4 font-mono text-slate-900 whitespace-nowrap">
                    {entry.toolName ? `${entry.method} (${entry.toolName})` : entry.method}
                  </td>
                  <td dir="ltr" className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                    {entry.authMode}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={`font-medium ${entry.status === 'ok' ? 'text-emerald-700' : 'text-red-700'}`}>
                      {entry.status === 'ok' ? t.logs.ok : t.logs.error} · {entry.httpStatus}
                    </span>
                  </td>
                  <td dir="ltr" className="py-3 px-4 font-mono text-slate-700 tabular-nums text-end whitespace-nowrap">
                    {entry.durationMs} ms
                  </td>
                  <td dir="ltr" className="py-3 px-6 text-slate-600 max-w-xs truncate">
                    {entry.detail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
