import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { Readable } from 'node:stream';
import { communityAPI, handle, initialize, staffDigest } from '../workers/board.ts';

mkdirSync('.wrangler/local', { recursive: true });
const db = new DatabaseSync(process.env.LUGARI_TEST_DB === 'memory' ? ':memory:' : '.wrangler/local/community.sqlite');
const query = (statement, ...args) => db.prepare(statement).all(...args);
initialize(query);

export async function localCommunity(req, res) {
  try {
    const key = await staffDigest(process.env.COMMUNITY_STAFF_KEY);
    const request = new Request('http://' + req.headers.host + req.url, {
      method: req.method, headers: { ...req.headers, 'CF-Connecting-IP': req.socket.remoteAddress },
      ...(req.method === 'POST' ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
    });
    const response = await communityAPI(request, command => {
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = handle(query, command, key);
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}
