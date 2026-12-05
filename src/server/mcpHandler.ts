import crypto from 'node:crypto';
import * as github from './githubClient.ts';

export interface McpToolDefinition {
  name: string;
  title: string;
  description: string;
  category: 'read' | 'write' | 'search';
  requiresAuth: boolean;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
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

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'github_get_authenticated_user',
    title: 'Get User Profile',
    description:
      'Retrieve the authenticated GitHub user profile (requires token) or look up a public GitHub profile by username.',
    category: 'read',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        username: {
          type: 'string',
          description: 'Optional GitHub username to look up publicly. Omit to fetch the authenticated user.',
        },
      },
    },
  },
  {
    name: 'github_search_repositories',
    title: 'Search Repositories',
    description: 'Search public and accessible GitHub repositories using GitHub search qualifiers.',
    category: 'search',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query (e.g. "model context protocol language:typescript").',
        },
        sort: {
          type: 'string',
          enum: ['stars', 'forks', 'help-wanted-issues', 'updated'],
          description: 'Optional sort field.',
        },
        per_page: {
          type: 'integer',
          description: 'Number of results to return (1-50, default 15).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'github_list_repositories',
    title: 'List Repositories',
    description: 'List repositories for a specified GitHub user/organization or the authenticated account.',
    category: 'read',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: {
          type: 'string',
          description: 'GitHub username or organization. Omit when authenticated to list your own repositories.',
        },
        type: {
          type: 'string',
          enum: ['all', 'owner', 'member', 'public', 'private'],
          description: 'Repository visibility or affiliation filter.',
        },
        per_page: {
          type: 'integer',
          description: 'Number of repositories to return (1-50, default 20).',
        },
      },
    },
  },
  {
    name: 'github_get_repository',
    title: 'Get Repository Details',
    description: 'Fetch detailed metadata, star count, default branch, topics, and license for a repository.',
    category: 'read',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner username or organization.' },
        repo: { type: 'string', description: 'Repository name.' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'github_list_directory',
    title: 'List Directory Contents',
    description: 'Browse files and subdirectories inside a GitHub repository path.',
    category: 'read',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        path: { type: 'string', description: 'Directory path relative to repo root (omit for root).' },
        ref: { type: 'string', description: 'Optional branch, tag, or commit SHA.' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'github_get_file_contents',
    title: 'Read File Contents',
    description: 'Read and decode the UTF-8 contents of a file from a GitHub repository.',
    category: 'read',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        path: { type: 'string', description: 'File path relative to repository root (e.g. "README.md").' },
        ref: { type: 'string', description: 'Optional branch, tag, or commit SHA.' },
      },
      required: ['owner', 'repo', 'path'],
    },
  },
  {
    name: 'github_search_code',
    title: 'Search Code',
    description: 'Search source code across GitHub or scoped to a specific repository.',
    category: 'search',
    requiresAuth: true,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Code search keywords or symbols.' },
        owner: { type: 'string', description: 'Optional repository owner filter.' },
        repo: { type: 'string', description: 'Optional repository name filter (requires owner).' },
        per_page: { type: 'integer', description: 'Max results (1-30, default 15).' },
      },
      required: ['query'],
    },
  },
  {
    name: 'github_list_commits',
    title: 'List Recent Commits',
    description: 'List recent commit history for a repository or specific branch.',
    category: 'read',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        sha: { type: 'string', description: 'Optional branch name or commit SHA to start listing from.' },
        per_page: { type: 'integer', description: 'Max commits (1-50, default 15).' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'github_list_issues',
    title: 'List Issues',
    description: 'List issues for a GitHub repository filtered by state and labels.',
    category: 'read',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        state: { type: 'string', enum: ['open', 'closed', 'all'], description: 'Issue state (default "open").' },
        labels: { type: 'string', description: 'Comma-separated list of label names.' },
        per_page: { type: 'integer', description: 'Max issues (1-50, default 20).' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'github_get_issue',
    title: 'Get Issue & Comments',
    description: 'Fetch full details and comments for a specific GitHub issue.',
    category: 'read',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        issue_number: { type: 'integer', description: 'Issue number.' },
      },
      required: ['owner', 'repo', 'issue_number'],
    },
  },
  {
    name: 'github_create_issue',
    title: 'Create Issue',
    description: 'Open a new issue in a GitHub repository.',
    category: 'write',
    requiresAuth: true,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        title: { type: 'string', description: 'Issue title.' },
        body: { type: 'string', description: 'Markdown body content.' },
        labels: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional array of label names.',
        },
      },
      required: ['owner', 'repo', 'title'],
    },
  },
  {
    name: 'github_add_issue_comment',
    title: 'Add Issue or PR Comment',
    description: 'Post a Markdown comment on an existing GitHub issue or pull request.',
    category: 'write',
    requiresAuth: true,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        issue_number: { type: 'integer', description: 'Issue or pull request number.' },
        body: { type: 'string', description: 'Comment text in Markdown.' },
      },
      required: ['owner', 'repo', 'issue_number', 'body'],
    },
  },
  {
    name: 'github_list_pull_requests',
    title: 'List Pull Requests',
    description: 'List pull requests for a repository with branch and author info.',
    category: 'read',
    requiresAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        state: { type: 'string', enum: ['open', 'closed', 'all'], description: 'PR state (default "open").' },
        per_page: { type: 'integer', description: 'Max PRs (1-50, default 20).' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'github_create_or_update_file',
    title: 'Create or Update File',
    description: 'Create a new file or commit an update to an existing file on a branch.',
    category: 'write',
    requiresAuth: true,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        path: { type: 'string', description: 'File path relative to repository root.' },
        message: { type: 'string', description: 'Git commit message.' },
        content: { type: 'string', description: 'Plain UTF-8 file contents.' },
        branch: { type: 'string', description: 'Target branch name (defaults to repo default branch).' },
        sha: { type: 'string', description: 'Optional existing blob SHA when updating a file.' },
      },
      required: ['owner', 'repo', 'path', 'message', 'content'],
    },
  },
  {
    name: 'github_create_pull_request',
    title: 'Create Pull Request',
    description: 'Open a new pull request from a head branch into a base branch.',
    category: 'write',
    requiresAuth: true,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner.' },
        repo: { type: 'string', description: 'Repository name.' },
        title: { type: 'string', description: 'Pull request title.' },
        head: { type: 'string', description: 'Source branch name.' },
        base: { type: 'string', description: 'Target branch name (e.g. "main").' },
        body: { type: 'string', description: 'Optional Markdown description.' },
        draft: { type: 'boolean', description: 'Whether to open as a draft PR.' },
      },
      required: ['owner', 'repo', 'title', 'head', 'base'],
    },
  },
];

