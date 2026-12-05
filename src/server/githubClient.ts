export interface GitHubRateLimit {
  limit: number;
  remaining: number;
  resetAt: string;
}

export interface GitHubUserProfile {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
  followers: number;
}

const GITHUB_API_BASE = 'https://api.github.com';
const SLUG_REGEX = /^[A-Za-z0-9_.-]+$/;

let lastRateLimit: GitHubRateLimit | null = null;

export function getLastRateLimit(): GitHubRateLimit | null {
  return lastRateLimit;
}

export function validateSlug(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Missing required parameter "${fieldName}".`);
  }
  const trimmed = value.trim();
  if (trimmed === '.' || trimmed === '..' || !SLUG_REGEX.test(trimmed)) {
    throw new Error(`Invalid "${fieldName}" value. Only GitHub owner/repository characters are allowed.`);
  }
  return trimmed;
}

export function validateRepoPath(value: unknown, allowEmpty = true): string {
  if (value === undefined || value === null || value === '') {
    if (allowEmpty) return '';
    throw new Error('Missing required parameter "path".');
  }
  if (typeof value !== 'string') {
    throw new Error('Parameter "path" must be a string.');
  }
  const normalized = value.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '');
  if (!normalized && !allowEmpty) {
    throw new Error('Parameter "path" cannot be empty.');
  }
  const segments = normalized ? normalized.split('/') : [];
  if (segments.some((seg) => seg === '..' || seg === '.' || seg.includes('\0'))) {
    throw new Error('Invalid repository file path.');
  }
  return segments.map((s) => encodeURIComponent(s)).join('/');
}

export function validatePositiveInt(value: unknown, fieldName: string): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error(`Parameter "${fieldName}" must be a positive integer.`);
  }
  return num;
}

export function clampPerPage(value: unknown, defaultVal = 20, maxVal = 50): number {
  if (value === undefined || value === null) return defaultVal;
  const num = Number(value);
  if (!Number.isFinite(num)) return defaultVal;
  return Math.max(1, Math.min(maxVal, Math.floor(num)));
}

async function githubFetch<T>(
  endpointPath: string,
  token?: string,
  init: RequestInit = {}
): Promise<T> {
  const url = `${GITHUB_API_BASE}${endpointPath}`;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'GitHub-MCP-Connector/1.0',
  };

  if (init.body) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...init,
    headers,
  });

  const limit = Number(response.headers.get('x-ratelimit-limit'));
  const remaining = Number(response.headers.get('x-ratelimit-remaining'));
  const reset = Number(response.headers.get('x-ratelimit-reset'));
  if (Number.isFinite(limit) && Number.isFinite(remaining) && Number.isFinite(reset)) {
    lastRateLimit = {
      limit,
      remaining,
      resetAt: new Date(reset * 1000).toISOString(),
    };
  }

  if (!response.ok) {
    let message = `GitHub API returned ${response.status} ${response.statusText}`;
    try {
      const errBody = (await response.json()) as { message?: string };
      if (errBody?.message) {
        message = `GitHub API error (${response.status}): ${errBody.message}`;
      }
    } catch {
      // Ignore JSON parse errors on error bodies
    }
    if (response.status === 401) {
      message += ' — Verify your GitHub token is valid and not expired.';
    } else if (response.status === 404 && !token) {
      message += ' — If this is a private repository, supply a GitHub token.';
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}

export async function getAuthenticatedUser(token?: string, username?: string): Promise<GitHubUserProfile> {
  if (username) {
    const cleanUser = validateSlug(username, 'username');
    return githubFetch<GitHubUserProfile>(`/users/${encodeURIComponent(cleanUser)}`, token);
  }
  if (!token) {
    throw new Error(
      'A GitHub token is required to fetch the currently authenticated user, or provide a "username" parameter for public profiles.'
    );
  }
  return githubFetch<GitHubUserProfile>('/user', token);
}

export async function searchRepositories(
  token: string | undefined,
  query: unknown,
  sort?: unknown,
  perPage?: unknown
) {
  if (typeof query !== 'string' || !query.trim()) {
    throw new Error('Missing required parameter "query".');
  }
  const params = new URLSearchParams({
    q: query.trim(),
    per_page: String(clampPerPage(perPage, 15, 50)),
  });
  if (typeof sort === 'string' && ['stars', 'forks', 'help-wanted-issues', 'updated'].includes(sort)) {
    params.set('sort', sort);
  }

  const data = await githubFetch<{
    total_count: number;
    items: Array<{
      full_name: string;
      description: string | null;
      html_url: string;
      stargazers_count: number;
      forks_count: number;
      language: string | null;
      default_branch: string;
      private: boolean;
      updated_at: string;
    }>;
  }>(`/search/repositories?${params.toString()}`, token);

  return {
    total_count: data.total_count,
    repositories: data.items.map((repo) => ({
      full_name: repo.full_name,
      description: repo.description,
      url: repo.html_url,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      language: repo.language,
      default_branch: repo.default_branch,
      private: repo.private,
      updated_at: repo.updated_at,
    })),
  };
}

export async function listRepositories(
  token: string | undefined,
  owner?: unknown,
  type?: unknown,
  perPage?: unknown
) {
  const limit = String(clampPerPage(perPage, 20, 50));
  const sort = 'updated';
  if (typeof owner === 'string' && owner.trim()) {
    const cleanOwner = validateSlug(owner, 'owner');
    const repoType =
      typeof type === 'string' && ['all', 'owner', 'member', 'public', 'private'].includes(type)
        ? type
        : 'all';
    const params = new URLSearchParams({ sort, per_page: limit, type: repoType });
    const items = await githubFetch<
      Array<{
        full_name: string;
        description: string | null;
        html_url: string;
        stargazers_count: number;
        language: string | null;
        default_branch: string;
        private: boolean;
        updated_at: string;
      }>
    >(`/users/${encodeURIComponent(cleanOwner)}/repos?${params.toString()}`, token);

    return items.map((repo) => ({
      full_name: repo.full_name,
      description: repo.description,
      url: repo.html_url,
      stars: repo.stargazers_count,
      language: repo.language,
      default_branch: repo.default_branch,
      private: repo.private,
      updated_at: repo.updated_at,
    }));
  }

  if (!token) {
    throw new Error(
      'Provide an "owner" username/organization for public repositories, or authenticate with a GitHub token to list your own repositories.'
    );
  }

  const params = new URLSearchParams({ sort, per_page: limit, affiliation: 'owner,collaborator,organization_member' });
  const items = await githubFetch<
    Array<{
      full_name: string;
      description: string | null;
      html_url: string;
      stargazers_count: number;
      language: string | null;
      default_branch: string;
      private: boolean;
      updated_at: string;
    }>
  >(`/user/repos?${params.toString()}`, token);

  return items.map((repo) => ({
    full_name: repo.full_name,
    description: repo.description,
    url: repo.html_url,
    stars: repo.stargazers_count,
    language: repo.language,
    default_branch: repo.default_branch,
    private: repo.private,
    updated_at: repo.updated_at,
  }));
}

export async function getRepository(token: string | undefined, owner: unknown, repo: unknown) {
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  const data = await githubFetch<{
    full_name: string;
    description: string | null;
    html_url: string;
    homepage: string | null;
    stargazers_count: number;
    forks_count: number;
    open_issues_count: number;
    language: string | null;
    default_branch: string;
    topics?: string[];
    license?: { spdx_id?: string; name?: string } | null;
    private: boolean;
    created_at: string;
    updated_at: string;
  }>(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}`, token);

  return {
    full_name: data.full_name,
    description: data.description,
    url: data.html_url,
    homepage: data.homepage,
    stars: data.stargazers_count,
    forks: data.forks_count,
    open_issues: data.open_issues_count,
    language: data.language,
    default_branch: data.default_branch,
    topics: data.topics ?? [],
    license: data.license?.spdx_id ?? data.license?.name ?? null,
    private: data.private,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}

