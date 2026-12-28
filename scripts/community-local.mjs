import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { communityAPI, handle, initialize } from '../workers/board.ts';

mkdirSync('.wrangler/local', { recursive: true });
const db = new DatabaseSync(process.env.LUGARI_TEST_DB === 'memory' ? ':memory:' : '.wrangler/local/community.sqlite');
const query = (statement, ...args) => db.prepare(statement).all(...args);
db.exec('BEGIN IMMEDIATE');
try {
  initialize(query);
  db.exec('COMMIT');
} catch(error) {
  db.exec('ROLLBACK');
  throw error;
}

const setupPath = '.wrangler/local/owner-setup.txt';
let setupCode = process.env.LUGARI_OWNER_SETUP || '';
if (process.env.LUGARI_TEST_DB === 'memory' && process.env.TEST_STAFF_CODE) {
  const { hash } = await import('bcryptjs');
  query('INSERT INTO owner VALUES(1,?)',await hash(process.env.TEST_STAFF_CODE,11));
} else if (!setupCode && !query('SELECT id FROM owner').length && process.env.LUGARI_TEST_DB !== 'memory') {
  if (!existsSync(setupPath)) writeFileSync(setupPath,crypto.randomUUID(),{flag:'wx',mode:0o600});
  setupCode=readFileSync(setupPath,'utf8').trim();
}

export async function localCommunity(req, res) {
  try {
    const request = new Request('http://' + req.headers.host + req.url, {
      method: req.method, headers: { ...req.headers, 'CF-Connecting-IP': req.socket.remoteAddress },
      ...(req.method === 'POST' ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
    });
    const response = await communityAPI(request, command => {
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = handle(query, command, setupCode);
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