const MCP_PROMPTS = [
  {
    name: 'summarize_repository',
    description: 'Summarize a GitHub repository architecture, recent commits, and open issues.',
    arguments: [
      { name: 'owner', description: 'Repository owner', required: true },
      { name: 'repo', description: 'Repository name', required: true },
    ],
  },
  {
    name: 'review_pull_requests',
    description: 'Inspect open pull requests and recent repository activity for review.',
    arguments: [
      { name: 'owner', description: 'Repository owner', required: true },
      { name: 'repo', description: 'Repository name', required: true },
    ],
  },
];

const requestLogs: McpLogEntry[] = [];
const MAX_LOGS = 100;

export function addRequestLog(entry: Omit<McpLogEntry, 'id' | 'timestamp'>): McpLogEntry {
  const full: McpLogEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
  };
  requestLogs.unshift(full);
  if (requestLogs.length > MAX_LOGS) {
    requestLogs.length = MAX_LOGS;
  }
  return full;
}

export function getRequestLogs(): McpLogEntry[] {
  return requestLogs;
}

export function clearRequestLogs(): void {
  requestLogs.length = 0;
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export async function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  githubToken?: string
): Promise<{ content: Array<{ type: 'text'; text: string }>; isError?: boolean }> {
  try {
    let result: unknown;
    switch (name) {
      case 'github_get_authenticated_user':
        result = await github.getAuthenticatedUser(
          githubToken,
          typeof args.username === 'string' ? args.username : undefined
        );
        break;
      case 'github_search_repositories':
        result = await github.searchRepositories(githubToken, args.query, args.sort, args.per_page);
        break;
      case 'github_list_repositories':
        result = await github.listRepositories(githubToken, args.owner, args.type, args.per_page);
        break;
      case 'github_get_repository':
        result = await github.getRepository(githubToken, args.owner, args.repo);
        break;
      case 'github_list_directory':
        result = await github.listDirectory(githubToken, args.owner, args.repo, args.path, args.ref);
        break;
      case 'github_get_file_contents':
        result = await github.getFileContents(githubToken, args.owner, args.repo, args.path, args.ref);
        break;
      case 'github_search_code':
        result = await github.searchCode(githubToken, args.query, args.owner, args.repo, args.per_page);
        break;
      case 'github_list_commits':
        result = await github.listCommits(githubToken, args.owner, args.repo, args.sha, args.per_page);
        break;
      case 'github_list_issues':
        result = await github.listIssues(githubToken, args.owner, args.repo, args.state, args.labels, args.per_page);
        break;
      case 'github_get_issue':
        result = await github.getIssue(githubToken, args.owner, args.repo, args.issue_number);
        break;
      case 'github_create_issue':
        result = await github.createIssue(githubToken, args.owner, args.repo, args.title, args.body, args.labels);
        break;
      case 'github_add_issue_comment':
        result = await github.addIssueComment(githubToken, args.owner, args.repo, args.issue_number, args.body);
        break;
      case 'github_list_pull_requests':
        result = await github.listPullRequests(githubToken, args.owner, args.repo, args.state, args.per_page);
        break;
      case 'github_create_or_update_file':
        result = await github.createOrUpdateFile(
          githubToken,
          args.owner,
          args.repo,
          args.path,
          args.message,
          args.content,
          args.branch,
          args.sha
        );
        break;
      case 'github_create_pull_request':
        result = await github.createPullRequest(
          githubToken,
          args.owner,
          args.repo,
          args.title,
          args.head,
          args.base,
          args.body,
          args.draft
        );
        break;
      default:
        return {
          isError: true,
          content: [{ type: 'text', text: `Unknown tool: ${name}` }],
        };
    }

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected tool execution error';
    return {
      isError: true,
      content: [{ type: 'text', text: message }],
    };
  }
}

