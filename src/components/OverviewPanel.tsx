import { useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, KeyRound, Play, ShieldCheck, Unplug } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { ConnectorStatus } from '../types/mcp';

interface OverviewPanelProps {
  status: ConnectorStatus;
  t: Translations;
  onRefresh: () => Promise<void>;
  onNavigateTab: (tab: 'tools' | 'inspector' | 'logs') => void;
}

export function OverviewPanel({ status, t, onRefresh, onNavigateTab }: OverviewPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [handshakeResult, setHandshakeResult] = useState<{
    ok: boolean;
    latencyMs: number;
    summary: string;
  } | null>(null);
  const [testingHandshake, setTestingHandshake] = useState(false);

  const [generatedConnectorToken, setGeneratedConnectorToken] = useState<string | null>(null);
  const [customSecret, setCustomSecret] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [busyAuth, setBusyAuth] = useState(false);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setAuthError('Clipboard access was denied. Select and copy the value manually.');
    }
  };

  const runHandshakeTest = async () => {
    setTestingHandshake(true);
    setAuthError(null);
    const start = performance.now();
    try {
      const initRes = await fetch('/api/inspector/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-03-26',
            capabilities: {},
            clientInfo: { name: 'gemini-connector-probe', version: '1.0.0' },
          },
        }),
      });
      const initJson = await initRes.json();
      const toolsRes = await fetch('/api/inspector/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/list',
        }),
      });
      const toolsJson = await toolsRes.json();
      const elapsed = Math.round(performance.now() - start);
      const count = Array.isArray(toolsJson?.result?.tools) ? toolsJson.result.tools.length : 0;
      const protocol = initJson?.result?.protocolVersion ?? '2025-03-26';
      setHandshakeResult({
        ok: initRes.ok && toolsRes.ok && !initJson.error,
        latencyMs: elapsed,
        summary: `MCP ${protocol} · ${count} tools`,
      });
      await onRefresh();
    } catch (err) {
      setHandshakeResult({
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        summary: err instanceof Error ? err.message : 'Handshake probe failed',
      });
    } finally {
      setTestingHandshake(false);
    }
  };

  const handleConnectGitHubOAuth = async () => {
    setBusyAuth(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/github/url');
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Failed to build GitHub OAuth URL.');
      }
      const popup = window.open(data.url, 'oauth_popup', 'width=620,height=720');
      if (!popup) {
        setAuthError('Popup was blocked by the browser. Allow popups for this site and try again.');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to start GitHub OAuth flow.');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleDisconnectOAuth = async () => {
    setBusyAuth(true);
    setAuthError(null);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      await onRefresh();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to disconnect GitHub session.');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleGenerateConnectorKey = async () => {
    setBusyAuth(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/connector-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(customSecret.trim().length >= 16 ? { secret: customSecret.trim() } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not configure Connector Bearer Key.');
      }
      setGeneratedConnectorToken(data.token);
      setCustomSecret('');
      await onRefresh();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not configure Connector Bearer Key.');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleRevokeConnectorKey = async () => {
    setBusyAuth(true);
    setAuthError(null);
    try {
      await fetch('/api/connector-key', {
        method: 'DELETE',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      setGeneratedConnectorToken(null);
      await onRefresh();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to revoke Connector Bearer Key.');
    } finally {
      setBusyAuth(false);
    }
  };

  const isAuthProtected = status.envMcpTokenConfigured || status.claimedConnectorKeyConfigured;

  return (
    <div className="space-y-8">
      {/* Primary Focal Anchor: MCP Endpoint & Gemini Setup */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6 pb-6 border-b border-slate-200">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-slate-500 mb-2">{t.overview.kicker}</p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-balance">
              {t.overview.headline}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              {t.overview.subheadline}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={runHandshakeTest}
              disabled={testingHandshake}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{testingHandshake ? t.overview.probing : t.overview.testHandshake}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('inspector')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{t.overview.openInspector}</span>
            </button>
          </div>
        </div>

        {/* Copyable MCP URL Bar */}
        <div className="mt-6 space-y-4">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <label htmlFor="mcp-endpoint-url" className="text-xs font-medium text-slate-700">
                {t.overview.mcpUrlLabel}
              </label>
              <span className="text-xs text-slate-500">{t.overview.mcpUrlHint}</span>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                id="mcp-endpoint-url"
                type="text"
                dir="ltr"
                readOnly
                value={status.mcpUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 font-mono text-sm bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => copyText('mcpUrl', status.mcpUrl)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === 'mcpUrl' ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
                <span>{copiedKey === 'mcpUrl' ? t.overview.copiedUrl : t.overview.copyUrl}</span>
              </button>
            </div>
          </div>

          {/* Critical Deploy/Share Notice explaining why ais-pre 404s until deployed */}
          <div className="flex items-start gap-3 px-4 py-3.5 rounded-lg border border-amber-200 bg-amber-50/70 text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <div className="text-xs leading-relaxed space-y-1">
              <p className="font-semibold">{t.overview.deployNoticeTitle}</p>
              <p className="text-amber-900">{t.overview.deployNoticeBody}</p>
            </div>
          </div>

          {status.devMcpUrl !== status.mcpUrl && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs text-slate-500">
              <span dir="ltr" className="font-mono truncate">
                {t.overview.devUrlLabel} {status.devMcpUrl}
              </span>
              <button
                type="button"
                onClick={() => copyText('devMcpUrl', status.devMcpUrl)}
                className="text-slate-700 hover:text-slate-900 font-medium underline underline-offset-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === 'devMcpUrl' ? t.overview.copiedDevUrl : t.overview.copyDevUrl}
              </button>
            </div>
          )}

          {handshakeResult && (
            <div
              className={`flex items-center justify-between gap-4 px-4 py-3 rounded-lg border text-sm ${
                handshakeResult.ok
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-red-50/70 border-red-200 text-red-900'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="font-medium">
                  {handshakeResult.ok ? t.overview.probeReady : t.overview.probeError}:
                </span>
                <span dir="ltr" className="font-mono text-xs">{handshakeResult.summary}</span>
              </div>
              <span dir="ltr" className="font-mono text-xs tabular-nums shrink-0">
                {handshakeResult.latencyMs} ms
              </span>
            </div>
          )}
        </div>

        {/* 4-Step Gemini Connection Guide */}
        <div className="mt-8 pt-6 border-t border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">{t.overview.guideTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs font-mono text-slate-400 tabular-nums mb-1">01</p>
              <p className="text-sm font-medium text-slate-900">{t.overview.step1Title}</p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{t.overview.step1Desc}</p>
            </div>
            <div>
              <p className="text-xs font-mono text-slate-400 tabular-nums mb-1">02</p>
              <p className="text-sm font-medium text-slate-900">{t.overview.step2Title}</p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{t.overview.step2Desc}</p>
            </div>
            <div>
              <p className="text-xs font-mono text-slate-400 tabular-nums mb-1">03</p>
              <p className="text-sm font-medium text-slate-900">{t.overview.step3Title}</p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{t.overview.step3Desc}</p>
            </div>
            <div>
              <p className="text-xs font-mono text-slate-400 tabular-nums mb-1">04</p>
              <p className="text-sm font-medium text-slate-900">{t.overview.step4Title}</p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{t.overview.step4Desc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* GitHub Authentication & Access Control */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* GitHub Account / OAuth */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{t.overview.githubCredTitle}</h2>
                <p className="mt-1 text-xs text-slate-600">{t.overview.githubCredDesc}</p>
              </div>
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
                {status.serverGithubConnected || status.oauthUser
                  ? t.overview.connectedLabel
                  : t.overview.publicModeLabel}
              </span>
            </div>

            {status.oauthUser ? (
              <div className="mt-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={status.oauthUser.avatar_url}
                    alt={status.oauthUser.login}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full border border-slate-200 shrink-0 object-cover"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {status.oauthUser.name || status.oauthUser.login}
                    </p>
                    <p dir="ltr" className="text-xs text-slate-500 font-mono truncate">
                      @{status.oauthUser.login} · {status.oauthUser.public_repos} repos
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnectOAuth}
                  disabled={busyAuth}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Unplug className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.overview.disconnect}</span>
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  {status.oauthConfigured
                    ? t.overview.oauthConfiguredDesc
                    : status.envGithubTokenConfigured
                      ? t.overview.envTokenDesc
                      : t.overview.noCredsDesc}
                </p>

                {!status.oauthConfigured && (
                  <div className="text-xs text-slate-600 space-y-2 pt-2 border-t border-slate-100">
                    <p className="font-medium text-slate-800">{t.overview.oauthSetupTitle}</p>
                    <p>{t.overview.oauthSetupDesc}</p>
                    <div className="space-y-1.5 pt-1">
                      <div
                        dir="ltr"
                        className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5"
                      >
                        <span className="font-mono text-[11px] text-slate-700 truncate">{status.oauthCallbackUrl}</span>
                        <button
                          type="button"
                          onClick={() => copyText('cbDev', status.oauthCallbackUrl)}
                          className="text-[11px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer shrink-0"
                        >
                          {copiedKey === 'cbDev' ? t.overview.copied : t.overview.copy}
                        </button>
                      </div>
                      {status.sharedOauthCallbackUrl !== status.oauthCallbackUrl && (
                        <div
                          dir="ltr"
                          className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5"
                        >
                          <span className="font-mono text-[11px] text-slate-700 truncate">
                            {status.sharedOauthCallbackUrl}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText('cbShared', status.sharedOauthCallbackUrl)}
                            className="text-[11px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer shrink-0"
                          >
                            {copiedKey === 'cbShared' ? t.overview.copied : t.overview.copy}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            {status.oauthConfigured && !status.oauthUser ? (
              <button
                type="button"
                onClick={handleConnectGitHubOAuth}
                disabled={busyAuth}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <span>{t.overview.connectOauthBtn}</span>
              </button>
            ) : (
              <a
                href="https://github.com/settings/tokens"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                <span>{t.overview.manageTokens}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('tools')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.overview.browseTools} ({status.tools.length})
            </button>
          </div>
        </div>

        {/* Connector Bearer Gate & Gemini Header Config */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{t.overview.bearerTitle}</h2>
                <p className="mt-1 text-xs text-slate-600">{t.overview.bearerDesc}</p>
              </div>
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
                {isAuthProtected ? t.overview.bearerRequiredLabel : t.overview.openPublicLabel}
              </span>
            </div>

            <div className="mt-5 space-y-4">
              {status.envMcpTokenConfigured ? (
                <p className="text-sm text-slate-600 leading-relaxed">{t.overview.envMcpTokenDesc}</p>
              ) : (
                <>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {status.claimedConnectorKeyConfigured
                      ? t.overview.claimedKeyDesc
                      : t.overview.unclaimedKeyDesc}
                  </p>

                  {generatedConnectorToken && (
                    <div className="p-3.5 bg-slate-900 text-slate-100 rounded-lg space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-300">{t.overview.copyOnceNote}</span>
                        <button
                          type="button"
                          onClick={() => copyText('bearerHeader', `Bearer ${generatedConnectorToken}`)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer shrink-0"
                        >
                          {copiedKey === 'bearerHeader' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedKey === 'bearerHeader' ? t.overview.copied : t.overview.copyBearer}</span>
                        </button>
                      </div>
                      <p dir="ltr" className="font-mono text-xs break-all select-all text-white">
                        Authorization: Bearer {generatedConnectorToken}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <input
                      type="password"
                      value={customSecret}
                      onChange={(e) => setCustomSecret(e.target.value)}
                      placeholder={t.overview.customKeyPlaceholder}
                      className="flex-1 text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={handleGenerateConnectorKey}
                      disabled={busyAuth}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {status.claimedConnectorKeyConfigured ? t.overview.rotateKey : t.overview.generateKey}
                      </span>
                    </button>
                    {status.claimedConnectorKeyConfigured && (
                      <button
                        type="button"
                        onClick={handleRevokeConnectorKey}
                        disabled={busyAuth}
                        className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {t.overview.revokeKey}
                      </button>
                    )}
                  </div>
                </>
              )}

              {authError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">{authError}</p>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
            {t.overview.patTip}
          </div>
        </div>
      </section>
    </div>
  );
}
