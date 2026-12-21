// A constituency has one shared feed, resident directory and moderation queue.
// Both the Worker and the local preview call these synchronous SQLite operations.
export type Query = <T>(statement: string, ...args: (string | number | null)[]) => T[];
type Profile = { id: number; name: string; staff: number };
type Entry = { id: number; author: number; ward: string; kind: string; parent: number | null };
type Payload = Record<string, unknown>;
export type Command = { data: Payload; session: string; next: string; key: string; source: string; write: boolean };
type Result = { status: number; body: object };
const fail = (status: number, error: string): Result => ({ status, body: { error } });
const ok = (body: object = {}): Result => ({ status: 200, body });
const wards = ['lumakanda', 'lugari', 'mautuma', 'chekalini', 'chevaywa', 'lwandeti'];
const day = 86400000;

export function initialize(sql: Query) {
  sql('CREATE TABLE IF NOT EXISTS residents(id INTEGER PRIMARY KEY, name TEXT NOT NULL, key TEXT UNIQUE NOT NULL, staff INTEGER NOT NULL DEFAULT 0)');
  sql('CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, resident INTEGER REFERENCES residents, expires INTEGER)');
  sql('CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires)');
  sql('CREATE TABLE IF NOT EXISTS members(resident INTEGER REFERENCES residents, ward TEXT, PRIMARY KEY(resident, ward))');
  sql(`CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY AUTOINCREMENT, author INTEGER REFERENCES residents,
    ward TEXT NOT NULL, kind TEXT NOT NULL, title TEXT, body TEXT NOT NULL, created INTEGER NOT NULL, parent INTEGER REFERENCES entries ON DELETE CASCADE)`);
  sql('CREATE INDEX IF NOT EXISTS threads ON entries(parent, id)');
  sql('CREATE INDEX IF NOT EXISTS local_threads ON entries(ward, parent, id)');
  sql('CREATE TABLE IF NOT EXISTS likes(entry INTEGER REFERENCES entries ON DELETE CASCADE, resident INTEGER REFERENCES residents, PRIMARY KEY(entry, resident))');
  sql('CREATE TABLE IF NOT EXISTS reports(entry INTEGER REFERENCES entries ON DELETE CASCADE, resident INTEGER REFERENCES residents, reason TEXT, PRIMARY KEY(entry, resident))');
  sql('CREATE TABLE IF NOT EXISTS limits(bucket TEXT PRIMARY KEY, until INTEGER, count INTEGER)');
  sql('CREATE INDEX IF NOT EXISTS limit_expiry ON limits(until)');
  if (!sql('SELECT id FROM residents WHERE id=1').length) {
    sql("INSERT INTO residents(id,name,key,staff) VALUES(1,'Lugari.ke','site',1)");
    sql("INSERT INTO entries(author,ward,kind,title,body,created) VALUES(1,'','welcome',?,?,?)",
      'What would you improve in your ward?', 'Tell us one change you would like to see, and where. You can reply here or start a discussion in your ward group.', Date.now());
  }
}

const clean = (input: unknown) => typeof input === 'string' ? input.trim() : '';
const positive = (input: unknown) => typeof input === 'number' && Number.isSafeInteger(input) && input > 0 ? input : 0;