export async function listDirectory(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  path?: unknown,
  ref?: unknown
) {
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  const cleanPath = validateRepoPath(path, true);
  const params = new URLSearchParams();
  if (typeof ref === 'string' && ref.trim()) {
    params.set('ref', ref.trim());
  }
  const qs = params.toString() ? `?${params.toString()}` : '';
  const suffix = cleanPath ? `/${cleanPath}` : '';

  const data = await githubFetch<
    | Array<{ name: string; path: string; type: string; size: number; sha: string; html_url: string }>
    | { name: string; path: string; type: string; size: number; sha: string; html_url: string }
  >(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/contents${suffix}${qs}`, token);

  const entries = Array.isArray(data) ? data : [data];
  return entries.map((item) => ({
    name: item.name,
    path: item.path,
    type: item.type,
    size: item.size,
    sha: item.sha,
    url: item.html_url,
  }));
}

export async function getFileContents(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  path: unknown,
  ref?: unknown
) {
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  const cleanPath = validateRepoPath(path, false);
  const params = new URLSearchParams();
  if (typeof ref === 'string' && ref.trim()) {
    params.set('ref', ref.trim());
  }
  const qs = params.toString() ? `?${params.toString()}` : '';

  const data = await githubFetch<{
    name: string;
    path: string;
    sha: string;
    size: number;
    type: string;
    encoding?: string;
    content?: string;
    html_url: string;
  }>(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/contents/${cleanPath}${qs}`, token);

  if (Array.isArray(data)) {
    throw new Error('The specified path is a directory. Use "github_list_directory" to browse directory entries.');
  }

  let decodedContent = '';
  if (data.content && data.encoding === 'base64') {
    decodedContent = Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
  } else if (data.content) {
    decodedContent = data.content;
  }

  return {
    name: data.name,
    path: data.path,
    sha: data.sha,
    size: data.size,
    url: data.html_url,
    content: decodedContent,
  };
}