export async function handleJsonRpcMessage(
  msg: JsonRpcRequest,
  context: {
    githubToken?: string;
    authMode: McpLogEntry['authMode'];
    source: McpLogEntry['source'];
    hasServerCredentials: boolean;
  }
): Promise<{ response: JsonRpcResponse | null; isNotification: boolean }> {
  const startedAt = Date.now();
  const id = msg.id !== undefined ? msg.id : null;
  const method = typeof msg.method === 'string' ? msg.method : '';
  const isNotification = msg.id === undefined || method.startsWith('notifications/');

  if (msg.jsonrpc !== '2.0' || !method) {
    addRequestLog({
      method: method || 'invalid',
      status: 'error',
      httpStatus: 400,
      durationMs: Date.now() - startedAt,
      authMode: context.authMode,
      source: context.source,
      detail: 'Invalid JSON-RPC 2.0 request envelope',
    });
    return {
      isNotification: false,
      response: {
        jsonrpc: '2.0',
        id,
        error: { code: -32600, message: 'Invalid Request' },
      },
    };
  }

  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    addRequestLog({
      method,
      status: 'ok',
      httpStatus: 202,
      durationMs: Date.now() - startedAt,
      authMode: context.authMode,
      source: context.source,
      detail: 'MCP lifecycle notification acknowledged',
    });
    return { response: null, isNotification: true };
  }

  try {
    let result: unknown;
    let toolName: string | undefined;
    let detail = method;

    switch (method) {
      case 'initialize': {
        const requestedVersion =
          typeof msg.params?.protocolVersion === 'string' ? msg.params.protocolVersion : '2025-03-26';
        const supported = ['2025-03-26', '2025-06-18', '2024-11-05'];
        const protocolVersion = supported.includes(requestedVersion) ? requestedVersion : '2025-03-26';
        result = {
          protocolVersion,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
            prompts: { listChanged: false },
          },
          serverInfo: {
            name: 'github-mcp-connector',
            version: '1.0.0',
          },
          instructions:
            'Use the GitHub MCP tools to inspect repositories, read files, search code, manage issues, and open pull requests.',
        };
        detail = `Handshake (${protocolVersion})`;
        break;
      }

      case 'ping': {
        result = {};
        detail = 'Ping';
        break;
      }

      case 'tools/list': {
        result = {
          tools: MCP_TOOLS.map(({ name, title, description, inputSchema }) => ({
            name,
            title,
            description,
            inputSchema,
          })),
        };
        detail = `Returned ${MCP_TOOLS.length} tools`;
        break;
      }

      case 'tools/call': {
        const params = (msg.params ?? {}) as Record<string, unknown>;
        toolName = typeof params.name === 'string' ? params.name : '';
        const args =
          params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
            ? (params.arguments as Record<string, unknown>)
            : {};

        if (!toolName) {
          throw { code: -32602, message: 'Missing tool "name" in tools/call params.' };
        }

        const toolResult = await executeToolCall(toolName, args, context.githubToken);
        result = toolResult;
        detail = toolResult.isError
          ? `Tool error: ${toolResult.content[0]?.text ?? 'Failed'}`
          : `Executed ${toolName}`;

        addRequestLog({
          method,
          toolName,
          status: toolResult.isError ? 'error' : 'ok',
          httpStatus: 200,
          durationMs: Date.now() - startedAt,
          authMode: context.authMode,
          source: context.source,
          detail,
        });

        return {
          isNotification: false,
          response: { jsonrpc: '2.0', id, result },
        };
      }

      case 'resources/list': {
        result = {
          resources: [
            {
              uri: 'github://connector/status',
              name: 'GitHub Connector Status',
              description: 'Live authentication mode and GitHub API rate limit information.',
              mimeType: 'application/json',
            },
          ],
        };
        detail = 'Listed 1 resource';
        break;
      }

      case 'resources/read': {
        const uri = typeof msg.params?.uri === 'string' ? msg.params.uri : '';
        if (uri !== 'github://connector/status') {
          throw { code: -32602, message: `Resource not found: ${uri}` };
        }
        const statusPayload = {
          connector: 'github-mcp-connector',
          authMode: context.authMode,
          githubAuthenticated: Boolean(context.githubToken),
          serverCredentialsConfigured: context.hasServerCredentials,
          rateLimit: github.getLastRateLimit(),
          toolsAvailable: MCP_TOOLS.length,
        };
        result = {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(statusPayload, null, 2),
            },
          ],
        };
        detail = 'Read github://connector/status';
        break;
      }

      case 'prompts/list': {
        result = { prompts: MCP_PROMPTS };
        detail = `Listed ${MCP_PROMPTS.length} prompts`;
        break;
      }

      case 'prompts/get': {
        const promptName = typeof msg.params?.name === 'string' ? msg.params.name : '';
        const promptArgs = (msg.params?.arguments ?? {}) as Record<string, unknown>;
        const owner = typeof promptArgs.owner === 'string' ? promptArgs.owner : '<owner>';
        const repo = typeof promptArgs.repo === 'string' ? promptArgs.repo : '<repo>';

        if (promptName === 'summarize_repository') {
          result = {
            description: 'Summarize repository architecture and activity',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Inspect ${owner}/${repo} using github_get_repository, github_get_file_contents (README.md), github_list_commits, and github_list_issues, then write a concise architectural summary.`,
                },
              },
            ],
          };
        } else if (promptName === 'review_pull_requests') {
          result = {
            description: 'Review open pull requests',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `List open pull requests for ${owner}/${repo} using github_list_pull_requests and recent commits via github_list_commits, then summarize pending changes and risks.`,
                },
              },
            ],
          };
        } else {
          throw { code: -32602, message: `Prompt not found: ${promptName}` };
        }
        detail = `Loaded prompt ${promptName}`;
        break;
      }

      default:
        throw { code: -32601, message: `Method not found: ${method}` };
    }

    addRequestLog({
      method,
      toolName,
      status: 'ok',
      httpStatus: 200,
      durationMs: Date.now() - startedAt,
      authMode: context.authMode,
      source: context.source,
      detail,
    });

    if (isNotification) {
      return { response: null, isNotification: true };
    }

    return {
      isNotification: false,
      response: { jsonrpc: '2.0', id, result },
    };
  } catch (err) {
    const rpcErr =
      err && typeof err === 'object' && 'code' in err && 'message' in err
        ? (err as { code: number; message: string })
        : { code: -32603, message: err instanceof Error ? err.message : 'Internal server error' };

    addRequestLog({
      method,
      status: 'error',
      httpStatus: 200,
      durationMs: Date.now() - startedAt,
      authMode: context.authMode,
      source: context.source,
      detail: rpcErr.message,
    });

    return {
      isNotification: false,
      response: {
        jsonrpc: '2.0',
        id,
        error: rpcErr,
      },
    };
  }
}
