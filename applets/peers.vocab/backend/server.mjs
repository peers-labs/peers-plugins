// peers.vocab independent backend process (D17 topology: local-process/sidecar).
//
// Dependency-free Node HTTP service. The Host launches and supervises this
// process; the managed gateway proxy only forwards allowlisted /sync/* paths.
// State is in-memory for the reference slice; persistence is a later step.

import { createServer } from 'node:http';
import { schedule, newCard } from './srs.mjs';

export function createVocabServer(store = new Map(), now = Date.now) {
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'GET' && url.pathname === '/health') {
        return json(res, 200, { ok: true, service: 'peers.vocab-backend' });
      }

      if (req.method === 'POST' && url.pathname === '/sync/cards') {
        const body = await readJson(req);
        const card = newCard(body.id, body.word, now());
        store.set(card.id, card);
        return json(res, 201, card);
      }

      const gradeMatch = /^\/sync\/cards\/([^/]+)\/grade$/.exec(url.pathname);
      if (req.method === 'POST' && gradeMatch) {
        const id = decodeURIComponent(gradeMatch[1]);
        const card = store.get(id);
        if (!card) return json(res, 404, { error: 'card_not_found', id });
        const body = await readJson(req);
        const updated = schedule(card, body.grade, now());
        store.set(id, updated);
        return json(res, 200, updated);
      }

      if (req.method === 'GET' && url.pathname === '/sync/due') {
        const cards = [...store.values()].filter((c) => c.dueAt <= now());
        return json(res, 200, { cards });
      }

      return json(res, 404, { error: 'not_found', path: url.pathname });
    } catch (error) {
      return json(res, 400, { error: 'bad_request', message: String(error?.message ?? error) });
    }
  });
}

function json(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) reject(new Error('body too large'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

// Run directly: node server.mjs [port]
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? process.argv[2] ?? 0);
  const server = createVocabServer();
  server.listen(port, '127.0.0.1', () => {
    const address = server.address();
    process.stdout.write(`peers.vocab-backend listening on ${address.port}\n`);
  });
}
