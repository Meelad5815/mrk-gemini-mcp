import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import * as github from './src/server/githubClient.ts';
import {
  MCP_TOOLS,
  clearRequestLogs,
  getRequestLogs,
  handleJsonRpcMessage,
  timingSafeEqualStrings,
  type JsonRpcRequest,
  type McpLogEntry,
} from './src/server/mcpHandler.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'gmcp_session';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface OAuthSessionRecord {
  githubToken: string;
  user: github.GitHubUserProfile;
  createdAt: number;
}

interface PendingOAuthState {
  createdAt: number;
  redirectUri: string;
}

const oauthSessions = new Map<string, OAuthSessionRecord>();
const pendingOAuthStates = new Map<string, PendingOAuthState>();

// Optional user-claimed connector key (hashed with scrypt, held in memory)
let claimedConnectorHash: { salt: string; hash: string } | null = null;
// Server-level OAuth token linked for connector key usage
let linkedServerOAuthSessionId: string | null = null;

function hashSecret(secret: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(secret, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyClaimedSecret(secret: string, stored: { salt: string; hash: string }): boolean {
  const derived = crypto.scryptSync(secret, stored.salt, 64);
  const target = Buffer.from(stored.hash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

function signSessionId(sessionId: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
  return `${sessionId}.${sig}`;
}

function verifySignedSessionId(cookieVal: string | undefined): string | null {
  if (!cookieVal) return null;
  const dotIdx = cookieVal.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const sessionId = cookieVal.slice(0, dotIdx);
  const sig = cookieVal.slice(dotIdx + 1);
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
  if (!timingSafeEqualStrings(sig, expected)) return null;
  return sessionId;
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) {
      const key = part.slice(0, eqIdx).trim();
      const val = decodeURIComponent(part.slice(eqIdx + 1).trim());
      result[key] = val;
    }
  }
  return result;
}

function getSessionFromRequest(req: Request): { sessionId: string; record: OAuthSessionRecord } | null {
  const cookies = parseCookies(req);
  const sessionId = verifySignedSessionId(cookies[SESSION_COOKIE_NAME]);
  if (!sessionId) return null;
  const record = oauthSessions.get(sessionId);
  if (!record) return null;
  return { sessionId, record };
}

function setSessionCookie(res: Response, sessionId: string): void {
  const signed = encodeURIComponent(signSessionId(sessionId));
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${signed}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=86400`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

function requireAjaxHeader(req: Request, res: Response, next: NextFunction): void {
  if (req.headers['x-requested-with'] !== 'XMLHttpRequest') {
    res.status(403).json({ error: 'Missing required X-Requested-With header.' });
    return;
  }
  next();
}

function getAppBaseUrl(req: Request): string {
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  const reqOrigin = `${proto}://${host}`.replace(/\/+$/, '');
  const isAiStudioProxyHost = host.startsWith('ais-dev-') || host.startsWith('ais-pre-');

  if (!isAiStudioProxyHost && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    return reqOrigin;
  }
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  return reqOrigin;
}

function getSharedBaseUrl(appUrl: string): string {
  if (process.env.SHARED_APP_URL) {
    return process.env.SHARED_APP_URL.replace(/\/+$/, '');
  }
  if (appUrl.includes('://ais-dev-')) {
    return appUrl.replace('://ais-dev-', '://ais-pre-');
  }
  return appUrl;
}

function isLikelyGitHubToken(token: string): boolean {
  return (
    token.startsWith('ghp_') ||
    token.startsWith('github_pat_') ||
    token.startsWith('gho_') ||
    token.startsWith('ghu_') ||
    token.startsWith('ghs_')
  );
}

function getServerStoredGitHubToken(): string | undefined {
  if (linkedServerOAuthSessionId) {
    const linked = oauthSessions.get(linkedServerOAuthSessionId);
    if (linked) return linked.githubToken;
  }
  if (process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN !== 'MY_GITHUB_PERSONAL_ACCESS_TOKEN') {
    return process.env.GITHUB_TOKEN;
  }
  return undefined;
}

function applyMcpCorsHeaders(req: Request, res: Response): void {
  const origin = req.headers.origin;
  const allowedOrigins = new Set<string>([
    'https://gemini.google.com',
    'https://aistudio.google.com',
  ]);
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    allowedOrigins.add(process.env.APP_URL.replace(/\/+$/, ''));
  }
  if (process.env.SHARED_APP_URL) {
    allowedOrigins.add(process.env.SHARED_APP_URL.replace(/\/+$/, ''));
  }
  if (origin && (allowedOrigins.has(origin) || origin.endsWith('.run.app') || origin.startsWith('http://localhost:'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Accept, X-GitHub-Token, X-API-Key'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      if (req.path.startsWith('/mcp')) {
        res.status(400).json({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error: invalid JSON payload.' },
        });
        return;
      }
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  // Periodically prune stale OAuth state entries (>10 minutes)
  setInterval(() => {
    const cutoff = Date.now() - 10 * 60 * 1000;
    for (const [state, info] of pendingOAuthStates.entries()) {
      if (info.createdAt < cutoff) {
        pendingOAuthStates.delete(state);
      }
    }
  }, 60 * 1000).unref();

  // =========================================================================
  // 1. Model Context Protocol (MCP) Streamable HTTP Endpoint (/mcp)
  // =========================================================================
  app.options(['/mcp', '/mcp/'], (req, res) => {
    applyMcpCorsHeaders(req, res);
    res.status(204).end();
  });

  app.head(['/mcp', '/mcp/'], (req, res) => {
    applyMcpCorsHeaders(req, res);
    res.status(200).end();
  });

  app.get(['/mcp', '/mcp/'], (req, res) => {
    applyMcpCorsHeaders(req, res);
    const accept = String(req.headers.accept || '');

    if (accept.includes('text/event-stream')) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const sessionId = (req.headers['mcp-session-id'] as string) || crypto.randomUUID();
      res.write(`event: endpoint\ndata: /mcp?sessionId=${encodeURIComponent(sessionId)}\n\n`);

      const keepAlive = setInterval(() => {
        res.write(': keepalive\n\n');
      }, 25000);

      req.on('close', () => {
        clearInterval(keepAlive);
      });
      return;
    }

    res.json({
      name: 'github-mcp-connector',
      version: '1.0.0',
      protocol: 'mcp-streamable-http',
      protocolVersions: ['2025-03-26', '2024-11-05'],
      endpoint: '/mcp',
      toolsCount: MCP_TOOLS.length,
      authentication: {
        connectorKeyRequired: Boolean(process.env.MCP_ACCESS_TOKEN || claimedConnectorHash),
        supportsBearerGitHubToken: true,
        supportsXGitHubTokenHeader: true,
        publicReadFallback: !Boolean(process.env.MCP_ACCESS_TOKEN || claimedConnectorHash),
      },
    });
  });

  app.delete(['/mcp', '/mcp/'], (req, res) => {
    applyMcpCorsHeaders(req, res);
    res.status(200).json({ closed: true });
  });

  app.post(['/mcp', '/mcp/'], async (req, res) => {
    applyMcpCorsHeaders(req, res);

    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const apiKeyHeader = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
    const xGitHubToken =
      typeof req.headers['x-github-token'] === 'string' ? req.headers['x-github-token'].trim() : '';

    const presentedSecret = bearerToken || apiKeyHeader;
    const envMcpToken = process.env.MCP_ACCESS_TOKEN;
    const connectorKeyConfigured = Boolean(envMcpToken || claimedConnectorHash);

    let authorizedWithConnectorKey = false;
    if (envMcpToken && presentedSecret) {
      authorizedWithConnectorKey = timingSafeEqualStrings(presentedSecret, envMcpToken);
    } else if (claimedConnectorHash && presentedSecret) {
      authorizedWithConnectorKey = verifyClaimedSecret(presentedSecret, claimedConnectorHash);
    }

    // Enforce connector auth whenever a connector key is configured
    if (connectorKeyConfigured && !authorizedWithConnectorKey) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="github-mcp-connector"');
      res.status(401).json({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32001,
          message: 'Unauthorized: Valid Connector Bearer token required in Authorization header.',
        },
      });
      return;
    }

    let resolvedGitHubToken: string | undefined;
    let authMode: McpLogEntry['authMode'] = 'public';

    if (authorizedWithConnectorKey) {
      resolvedGitHubToken = xGitHubToken || getServerStoredGitHubToken();
      authMode = 'bearer-connector';
    } else if (xGitHubToken) {
      resolvedGitHubToken = xGitHubToken;
      authMode = 'github-pat';
    } else if (bearerToken && isLikelyGitHubToken(bearerToken)) {
      resolvedGitHubToken = bearerToken;
      authMode = 'github-pat';
    }

    const body = req.body;
    const isBatch = Array.isArray(body);
    const messages: JsonRpcRequest[] = isBatch ? body : [body];

    if (!body || (isBatch && messages.length === 0) || (!isBatch && typeof body !== 'object')) {
      res.status(400).json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid JSON-RPC request body.' },
      });
      return;
    }

    const incomingSessionId = req.headers['mcp-session-id'];
    const sessionId =
      typeof incomingSessionId === 'string' && incomingSessionId.trim()
        ? incomingSessionId.trim()
        : crypto.randomUUID();
    res.setHeader('Mcp-Session-Id', sessionId);

    const hasServerCredentials = Boolean(getServerStoredGitHubToken());
    const results = await Promise.all(
      messages.map((msg) =>
        handleJsonRpcMessage(msg, {
          githubToken: resolvedGitHubToken,
          authMode,
          source: 'external',
          hasServerCredentials,
        })
      )
    );

    const responses = results.filter((r) => !r.isNotification && r.response !== null).map((r) => r.response);
    if (responses.length === 0) {
      res.status(202).end();
      return;
    }

    const payload = isBatch ? responses : responses[0];
    const accept = String(req.headers.accept || '');
    if (accept.includes('text/event-stream') && !accept.includes('application/json')) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.write(`event: message\ndata: ${JSON.stringify(payload)}\n\n`);
      res.end();
      return;
    }

    res.status(200).json(payload);
  });

  // =========================================================================
  // 2. Web Console API Routes (/api/*)
  // =========================================================================
  app.get('/api/status', (req, res) => {
    const appUrl = getAppBaseUrl(req);
    const sharedAppUrl = getSharedBaseUrl(appUrl);
    const session = getSessionFromRequest(req);
    const linkedOAuth = linkedServerOAuthSessionId ? oauthSessions.get(linkedServerOAuthSessionId) : null;

    res.json({
      appUrl,
      sharedAppUrl,
      mcpUrl: `${sharedAppUrl}/mcp`,
      devMcpUrl: `${appUrl}/mcp`,
      oauthCallbackUrl: `${appUrl}/auth/callback`,
      sharedOauthCallbackUrl: `${sharedAppUrl}/auth/callback`,
      oauthConfigured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
      envGithubTokenConfigured: Boolean(
        process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN !== 'MY_GITHUB_PERSONAL_ACCESS_TOKEN'
      ),
      envMcpTokenConfigured: Boolean(
        process.env.MCP_ACCESS_TOKEN && process.env.MCP_ACCESS_TOKEN !== 'MY_MCP_CONNECTOR_BEARER_TOKEN'
      ),
      claimedConnectorKeyConfigured: Boolean(claimedConnectorHash),
      serverGithubConnected: Boolean(getServerStoredGitHubToken()),
      oauthUser: session ? session.record.user : linkedOAuth ? linkedOAuth.user : null,
      rateLimit: github.getLastRateLimit(),
      tools: MCP_TOOLS,
      logs: getRequestLogs(),
    });
  });

  app.post('/api/connector-key', requireAjaxHeader, (req, res) => {
    if (process.env.MCP_ACCESS_TOKEN && process.env.MCP_ACCESS_TOKEN !== 'MY_MCP_CONNECTOR_BEARER_TOKEN') {
      res.status(409).json({
        error: 'MCP_ACCESS_TOKEN is configured in environment secrets and cannot be overwritten at runtime.',
      });
      return;
    }
    const customSecret = typeof req.body?.secret === 'string' ? req.body.secret.trim() : '';
    const rawToken = customSecret.length >= 16 ? customSecret : `gmcp_${crypto.randomBytes(24).toString('hex')}`;
    claimedConnectorHash = hashSecret(rawToken);

    const session = getSessionFromRequest(req);
    if (session) {
      linkedServerOAuthSessionId = session.sessionId;
    }

    res.json({
      token: rawToken,
      configured: true,
      linkedOAuthUser: linkedServerOAuthSessionId
        ? oauthSessions.get(linkedServerOAuthSessionId)?.user.login ?? null
        : null,
    });
  });

  app.delete('/api/connector-key', requireAjaxHeader, (_req, res) => {
    claimedConnectorHash = null;
    linkedServerOAuthSessionId = null;
    res.json({ configured: false });
  });

  app.post('/api/inspector/mcp', requireAjaxHeader, async (req, res) => {
    const session = getSessionFromRequest(req);
    const customPat = typeof req.headers['x-github-token'] === 'string' ? req.headers['x-github-token'].trim() : '';
    const githubToken = customPat || session?.record.githubToken || getServerStoredGitHubToken();
    const authMode: McpLogEntry['authMode'] = customPat
      ? 'github-pat'
      : session
        ? 'oauth-session'
        : githubToken
          ? 'bearer-connector'
          : 'public';

    const rpcRequest = req.body as JsonRpcRequest;
    const result = await handleJsonRpcMessage(rpcRequest, {
      githubToken,
      authMode,
      source: 'inspector',
      hasServerCredentials: Boolean(getServerStoredGitHubToken()),
    });

    if (result.isNotification) {
      res.status(202).end();
      return;
    }
    res.json(result.response);
  });

  app.delete('/api/logs', requireAjaxHeader, (_req, res) => {
    clearRequestLogs();
    res.json({ cleared: true });
  });

  // =========================================================================
  // 3. GitHub OAuth 2.0 Popup Flow (iframe-safe)
  // =========================================================================
  app.get('/api/auth/github/url', (req, res) => {
    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error: 'GitHub OAuth is not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in AI Studio Secrets.',
      });
      return;
    }

    const appUrl = getAppBaseUrl(req);
    const redirectUri = `${appUrl}/auth/callback`;
    const state = crypto.randomBytes(24).toString('hex');
    pendingOAuthStates.set(state, { createdAt: Date.now(), redirectUri });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'repo read:user',
      state,
    });

    res.json({ url: `https://github.com/login/oauth/authorize?${params.toString()}` });
  });

  const handleOAuthCallback = async (req: Request, res: Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;

    const pending = state ? pendingOAuthStates.get(state) : undefined;
    if (state) pendingOAuthStates.delete(state);

    if (!code || !pending || !clientId || !clientSecret) {
      res.status(400).send(`<!doctype html><html><body><p>OAuth state invalid or expired. Please close this window and retry.</p></body></html>`);
      return;
    }

    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: pending.redirectUri,
        }),
      });

      const tokenData = (await tokenRes.json()) as { access_token?: string; error_description?: string };
      if (!tokenData.access_token) {
        throw new Error(tokenData.error_description || 'Failed to exchange authorization code for access token.');
      }

      const user = await github.getAuthenticatedUser(tokenData.access_token);
      const sessionId = crypto.randomBytes(24).toString('hex');
      oauthSessions.set(sessionId, {
        githubToken: tokenData.access_token,
        user,
        createdAt: Date.now(),
      });
      linkedServerOAuthSessionId = sessionId;
      setSessionCookie(res, sessionId);

      res.send(`<!doctype html>
<html>
  <head><title>GitHub Connected</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0f172a;">
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
    <p>GitHub authentication successful. This window will close automatically.</p>
  </body>
</html>`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GitHub OAuth failed';
      res.status(500).send(`<!doctype html><html><body><p>Authentication failed: ${msg.replace(/[<>&"]/g, '')}</p></body></html>`);
    }
  };

  app.get(['/auth/callback', '/auth/callback/'], handleOAuthCallback);

  app.post('/api/auth/logout', requireAjaxHeader, (req, res) => {
    const session = getSessionFromRequest(req);
    if (session) {
      oauthSessions.delete(session.sessionId);
      if (linkedServerOAuthSessionId === session.sessionId) {
        linkedServerOAuthSessionId = null;
      }
    }
    clearSessionCookie(res);
    res.json({ loggedOut: true });
  });

  // =========================================================================
  // 4. Vite Dev Middleware / Production Static Assets
  // =========================================================================
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GitHub MCP Connector server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
