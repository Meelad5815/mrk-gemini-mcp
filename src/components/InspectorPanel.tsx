import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { McpToolSchema } from '../types/mcp';

interface InspectorPanelProps {
  tools: McpToolSchema[];
  initialToolName: string;
  t: Translations;
  onAfterRun: () => Promise<void>;
}

type RpcMethod =
  | 'initialize'
  | 'tools/list'
  | 'tools/call'
  | 'resources/list'
  | 'resources/read'
  | 'prompts/list';

const DEFAULT_TOOL_ARGS: Record<string, Record<string, unknown>> = {
  github_get_authenticated_user: { username: 'octocat' },
  github_search_repositories: { query: 'modelcontextprotocol language:typescript', sort: 'stars', per_page: 5 },
  github_list_repositories: { owner: 'modelcontextprotocol', type: 'public', per_page: 10 },
  github_get_repository: { owner: 'modelcontextprotocol', repo: 'typescript-sdk' },
  github_list_directory: { owner: 'modelcontextprotocol', repo: 'typescript-sdk', path: 'src' },
  github_get_file_contents: { owner: 'modelcontextprotocol', repo: 'typescript-sdk', path: 'README.md' },
  github_search_code: { query: 'StreamableHTTP', owner: 'modelcontextprotocol', repo: 'typescript-sdk', per_page: 5 },
  github_list_commits: { owner: 'modelcontextprotocol', repo: 'typescript-sdk', per_page: 5 },
  github_list_issues: { owner: 'modelcontextprotocol', repo: 'typescript-sdk', state: 'open', per_page: 5 },
  github_get_issue: { owner: 'modelcontextprotocol', repo: 'typescript-sdk', issue_number: 1 },
  github_list_pull_requests: { owner: 'modelcontextprotocol', repo: 'typescript-sdk', state: 'open', per_page: 5 },
  github_create_issue: { owner: '', repo: '', title: '', body: '' },
  github_add_issue_comment: { owner: '', repo: '', issue_number: 1, body: '' },
  github_create_or_update_file: { owner: '', repo: '', path: '', message: '', content: '' },
  github_create_pull_request: { owner: '', repo: '', title: '', head: '', base: 'main', body: '' },
};

