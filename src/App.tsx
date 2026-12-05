import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, GitBranch, ScrollText, Terminal, Wrench } from 'lucide-react';
import { InspectorPanel } from './components/InspectorPanel';
import { OverviewPanel } from './components/OverviewPanel';
import { RequestLogPanel } from './components/RequestLogPanel';
import { ToolsCatalogPanel } from './components/ToolsCatalogPanel';
import { TRANSLATIONS, type AppLang } from './i18n/translations';
import type { ConnectorStatus, ConsoleTab } from './types/mcp';

export default function App() {
  const [lang, setLang] = useState<AppLang>('ur');
  const [activeTab, setActiveTab] = useState<ConsoleTab>('overview');
  const [inspectorTool, setInspectorTool] = useState<string>('github_get_repository');
  const [status, setStatus] = useState<ConnectorStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedHeaderUrl, setCopiedHeaderUrl] = useState(false);

  const t = TRANSLATIONS[lang];

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status');
      if (!res.ok) {
        throw new Error(`Status endpoint returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as ConnectorStatus;
      setStatus(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach MCP server status API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        fetchStatus();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [fetchStatus]);

  const handleCopyHeaderUrl = async () => {
    const url = status?.mcpUrl || `${window.location.origin}/mcp`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedHeaderUrl(true);
      window.setTimeout(() => setCopiedHeaderUrl(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleTestTool = (toolName: string) => {
    setInspectorTool(toolName);
    setActiveTab('inspector');
  };

  const handleClearLogs = async () => {
    await fetch('/api/logs', {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    await fetchStatus();
  };

  const navItems: Array<{ id: ConsoleTab; label: string; icon: typeof GitBranch }> = [
    { id: 'overview', label: t.nav.overview, icon: GitBranch },
    { id: 'tools', label: t.nav.tools, icon: Wrench },
    { id: 'inspector', label: t.nav.inspector, icon: Terminal },
    { id: 'logs', label: t.nav.logs, icon: ScrollText },
  ];

  const authSummaryLabel = status
    ? status.envMcpTokenConfigured || status.claimedConnectorKeyConfigured
      ? t.sidebar.connectorKeyActive
      : status.oauthUser
        ? `OAuth · @${status.oauthUser.login}`
        : t.sidebar.publicReadMode
    : '...';

  return (
    <div dir={lang === 'ur' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            dir="ltr"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-blue-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleCopyHeaderUrl}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedHeaderUrl ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
              <span>{copiedHeaderUrl ? t.copiedMcpUrl : t.copyMcpUrl}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Canvas */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8 flex flex-col lg:flex-row gap-8">
        {/* Sidebar Navigation & Real Connection Summary */}
        <aside className="w-full lg:w-64 shrink-0 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="flex items-center justify-between px-3 py-1.5">
              <p className="text-xs font-medium text-slate-500">{t.sidebar.workspace}</p>
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setLang('ur')}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded cursor-pointer transition-colors ${
                    lang === 'ur' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  اردو
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded cursor-pointer transition-colors ${
                    lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="mt-1 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'tools' && status && (
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {status.tools.length}
                      </span>
                    )}
                    {item.id === 'logs' && status && (
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {status.logs.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-xs font-semibold text-slate-900">{t.sidebar.telemetry}</h2>
            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">{t.sidebar.endpoint}</dt>
                <dd dir="ltr" className="font-mono text-slate-900 font-medium">
                  /mcp
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">{t.sidebar.transport}</dt>
                <dd dir="ltr" className="text-slate-900">
                  Streamable HTTP
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">{t.sidebar.authMode}</dt>
                <dd className="text-slate-900 text-end truncate max-w-[140px]">{authSummaryLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <dt className="text-slate-500">{t.sidebar.githubQuota}</dt>
                <dd dir="ltr" className="font-mono tabular-nums text-slate-900">
                  {status?.rateLimit ? `${status.rateLimit.remaining} / ${status.rateLimit.limit}` : t.sidebar.unqueried}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">{t.sidebar.loggedCalls}</dt>
                <dd dir="ltr" className="font-mono tabular-nums text-slate-900">
                  {status ? status.logs.length : 0}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Active Panel Content */}
        <main className="flex-1 min-w-0">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
              <div className="h-6 w-56 bg-slate-200 rounded animate-pulse" />
              <div className="h-4 w-96 max-w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-11 w-full bg-slate-100 rounded-lg animate-pulse mt-4" />
            </div>
          ) : error || !status ? (
            <div className="bg-white border border-red-200 rounded-xl p-8">
              <h2 className="text-base font-semibold text-red-900">{t.loadingErrorTitle}</h2>
              <p className="mt-1 text-sm text-red-700">{error || 'Unknown error'}</p>
              <button
                type="button"
                onClick={fetchStatus}
                className="mt-4 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
              >
                {t.retryBtn}
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewPanel
                  status={status}
                  t={t}
                  onRefresh={fetchStatus}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}
              {activeTab === 'tools' && (
                <ToolsCatalogPanel tools={status.tools} t={t} onTestTool={handleTestTool} />
              )}
              {activeTab === 'inspector' && (
                <InspectorPanel
                  tools={status.tools}
                  initialToolName={inspectorTool}
                  t={t}
                  onAfterRun={fetchStatus}
                />
              )}
              {activeTab === 'logs' && (
                <RequestLogPanel
                  logs={status.logs}
                  t={t}
                  onRefresh={fetchStatus}
                  onClear={handleClearLogs}
                  onJumpToInspector={() => setActiveTab('inspector')}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
