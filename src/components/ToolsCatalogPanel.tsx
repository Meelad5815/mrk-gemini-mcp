import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { McpToolSchema } from '../types/mcp';

interface ToolsCatalogPanelProps {
  tools: McpToolSchema[];
  t: Translations;
  onTestTool: (toolName: string) => void;
}

type CategoryFilter = 'all' | 'read' | 'search' | 'write';

export function ToolsCatalogPanel({ tools, t, onTestTool }: ToolsCatalogPanelProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools.filter((tool) => {
      if (filter !== 'all' && tool.category !== filter) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q)
      );
    });
  }, [tools, filter, query]);

  const counts = useMemo(
    () => ({
      all: tools.length,
      read: tools.filter((tool) => tool.category === 'read').length,
      search: tools.filter((tool) => tool.category === 'search').length,
      write: tools.filter((tool) => tool.category === 'write').length,
    }),
    [tools]
  );

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t.tools.title}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {t.tools.subtitle} ({tools.length})
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'read', 'search', 'write'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'all' && `${t.tools.all} (${counts.all})`}
                {cat === 'read' && `${t.tools.read} (${counts.read})`}
                {cat === 'search' && `${t.tools.search} (${counts.search})`}
                {cat === 'write' && `${t.tools.write} (${counts.write})`}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.tools.filterPlaceholder}
              aria-label={t.tools.filterPlaceholder}
              className="w-full sm:w-56 pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>
      </div>

      {filteredTools.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-sm font-medium text-slate-900">{t.tools.emptyTitle}</p>
          <p className="mt-1 text-xs text-slate-500">{t.tools.emptyDesc}</p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setQuery('');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {t.tools.resetFilters}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-6 text-start">{t.tools.colName}</th>
                <th className="py-2.5 px-4 text-start">{t.tools.colPurpose}</th>
                <th className="py-2.5 px-4 text-start">{t.tools.colRequired}</th>
                <th className="py-2.5 px-4 text-start">{t.tools.colAccess}</th>
                <th className="py-2.5 px-6 text-end">{t.tools.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredTools.map((tool) => {
                const requiredList = tool.inputSchema.required ?? [];
                return (
                  <tr key={tool.name} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-6 align-top">
                      <p dir="ltr" className="font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                        {tool.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{tool.title}</p>
                    </td>
                    <td dir="ltr" className="py-3 px-4 align-top text-xs text-slate-600 max-w-md leading-relaxed">
                      {tool.description}
                    </td>
                    <td dir="ltr" className="py-3 px-4 align-top font-mono text-xs text-slate-600">
                      {requiredList.length > 0 ? requiredList.join(', ') : t.tools.none}
                    </td>
                    <td className="py-3 px-4 align-top text-xs whitespace-nowrap">
                      <span className={tool.requiresAuth ? 'text-amber-700 font-medium' : 'text-slate-600'}>
                        {tool.category === 'write'
                          ? t.tools.writeTokenReq
                          : tool.requiresAuth
                            ? t.tools.readTokenReq
                            : t.tools.publicOrToken}
                      </span>
                    </td>
                    <td className="py-3 px-6 align-top text-end">
                      <button
                        type="button"
                        onClick={() => onTestTool(tool.name)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
                      >
                        <span>{t.tools.testBtn}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
