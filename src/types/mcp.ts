export interface McpToolSchema {
  name: string;
  title: string;
  description: string;
  category: 'read' | 'write' | 'search';
  requiresAuth: boolean;
  inputSchema: {
    type: 'object';
    properties: Record<
      string,
      {
        type?: string;
        description?: string;
        enum?: string[];
        items?: { type?: string };
      }
    >;
    required?: string[];
  };
}

export interface McpLogEntry {
  id: string;
  timestamp: string;
  method: string;
  toolName?: string;
  status: 'ok' | 'error';
  httpStatus: number;
  durationMs: number;
  authMode: 'bearer-connector' | 'github-pat' | 'oauth-session' | 'public';
  source: 'external' | 'inspector';
  detail: string;
}

export interface GitHubUserSummary {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
  followers: number;
}

export interface GitHubRateLimit {
  limit: number;
  remaining: number;
  resetAt: string;
}

export interface ConnectorStatus {
  appUrl: string;
  sharedAppUrl: string;
  mcpUrl: string;
  devMcpUrl: string;
  oauthCallbackUrl: string;
  sharedOauthCallbackUrl: string;
  oauthConfigured: boolean;
  envGithubTokenConfigured: boolean;
  envMcpTokenConfigured: boolean;
  claimedConnectorKeyConfigured: boolean;
  serverGithubConnected: boolean;
  oauthUser: GitHubUserSummary | null;
  rateLimit: GitHubRateLimit | null;
  tools: McpToolSchema[];
  logs: McpLogEntry[];
}

export type ConsoleTab = 'overview' | 'tools' | 'inspector' | 'logs';