export function handle(sql: Query, command: Command, staffKey: string): Result {
  const { data, session, next, key, source, write } = command;
  const action = data.action;
  const ward = clean(data.ward);
  const now = Date.now();
  const [user] = sql<Profile>(`SELECT r.id,r.name,r.staff FROM sessions s JOIN residents r ON r.id=s.resident
    WHERE s.token<>'' AND s.token=? AND s.expires>? AND (r.staff=0 OR (r.key<>'' AND r.key=?))`, session, now, staffKey);
  if (ward && !wards.includes(ward)) return fail(400, 'Choose a ward.');
  const joined = (slug: string) => Boolean(user && sql('SELECT 1 FROM members WHERE resident=? AND ward=?', user.id, slug).length);
  const id = positive(data.id);

  if (!write) {
    const view = clean(data.view);
    if (view === 'reports' && !user?.staff) return fail(403, 'Staff sign-in required.');
    const me = user ? { ...user, groups: sql<{ward: string}>('SELECT ward FROM members WHERE resident=?', user.id).map(row => row.ward) } : null;
    const groups = sql('SELECT ward, COUNT(*) AS total FROM members GROUP BY ward');
    if (view === 'groups') return ok({ me, groups, entries: [], more: false });
    const conditions = [];
    const args: (string | number)[] = [];
    if (view === 'replies') {
      conditions.push('e.parent=?');
      args.push(id);
    } else if (view === 'reports') {
      conditions.push('EXISTS (SELECT 1 FROM reports WHERE entry=e.id)');
    } else {
      conditions.push('e.parent IS NULL');
      if (view === 'announcements') conditions.push("e.kind='notice'");
      if (ward) {
        conditions.push("(e.ward=? OR (e.kind='notice' AND e.ward=''))");
        args.push(ward);
      }
    }
    if (positive(data.before)) {
      conditions.push('e.id<?');
      args.push(positive(data.before));
    }
    const rows = sql(`SELECT e.id,e.ward,e.kind,e.title,e.body,e.created,e.parent,r.name,r.staff,
      (e.author=?) AS mine, (SELECT count(*) FROM likes WHERE entry=e.id) AS likes,
      EXISTS(SELECT 1 FROM likes WHERE entry=e.id AND resident=?) AS liked,
      (SELECT count(*) FROM entries WHERE parent=e.id) AS replies,
      EXISTS(SELECT 1 FROM reports WHERE entry=e.id AND resident=?) AS reported
      ${view === 'reports' ? ', (SELECT group_concat(DISTINCT reason) FROM reports WHERE entry=e.id) AS reasons' : ''}
      FROM entries e JOIN residents r ON r.id=e.author WHERE ${conditions.join(' AND ')} ORDER BY e.id DESC LIMIT 16`,
      user?.id ?? 0, user?.id ?? 0, user?.id ?? 0, ...args);
    return ok({ me, groups, entries: rows.slice(0, 15), more: rows.length > 15 });
  }

  sql('DELETE FROM limits WHERE until<=?', now);
  function limited(bucket: string, maximum: number, duration: number) {
    const [state] = sql<{count: number}>(`INSERT INTO limits(bucket,until,count) VALUES(?,?,1)
      ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count`, bucket, now + duration);
    return state.count > maximum;
  }
  if (action === 'logout') {
    sql('DELETE FROM sessions WHERE token=?', session);
    return ok();
  }
  if (action === 'login' || action === 'register') {
    if (!key || !next) return fail(400, 'Invalid request.');
    if (limited('login:' + source, 20, 600000)) return fail(429, 'Please wait a few minutes and try again.');
    if (action === 'register') {
      const name = clean(data.name).normalize('NFKC').replace(/\s+/g, ' ');
      if (!ward || !/^[\p{L}\p{M} .’'-]{2,50}$/u.test(name) || !/\p{L}/u.test(name) ||
        /official|lugari\s*\.?\s*ke|staff|admin|moderator|serikali|rasmi/i.test(name)) return fail(400, 'Use your name and choose your ward.');
      if (limited('register:' + source, 8, 3600000)) return fail(429, 'Please wait before creating another account.');
      sql('INSERT INTO residents(name,key) VALUES(?,?)', name, key);
      sql('INSERT INTO members(resident,ward) SELECT id,? FROM residents WHERE key=?', ward, key);
    } else if (staffKey && key === staffKey) {
      sql("INSERT OR IGNORE INTO residents(name,key,staff) VALUES('Lugari.ke',?,1)", key);
    }
    const [account] = sql<Profile>('SELECT id,staff FROM residents WHERE key=? AND (staff=0 OR key=?)', key, staffKey);
    if (!account) return fail(401, 'Check your private code and try again.');
    sql('DELETE FROM sessions WHERE expires<=? OR token=?', now, session);
    sql('INSERT INTO sessions(token,resident,expires) VALUES(?,?,?)', next, account.id, now + (account.staff ? 8 * 3600000 : 30 * day));
    return ok();
  }
  if (!user) return fail(401, 'Sign in to take part.');
  if (limited('activity:' + user.id, 60, 60000)) return fail(429, 'Please wait a minute and try again.');
  if (action === 'join' || action === 'leave') {
    if (!ward) return fail(400, 'Choose a ward.');
    sql(action === 'join' ? 'INSERT OR IGNORE INTO members(resident,ward) VALUES(?,?)' :
      'DELETE FROM members WHERE resident=? AND ward=?', user.id, ward);
    return ok();
  }
  const [target] = sql<Entry>('SELECT id,author,ward,kind,parent FROM entries WHERE id=?', id);
  if (action === 'publish' || action === 'announce' || action === 'reply') {
    const notice = action === 'announce';
    const reply = action === 'reply';
    if (notice && !user.staff) return fail(403, 'Staff sign-in required.');
    if (reply && (!target || target.parent || target.kind === 'notice')) return fail(400, 'This discussion is closed.');
    const destination = reply ? target.ward : ward;
    if (!notice && !reply && !destination) return fail(400, 'Choose a ward.');
    if (!user.staff && destination && !joined(destination)) return fail(403, 'Join this group to take part.');
    const body = clean(data.body);
    const title = notice ? clean(data.title) : '';
    if (!body || body.length > 1500 || title.length > 100 || (notice && !title)) return fail(400, 'Check the length of your message.');
    if (limited('posts:' + user.id, 8, 60000)) return fail(429, 'Please wait a minute and try again.');
    sql('INSERT INTO entries(author,ward,kind,title,body,created,parent) VALUES(?,?,?,?,?,?,?)',
      user.id, destination, notice ? 'notice' : reply ? 'reply' : 'post', title, body, now, reply ? id : null);
    return ok();
  }
  if (!target) return fail(404, 'This message is no longer available.');
  switch (action) {
    case 'like':
      sql('INSERT OR IGNORE INTO likes(entry,resident) VALUES(?,?)', id, user.id);
      break;
    case 'unlike':
      sql('DELETE FROM likes WHERE entry=? AND resident=?', id, user.id);
      break;
    case 'report':
      if (!['Spam', 'Harassment', 'Misleading information', 'Other'].includes(clean(data.reason))) return fail(400, 'Choose a reason.');
      sql('INSERT OR IGNORE INTO reports(entry,resident,reason) VALUES(?,?,?)', id, user.id, clean(data.reason));
      break;
    case 'dismiss':
      if (!user.staff) return fail(403, 'Staff sign-in required.');
      sql('DELETE FROM reports WHERE entry=?', id);
      break;
    case 'remove':
      if (!user.staff && user.id !== target.author) return fail(403, 'You cannot remove this message.');
      sql('DELETE FROM entries WHERE id=?', id);
      break;
    default: return fail(400, 'Unknown action.');
  }
  return ok();
}

const hex = (bytes: Uint8Array) => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
const token = () => hex(crypto.getRandomValues(new Uint8Array(16)));
async function digest(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
}
export const staffDigest = async (secret?: string) => secret && secret.length >= 32 ? digest(secret) : '';

export async function communityAPI(request: Request, dispatch: (command: Command) => Result | Promise<Result>) {
  const url = new URL(request.url);
  const headers = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  const write = request.method === 'POST';
  const reject = (status: number) => Response.json({ error: 'Invalid request.' }, { status, headers });
  let data: Payload;
  if (write) {
    if (request.headers.get('origin') !== url.origin ||
        request.headers.get('content-type')?.split(';')[0] !== 'application/json' || !request.body) return reject(403);
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let body = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      body += decoder.decode(value, { stream: true });
      if (body.length > 10000) return reject(413);
    }
    try { data = JSON.parse(body + decoder.decode()); } catch { return reject(400); }
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        typeof data.action !== 'string' || data.action !== clean(data.action)) return reject(400);
  } else if (request.method === 'GET') {
    data = { view: url.searchParams.get('view'), ward: url.searchParams.get('ward'),
      before: Number(url.searchParams.get('before')), id: Number(url.searchParams.get('id')) };
  } else return reject(405);

  const secure = url.protocol === 'https:';
  const name = secure ? '__Host-lugari' : 'lugari_local';
  const cookie = request.headers.get('cookie')?.split(/;\s*/).find(pair => pair.startsWith(name + '='))?.slice(name.length + 1);
  const issue = data.action === 'register' || data.action === 'login';
  const code = data.action === 'register' ? token() : clean(data.code);
  delete data.code;
  const next = issue ? token() : '';
  const result = await dispatch({
    data, write, session: cookie ? await digest(cookie) : '', next: issue ? await digest(next) : '',
    key: issue ? await digest(code) : '',
    source: issue ? await digest(request.headers.get('CF-Connecting-IP') || 'local') : '',
  });
  if (result.status === 200 && (issue || data.action === 'logout')) {
    headers.set('Set-Cookie', name + '=' + next + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' +
      (issue ? '2592000' : '0') + (secure ? '; Secure' : ''));
  }
  return Response.json(result.status === 200 && data.action === 'register' ? { code } : result.body,
    { status: result.status, headers });
}
