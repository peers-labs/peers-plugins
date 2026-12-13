/**
 * peers.github-readonly — pure GitHub read-only core (UEA R2 / C4 B2).
 *
 * Zero-dependency. All network access goes through an injectable fetch so the
 * behaviour is hermetic and testable. The client only ever issues GET requests
 * to the GitHub REST API and never logs or serialises the token.
 */

export const DEFAULT_API_BASE = 'https://api.github.com';

/** Validate `owner/repo` (or `owner/repo.git`) and split it. */
export function parseRepo(repo) {
  if (typeof repo !== 'string') {
    throw new Error('repo is required as "owner/repo"');
  }
  const cleaned = repo.trim().replace(/\.git$/, '');
  const parts = cleaned.split('/');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error('repo must be "owner/repo"');
  }
  return { owner: parts[0], repo: parts[1] };
}

/**
 * Build the GitHub search query for issues and pull requests. The caller's
 * free-text query is constrained to the repository and (optionally) the type.
 */
export function buildSearchQuery({ repo, query = '', kind = 'issues' }) {
  const { owner, repo: name } = parseRepo(repo);
  const terms = [`repo:${owner}/${name}`];
  if (kind === 'pulls') terms.push('is:pr');
  else if (kind === 'issues') terms.push('is:issue');
  const trimmed = query.trim();
  if (trimmed) terms.push(trimmed);
  return terms.join(' ');
}

function numberParam(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error('number must be a positive integer');
  }
  return n;
}

/** Project a GitHub issue/PR payload to a small, stable, safe view. */
export function normalizeIssue(item) {
  if (!item || typeof item !== 'object') return null;
  return {
    number: item.number,
    title: item.title ?? '',
    state: item.state ?? '',
    url: item.html_url ?? '',
    author: item.user?.login ?? null,
    labels: Array.isArray(item.labels) ? item.labels.map((label) => label.name).filter(Boolean) : [],
    pullRequest: Boolean(item.pull_request),
    draft: Boolean(item.draft),
    updatedAt: item.updated_at ?? null,
  };
}

export function normalizeSearchResult(payload) {
  return {
    totalCount: typeof payload?.total_count === 'number' ? payload.total_count : 0,
    items: Array.isArray(payload?.items) ? payload.items.map(normalizeIssue).filter(Boolean) : [],
  };
}

/**
 * Create a read-only GitHub client.
 * @param {object} options
 * @param {typeof fetch} [options.fetchImpl]
 * @param {string} [options.token]
 * @param {string} [options.apiBase]
 */
export function createGitHubClient({ fetchImpl = globalThis.fetch, token, apiBase = DEFAULT_API_BASE } = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('a fetch implementation is required');
  }
  const base = apiBase.replace(/\/+$/, '');

  async function get(path) {
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'peers-github-readonly-mcp/0.1.0',
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetchImpl(`${base}${path}`, { method: 'GET', headers });
    const text = await response.text();
    let body = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = { raw: text };
      }
    }
    if (!response.ok) {
      const message = body?.message || `GitHub API ${response.status}`;
      const error = new Error(`github_readonly_request_failed: ${response.status} ${message}`);
      error.status = response.status;
      throw error;
    }
    return body;
  }

  return {
    async search({ repo, query, kind, perPage = 20 }) {
      const q = encodeURIComponent(buildSearchQuery({ repo, query, kind }));
      const limit = Math.min(Math.max(Number(perPage) || 20, 1), 100);
      const payload = await get(`/search/issues?q=${q}&per_page=${limit}&sort=updated&order=desc`);
      return normalizeSearchResult(payload);
    },
    async getIssue({ repo, number }) {
      const { owner, repo: name } = parseRepo(repo);
      const n = numberParam(number);
      return normalizeIssue(await get(`/repos/${owner}/${name}/issues/${n}`));
    },
    async getPull({ repo, number }) {
      const { owner, repo: name } = parseRepo(repo);
      const n = numberParam(number);
      const item = await get(`/repos/${owner}/${name}/pulls/${n}`);
      return normalizeIssue({ ...item, pull_request: {} });
    },
  };
}

/** The three read-only tools exposed over MCP. */
export const TOOL_DEFINITIONS = [
  {
    name: 'github.search_issues',
    description: 'Search issues and pull requests in one repository (read-only).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: { type: 'string', description: 'owner/repo' },
        query: { type: 'string', description: 'Optional free-text filter.' },
        kind: { type: 'string', enum: ['issues', 'pulls'], default: 'issues' },
        perPage: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
      },
      required: ['repo'],
      additionalProperties: false,
    },
  },
  {
    name: 'github.get_issue',
    description: 'Get one issue by number (read-only).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: { type: 'string' },
        number: { type: 'integer', minimum: 1 },
      },
      required: ['repo', 'number'],
      additionalProperties: false,
    },
  },
  {
    name: 'github.get_pull',
    description: 'Get one pull request by number (read-only).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: { type: 'string' },
        number: { type: 'integer', minimum: 1 },
      },
      required: ['repo', 'number'],
      additionalProperties: false,
    },
  },
];

export async function callTool(client, name, args = {}) {
  switch (name) {
    case 'github.search_issues':
      return client.search(args);
    case 'github.get_issue':
      return client.getIssue(args);
    case 'github.get_pull':
      return client.getPull(args);
    default: {
      const error = new Error(`unknown_tool: ${name}`);
      error.code = -32601;
      throw error;
    }
  }
}