export async function searchCode(
  token: string | undefined,
  query: unknown,
  owner?: unknown,
  repo?: unknown,
  perPage?: unknown
) {
  if (!token) {
    throw new Error('GitHub Code Search requires an authenticated GitHub token.');
  }
  if (typeof query !== 'string' || !query.trim()) {
    throw new Error('Missing required parameter "query".');
  }
  let fullQuery = query.trim();
  if (typeof owner === 'string' && owner.trim()) {
    const cleanOwner = validateSlug(owner, 'owner');
    if (typeof repo === 'string' && repo.trim()) {
      const cleanRepo = validateSlug(repo, 'repo');
      fullQuery += ` repo:${cleanOwner}/${cleanRepo}`;
    } else {
      fullQuery += ` user:${cleanOwner}`;
    }
  }

  const params = new URLSearchParams({
    q: fullQuery,
    per_page: String(clampPerPage(perPage, 15, 30)),
  });

  const data = await githubFetch<{
    total_count: number;
    items: Array<{
      name: string;
      path: string;
      html_url: string;
      repository: { full_name: string };
    }>;
  }>(`/search/code?${params.toString()}`, token);

  return {
    total_count: data.total_count,
    matches: data.items.map((item) => ({
      repository: item.repository.full_name,
      path: item.path,
      name: item.name,
      url: item.html_url,
    })),
  };
}