export function InspectorPanel({ tools, initialToolName, t, onAfterRun }: InspectorPanelProps) {
  const [method, setMethod] = useState<RpcMethod>('tools/call');
  const [selectedTool, setSelectedTool] = useState<string>(initialToolName || 'github_get_repository');
  const [argsJson, setArgsJson] = useState<string>(() =>
    JSON.stringify(DEFAULT_TOOL_ARGS[initialToolName || 'github_get_repository'] ?? {}, null, 2)
  );
  const [ephemeralToken, setEphemeralToken] = useState('');
  const [running, setRunning] = useState(false);
  const [copiedResponse, setCopiedResponse] = useState(false);

  const [responseOutput, setResponseOutput] = useState<{
    httpStatus: number;
    latencyMs: number;
    body: unknown;
  } | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  useEffect(() => {
    if (initialToolName) {
      setMethod('tools/call');
      setSelectedTool(initialToolName);
      setArgsJson(JSON.stringify(DEFAULT_TOOL_ARGS[initialToolName] ?? {}, null, 2));
      setParseError(null);
    }
  }, [initialToolName]);

  const activeToolSchema = useMemo(
    () => tools.find((tool) => tool.name === selectedTool) ?? tools[0],
    [tools, selectedTool]
  );

  const requestPreview = useMemo(() => {
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'mcp-console-inspector', version: '1.0.0' },
        },
      };
    }
    if (method === 'resources/read') {
      return {
        jsonrpc: '2.0',
        id: 1,
        method: 'resources/read',
        params: { uri: 'github://connector/status' },
      };
    }
    if (method === 'tools/call') {
      let parsedArgs: unknown = {};
      try {
        parsedArgs = argsJson.trim() ? JSON.parse(argsJson) : {};
      } catch {
        parsedArgs = { _invalidJson: true };
      }
      return {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: selectedTool,
          arguments: parsedArgs,
        },
      };
    }
    return {
      jsonrpc: '2.0',
      id: 1,
      method,
    };
  }, [method, selectedTool, argsJson]);

  const handleSelectTool = (name: string) => {
    setSelectedTool(name);
    setArgsJson(JSON.stringify(DEFAULT_TOOL_ARGS[name] ?? {}, null, 2));
    setParseError(null);
  };

  const handleRun = async () => {
    setParseError(null);
    if (method === 'tools/call') {
      try {
        const parsed = argsJson.trim() ? JSON.parse(argsJson) : {};
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          setParseError('Tool arguments must be a JSON object.');
          return;
        }
      } catch (err) {
        setParseError(err instanceof Error ? err.message : 'Invalid JSON arguments.');
        return;
      }
    }

    setRunning(true);
    const start = performance.now();
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (ephemeralToken.trim()) {
        headers['X-GitHub-Token'] = ephemeralToken.trim();
      }
      const res = await fetch('/api/inspector/mcp', {
        method: 'POST',
        headers,
        body: JSON.stringify(requestPreview),
      });
      const json = await res.json();
      setResponseOutput({
        httpStatus: res.status,
        latencyMs: Math.round(performance.now() - start),
        body: json,
      });
      await onAfterRun();
    } catch (err) {
      setResponseOutput({
        httpStatus: 0,
        latencyMs: Math.round(performance.now() - start),
        body: { error: err instanceof Error ? err.message : 'Network error' },
      });
    } finally {
      setRunning(false);
    }
  };

  const handleCopyResponse = async () => {
    if (!responseOutput) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(responseOutput.body, null, 2));
      setCopiedResponse(true);
      window.setTimeout(() => setCopiedResponse(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Request Builder */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
        <div className="space-y-5">
          <div className="pb-4 border-b border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">{t.inspector.title}</h2>
            <p className="mt-1 text-xs text-slate-600">{t.inspector.subtitle}</p>
          </div>

          <div>
            <label htmlFor="rpc-method" className="block text-xs font-medium text-slate-700 mb-1.5">
              {t.inspector.methodLabel}
            </label>
            <select
              id="rpc-method"
              dir="ltr"
              value={method}
              onChange={(e) => setMethod(e.target.value as RpcMethod)}
              className="w-full font-mono text-sm bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="tools/call">tools/call</option>
              <option value="initialize">initialize</option>
              <option value="tools/list">tools/list</option>
              <option value="resources/list">resources/list</option>
              <option value="resources/read">resources/read</option>
              <option value="prompts/list">prompts/list</option>
            </select>
          </div>

          {method === 'tools/call' && (
            <>
              <div>
                <label htmlFor="tool-select" className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.inspector.toolLabel}
                </label>
                <select
                  id="tool-select"
                  dir="ltr"
                  value={selectedTool}
                  onChange={(e) => handleSelectTool(e.target.value)}
                  className="w-full font-mono text-sm bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {tools.map((tool) => (
                    <option key={tool.name} value={tool.name}>
                      {tool.name}
                    </option>
                  ))}
                </select>
                {activeToolSchema && (
                  <p dir="ltr" className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                    {activeToolSchema.description}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="tool-args" className="text-xs font-medium text-slate-700">
                    {t.inspector.argsLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => handleSelectTool(selectedTool)}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    {t.inspector.resetExample}
                  </button>
                </div>
                <textarea
                  id="tool-args"
                  dir="ltr"
                  rows={7}
                  value={argsJson}
                  onChange={(e) => setArgsJson(e.target.value)}
                  spellCheck={false}
                  className="w-full font-mono text-xs bg-slate-50 border border-slate-300 rounded-lg p-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                {parseError && <p className="mt-1.5 text-xs text-red-700">{parseError}</p>}
              </div>
            </>
          )}

          <div>
            <label htmlFor="ephemeral-pat" className="block text-xs font-medium text-slate-700 mb-1.5">
              {t.inspector.patLabel}
            </label>
            <input
              id="ephemeral-pat"
              dir="ltr"
              type="password"
              value={ephemeralToken}
              onChange={(e) => setEphemeralToken(e.target.value)}
              placeholder={t.inspector.patPlaceholder}
              autoComplete="off"
              className="w-full font-mono text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
          <span dir="ltr" className="text-xs text-slate-500 font-mono">
            POST /api/inspector/mcp
          </span>
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 shrink-0" />
            <span>{running ? t.inspector.running : t.inspector.runRequest}</span>
          </button>
        </div>
      </section>

      {/* Request / Response Viewer */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{t.inspector.payloadTitle}</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {responseOutput ? (
                <span dir="ltr" className="font-mono tabular-nums">
                  HTTP {responseOutput.httpStatus} · {responseOutput.latencyMs} ms
                </span>
              ) : (
                t.inspector.payloadHint
              )}
            </p>
          </div>
          {responseOutput && (
            <button
              type="button"
              onClick={handleCopyResponse}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedResponse ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedResponse ? t.inspector.copied : t.inspector.copyResponse}</span>
            </button>
          )}
        </div>

        <div className="mt-4 space-y-4 flex-1 flex flex-col min-h-0">
          <div>
            <p className="text-xs font-medium text-slate-600 mb-1.5">{t.inspector.requestEnvelope}</p>
            <pre dir="ltr" className="font-mono text-xs bg-slate-900 text-slate-100 rounded-lg p-3.5 overflow-x-auto max-h-44">
              {JSON.stringify(requestPreview, null, 2)}
            </pre>
          </div>

          <div className="flex-1 flex flex-col min-h-0">
            <p className="text-xs font-medium text-slate-600 mb-1.5">{t.inspector.serverResponse}</p>
            <pre
              dir="ltr"
              className="font-mono text-xs bg-slate-900 text-slate-100 rounded-lg p-4 overflow-auto flex-1 min-h-64 max-h-[28rem]"
            >
              {responseOutput ? JSON.stringify(responseOutput.body, null, 2) : t.inspector.responsePlaceholder}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
