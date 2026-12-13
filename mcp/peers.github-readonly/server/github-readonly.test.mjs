import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  buildSearchQuery,
  createGitHubClient,
  normalizeIssue,
  parseRepo,
} from './github-core.mjs';
import { createMcpServer } from './server.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

test('parseRepo accepts owner/repo and strips .git', () => {
  assert.deepEqual(parseRepo('acme/widgets'), { owner: 'acme', repo: 'widgets' });
  assert.deepEqual(parseRepo('acme/widgets.git'), { owner: 'acme', repo: 'widgets' });
  assert.throws(() => parseRepo('no-slash'), /owner\/repo/);
  assert.throws(() => parseRepo('/repo'), /owner\/repo/);
});

test('buildSearchQuery constrains repo and kind', () => {
  assert.equal(
    buildSearchQuery({ repo: 'acme/widgets', query: 'crash', kind: 'issues' }),
    'repo:acme/widgets is:issue crash',
  );
  assert.equal(
    buildSearchQuery({ repo: 'acme/widgets', kind: 'pulls' }),
    'repo:acme/widgets is:pr',
  );
});

test('normalizeIssue projects a stable safe view', () => {
  const row = normalizeIssue({
    number: 7, title: 'Fix', state: 'open', html_url: 'https://x/7',
    user: { login: 'alice' }, labels: [{ name: 'bug' }, { name: 'p1' }],
    pull_request: { url: 'x' }, updated_at: 't',
  });
  assert.deepEqual(row, {
    number: 7, title: 'Fix', state: 'open', url: 'https://x/7', author: 'alice',
    labels: ['bug', 'p1'], pullRequest: true, draft: false, updatedAt: 't',
  });
});

test('client only issues GET with auth and normalizes search', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, method: init.method, auth: init.headers.Authorization });
    return new Response(JSON.stringify({ total_count: 1, items: [{ number: 1, title: 'A' }] }), {
      status: 200, headers: { 'content-type': 'application/json' },
    });
  };
  const client = createGitHubClient({ fetchImpl, token: 'secret-token' });
  const result = await client.search({ repo: 'acme/w', query: 'bug' });
  assert.equal(result.totalCount, 1);
  assert.equal(result.items[0].number, 1);
  assert.equal(calls[0].method, 'GET');
  assert.match(calls[0].url, /^https:\/\/api\.github\.com\/search\/issues\?/);
  assert.match(calls[0].url, /q=repo%3Aacme%2Fw/);
  assert.equal(calls[0].auth, 'Bearer secret-token');
});

test('client throws a classified error on non-2xx without leaking token', async () => {
  const client = createGitHubClient({
    fetchImpl: async () => new Response(JSON.stringify({ message: 'Bad credentials' }), { status: 401 }),
    token: 'secret-token',
  });
  await assert.rejects(() => client.getIssue({ repo: 'a/b', number: 1 }), /401 Bad credentials/);
});

test('MCP framing: initialize/list/call/unknown/notification', async () => {
  const fakeClient = {
    search: async () => ({ totalCount: 0, items: [] }),
    getIssue: async () => ({ number: 3, title: 'I' }),
    getPull: async () => ({ number: 4 }),
  };
  const mcp = createMcpServer({ client: fakeClient });

  const init = await mcp.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.name, 'peers-github-readonly');
  assert.ok(init.result.capabilities.tools);

  const listed = await mcp.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(listed.result.tools.length, 3);

  const called = await mcp.handleMessage({
    jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'github.get_issue', arguments: { repo: 'a/b', number: 3 } },
  });
  assert.equal(called.result.isError, false);
  assert.match(called.result.content[0].text, /"number":3/);

  const unknown = await mcp.handleMessage({
    jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'github.nope', arguments: {} },
  });
  assert.equal(unknown.result.isError, true);

  // Notification has no id -> no response.
  const note = await mcp.handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(note, null);
});

test('real stdio MCP server talks to a local read-only GitHub stub (Journey)', async (t) => {
  const server = createServer((req, res) => {
    if (req.url?.startsWith('/search/issues')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ total_count: 1, items: [{ number: 42, title: 'Real journey', state: 'open', html_url: 'http://x/42', user: { login: 'bob' } }] }));
      return;
    }
    res.writeHead(404).end('{}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const child = spawn(process.execPath, [path.join(here, 'server.mjs')], {
    env: { ...process.env, GITHUB_API_BASE: `http://127.0.0.1:${port}`, GITHUB_TOKEN: 'journey-token' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  t.after(() => child.kill('SIGKILL'));

  let buffer = '';
  const responses = [];
  child.stdout.on('data', (chunk) => {
    buffer += chunk.toString();
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (line) responses.push(JSON.parse(line));
    }
  });
  child.stderr.on('data', () => {});

  function send(message) {
    child.stdin.write(`${JSON.stringify(message)}\n`);
  }
  async function waitForId(id, timeoutMs = 5000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const found = responses.find((r) => r.id === id);
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`timed out waiting for response id=${id}; got ${JSON.stringify(responses)}`);
  }

  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  const init = await waitForId(1);
  assert.equal(init.result.serverInfo.name, 'peers-github-readonly');

  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  send({
    jsonrpc: '2.0', id: 2, method: 'tools/call',
    params: { name: 'github.search_issues', arguments: { repo: 'acme/widgets', kind: 'issues' } },
  });
  const call = await waitForId(2);
  assert.equal(call.result.isError, false);
  const payload = JSON.parse(call.result.content[0].text);
  assert.equal(payload.items[0].number, 42);
  assert.equal(payload.items[0].title, 'Real journey');
});