export async function listCommits(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  sha?: unknown,
  perPage?: unknown
) {
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  const params = new URLSearchParams({
    per_page: String(clampPerPage(perPage, 15, 50)),
  });
  if (typeof sha === 'string' && sha.trim()) {
    params.set('sha', sha.trim());
  }

  const items = await githubFetch<
    Array<{
      sha: string;
      html_url: string;
      commit: {
        message: string;
        author: { name?: string; email?: string; date?: string } | null;
      };
      author: { login: string } | null;
    }>
  >(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/commits?${params.toString()}`, token);

  return items.map((c) => ({
    sha: c.sha.slice(0, 7),
    full_sha: c.sha,
    message: c.commit.message,
    author: c.author?.login ?? c.commit.author?.name ?? 'unknown',
    date: c.commit.author?.date ?? null,
    url: c.html_url,
  }));
}

export async function listIssues(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  state?: unknown,
  labels?: unknown,
  perPage?: unknown
) {
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  const issueState = typeof state === 'string' && ['open', 'closed', 'all'].includes(state) ? state : 'open';
  const params = new URLSearchParams({
    state: issueState,
    per_page: String(clampPerPage(perPage, 20, 50)),
  });
  if (typeof labels === 'string' && labels.trim()) {
    params.set('labels', labels.trim());
  }

  const items = await githubFetch<
    Array<{
      number: number;
      title: string;
      state: string;
      html_url: string;
      user: { login: string } | null;
      labels: Array<{ name?: string }>;
      comments: number;
      created_at: string;
      updated_at: string;
      pull_request?: unknown;
    }>
  >(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/issues?${params.toString()}`, token);

  return items
    .filter((item) => !item.pull_request)
    .map((issue) => ({
      number: issue.number,
      title: issue.title,
      state: issue.state,
      author: issue.user?.login ?? 'unknown',
      labels: issue.labels.map((l) => l.name).filter(Boolean),
      comments: issue.comments,
      created_at: issue.created_at,
      updated_at: issue.updated_at,
      url: issue.html_url,
    }));
}

export async function getIssue(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  issueNumber: unknown
) {
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  const num = validatePositiveInt(issueNumber, 'issue_number');

  const [issue, comments] = await Promise.all([
    githubFetch<{
      number: number;
      title: string;
      state: string;
      body: string | null;
      html_url: string;
      user: { login: string } | null;
      labels: Array<{ name?: string }>;
      created_at: string;
      updated_at: string;
    }>(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/issues/${num}`, token),
    githubFetch<
      Array<{
        id: number;
        user: { login: string } | null;
        body: string;
        created_at: string;
      }>
    >(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/issues/${num}/comments?per_page=20`, token),
  ]);

  return {
    number: issue.number,
    title: issue.title,
    state: issue.state,
    author: issue.user?.login ?? 'unknown',
    labels: issue.labels.map((l) => l.name).filter(Boolean),
    body: issue.body ?? '',
    created_at: issue.created_at,
    updated_at: issue.updated_at,
    url: issue.html_url,
    comments: comments.map((c) => ({
      id: c.id,
      author: c.user?.login ?? 'unknown',
      body: c.body,
      created_at: c.created_at,
    })),
  };
}

export async function createIssue(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  title: unknown,
  body?: unknown,
  labels?: unknown
) {
  if (!token) {
    throw new Error('Creating a GitHub issue requires an authenticated GitHub token.');
  }
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  if (typeof title !== 'string' || !title.trim()) {
    throw new Error('Missing required parameter "title".');
  }

  const payload: Record<string, unknown> = {
    title: title.trim(),
  };
  if (typeof body === 'string') {
    payload.body = body;
  }
  if (Array.isArray(labels)) {
    payload.labels = labels.filter((l): l is string => typeof l === 'string' && l.trim().length > 0);
  }

  const created = await githubFetch<{
    number: number;
    title: string;
    state: string;
    html_url: string;
  }>(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/issues`, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return {
    number: created.number,
    title: created.title,
    state: created.state,
    url: created.html_url,
  };
}

export async function addIssueComment(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  issueNumber: unknown,
  body: unknown
) {
  if (!token) {
    throw new Error('Commenting on a GitHub issue requires an authenticated GitHub token.');
  }
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  const num = validatePositiveInt(issueNumber, 'issue_number');
  if (typeof body !== 'string' || !body.trim()) {
    throw new Error('Missing required parameter "body".');
  }

  const created = await githubFetch<{
    id: number;
    html_url: string;
    created_at: string;
  }>(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/issues/${num}/comments`, token, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });

  return {
    id: created.id,
    url: created.html_url,
    created_at: created.created_at,
  };
}

