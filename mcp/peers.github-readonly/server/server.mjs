#!/usr/bin/env node
/**
 * peers.github-readonly — zero-dependency stdio MCP server (UEA R2).
 *
 * Speaks the minimal MCP JSON-RPC 2.0 surface needed for a read-only tool
 * descriptor: initialize / ping / tools/list / tools/call. It never writes to
 * GitHub and never logs the token. The stdio transport is line-delimited
 * JSON-RPC; stdout carries only protocol messages.
 */

import { createInterface } from 'node:readline';

import {
  TOOL_DEFINITIONS,
  callTool,
  createGitHubClient,
} from './github-core.mjs';

const PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = { name: 'peers-github-readonly', version: '0.1.0' };

export function createMcpServer({ client } = {}) {
  const github = client ?? createGitHubClient({
    token: process.env.GITHUB_TOKEN || process.env.GH_TOKEN || undefined,
    apiBase: process.env.GITHUB_API_BASE || undefined,
  });

  async function handleMessage(message) {
    if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0') {
      return { jsonrpc: '2.0', id: message?.id ?? null, error: { code: -32600, message: 'invalid request' } };
    }
    const { id, method, params } = message;
    // Notifications (no id) are accepted and never answered.
    const isNotification = id === undefined || id === null;

    try {
      let result;
      switch (method) {
        case 'initialize':
          result = {
            protocolVersion: PROTOCOL_VERSION,
            capabilities: { tools: { listChanged: false } },
            serverInfo: SERVER_INFO,
          };
          break;
        case 'notifications/initialized':
        case 'initialized':
          return null;
        case 'ping':
          result = {};
          break;
        case 'tools/list':
          result = { tools: TOOL_DEFINITIONS };
          break;
        case 'tools/call': {
          const name = params?.name;
          const args = params?.arguments ?? {};
          try {
            const value = await callTool(github, name, args);
            result = {
              content: [{ type: 'text', text: JSON.stringify(value) }],
              isError: false,
            };
          } catch (error) {
            result = {
              content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }],
              isError: true,
            };
          }
          break;
        }
        default:
          if (isNotification) return null;
          return { jsonrpc: '2.0', id, error: { code: -32601, message: `method not found: ${method}` } };
      }
      if (isNotification) return null;
      return { jsonrpc: '2.0', id, result };
    } catch (error) {
      if (isNotification) return null;
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: error instanceof Error ? error.message : String(error) },
      };
    }
  }

  return { handleMessage };
}

function main() {
  const server = createMcpServer();
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let message;
    try {
      message = JSON.parse(trimmed);
    } catch {
      process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } })}\n`);
      return;
    }
    void server.handleMessage(message).then((response) => {
      if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
    });
  });
  rl.on('close', () => process.exit(0));
}

// Run the stdio loop only when executed directly (not when imported by tests).
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
