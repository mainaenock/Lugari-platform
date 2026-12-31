import { flushDirectory } from './directory';
import { DurableObject } from 'cloudflare:workers';
import { communityAPI, handle, initialize, type Command, type Query } from './board';

interface Env {
  DIRECTORY: D1Database;
  ASSETS: Fetcher;
  MEDIA: R2Bucket;
  COMMUNITY: DurableObjectNamespace<Constituency>;
  LUGARI_OWNER_SETUP?: string;
}

export class Constituency extends DurableObject<Env> {
  private readonly query: Query;
  private setupCode = '';

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.query = <T>(statement: string, ...args: (string | number | null)[]) =>
      ctx.storage.sql.exec(statement, ...args).toArray() as T[];
    ctx.blockConcurrencyWhile(async () => {
      this.setupCode = env.LUGARI_OWNER_SETUP || '';
      ctx.storage.transactionSync(() => initialize(this.query));
      await this.scheduleDirectory();
    });
  }

  private async scheduleDirectory() {
    if (!this.query('SELECT 1 FROM directory_queue LIMIT 1').length) return;
    if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now()+1000);
  }

  async alarm() {
    try {
      await flushDirectory(this.query, (statement, rows) => {
        const insert = this.env.DIRECTORY.prepare(statement);
        return this.env.DIRECTORY.batch(rows.map(values => insert.bind(...values)));
      });
    } catch {
      console.error('Directory sync failed. Pending revisions will retry.');
      await this.ctx.storage.setAlarm(Date.now()+60000);
      return;
    }
    await this.scheduleDirectory();
  }

  async run(command: Command) {
    const result = this.ctx.storage.transactionSync(() => handle(this.query, command, this.setupCode));
    if (command.write && !command.prepare) await this.scheduleDirectory();
    return result;
  }
}

const mediaPath = /^\/media\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/;
const cacheControl = 'public, max-age=86400';

function matchesEtag(condition: string | null, etag: string) {
  return condition?.split(',').some(tag => {
    const value = tag.trim().replace(/^W\//, '');
    return value === '*' || value === etag;
  });
}

function hasBody(object: R2Object): object is R2ObjectBody {
  return 'body' in object;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/community') {
      const board = env.COMMUNITY.getByName('lugari');
      return communityAPI(request, command => board.run(command), (key, bytes) =>
        env.MEDIA.put(key, bytes, {httpMetadata:{contentType:'image/webp'}}));
    }
    if (!url.pathname.startsWith('/media/')) return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    if (!mediaPath.test(url.pathname)) return new Response('Not found', { status: 404 });

    const head = request.method === 'HEAD';
    const condition = request.headers.get('If-None-Match');
    // Responsive widths are part of the canonical path. Tracking parameters share the cache entry.
    const cacheKey = new Request(url.origin + url.pathname);
    const cacheRequest = condition
      ? new Request(cacheKey, { headers: { 'If-None-Match': condition } })
      : cacheKey;

    if (!head) {
      const cached = await caches.default.match(cacheRequest);
      if (cached) return cached;
    }

    const key = url.pathname.slice(1);
    const object = head
      ? await env.MEDIA.head(key)
      : await env.MEDIA.get(key, condition ? { onlyIf: cacheRequest.headers } : undefined);
    if (!object) return new Response('Not found', { status: 404 });

    const headers = new Headers({
      'Cache-Control': cacheControl,
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      ETag: object.httpEtag,
    });
    if (head) {
      if (matchesEtag(condition, object.httpEtag)) return new Response(null, { status: 304, headers });
      headers.set('Content-Length', String(object.size));
      return new Response(null, { headers });
    }
    if (!hasBody(object)) return new Response(null, { status: 304, headers });

    headers.set('Content-Length', String(object.size));
    const response = new Response(object.body, { headers });
    ctx.waitUntil(caches.default.put(cacheKey, response.clone()).catch(error => {
      console.warn({ event: 'media_cache_write_failed', path: url.pathname, error: String(error) });
    }));
    return response;
  },
} satisfies ExportedHandler<Env>;