export async function listPullRequests(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  state?: unknown,
  perPage?: unknown
) {
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  const prState = typeof state === 'string' && ['open', 'closed', 'all'].includes(state) ? state : 'open';
  const params = new URLSearchParams({
    state: prState,
    per_page: String(clampPerPage(perPage, 20, 50)),
  });

  const items = await githubFetch<
    Array<{
      number: number;
      title: string;
      state: string;
      draft: boolean;
      html_url: string;
      user: { login: string } | null;
      head: { ref: string };
      base: { ref: string };
      created_at: string;
      updated_at: string;
    }>
  >(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/pulls?${params.toString()}`, token);

  return items.map((pr) => ({
    number: pr.number,
    title: pr.title,
    state: pr.state,
    draft: pr.draft,
    author: pr.user?.login ?? 'unknown',
    head: pr.head.ref,
    base: pr.base.ref,
    created_at: pr.created_at,
    updated_at: pr.updated_at,
    url: pr.html_url,
  }));
}

export async function createOrUpdateFile(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  path: unknown,
  message: unknown,
  content: unknown,
  branch?: unknown,
  sha?: unknown
) {
  if (!token) {
    throw new Error('Creating or updating repository files requires an authenticated GitHub token.');
  }
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  const cleanPath = validateRepoPath(path, false);
  if (typeof message !== 'string' || !message.trim()) {
    throw new Error('Missing required parameter "message" (commit message).');
  }
  if (typeof content !== 'string') {
    throw new Error('Missing required parameter "content".');
  }

  let resolvedSha = typeof sha === 'string' && sha.trim() ? sha.trim() : undefined;
  if (!resolvedSha) {
    try {
      const existing = await githubFetch<{ sha?: string }>(
        `/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/contents/${cleanPath}${
          typeof branch === 'string' && branch.trim() ? `?ref=${encodeURIComponent(branch.trim())}` : ''
        }`,
        token
      );
      if (!Array.isArray(existing) && existing?.sha) {
        resolvedSha = existing.sha;
      }
    } catch {
      // File does not exist yet; proceed with creation
    }
  }

  const payload: Record<string, unknown> = {
    message: message.trim(),
    content: Buffer.from(content, 'utf8').toString('base64'),
  };
  if (typeof branch === 'string' && branch.trim()) {
    payload.branch = branch.trim();
  }
  if (resolvedSha) {
    payload.sha = resolvedSha;
  }

  const result = await githubFetch<{
    content: { path: string; sha: string; html_url: string };
    commit: { sha: string; message: string; html_url: string };
  }>(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/contents/${cleanPath}`, token, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

  return {
    path: result.content.path,
    file_sha: result.content.sha,
    commit_sha: result.commit.sha,
    commit_url: result.commit.html_url,
    file_url: result.content.html_url,
  };
}

export async function createPullRequest(
  token: string | undefined,
  owner: unknown,
  repo: unknown,
  title: unknown,
  head: unknown,
  base: unknown,
  body?: unknown,
  draft?: unknown
) {
  if (!token) {
    throw new Error('Creating a pull request requires an authenticated GitHub token.');
  }
  const cleanOwner = validateSlug(owner, 'owner');
  const cleanRepo = validateSlug(repo, 'repo');
  if (typeof title !== 'string' || !title.trim()) {
    throw new Error('Missing required parameter "title".');
  }
  if (typeof head !== 'string' || !head.trim()) {
    throw new Error('Missing required parameter "head" (source branch).');
  }
  if (typeof base !== 'string' || !base.trim()) {
    throw new Error('Missing required parameter "base" (target branch).');
  }

  const payload: Record<string, unknown> = {
    title: title.trim(),
    head: head.trim(),
    base: base.trim(),
    draft: Boolean(draft),
  };
  if (typeof body === 'string') {
    payload.body = body;
  }

  const created = await githubFetch<{
    number: number;
    title: string;
    state: string;
    html_url: string;
  }>(`/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/pulls`, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return {
    number: created.number,
    title: created.title,
    state: created.state,
    url: created.html_url,
  };
}
