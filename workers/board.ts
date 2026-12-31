import { advertCategories, mobileNumber, profileKinds, validPublicName } from '../src/lib/account-types.ts';
import { enqueue, initializeDirectory } from './directory.ts';
import { invite } from './owner-invite.ts';
import { compare, hash } from 'bcryptjs';
import { projects } from '../src/data/projects.ts';
import { publication, projectFactsSchema, projectFields, uploadPhoto } from './publications.ts';
// A constituency has one shared feed, resident directory and moderation queue.
// Both the Worker and the local preview call these synchronous SQLite operations.
export type Query = <T>(statement: string, ...args: (string | number | null)[]) => T[];
type Profile = { id: number; name: string; staff: number; admin: number; ward:string; kind:string|null; sms:number; email:string|null };
type Entry = { id: number; author: number; ward: string; kind: string; parent: number | null };
type Payload = Record<string, unknown>;
export type Command = { data: Payload; session: string; next: string; key: string; source: string; write: boolean; prepare?:boolean; credential?:string; setupCode?:string; inviteValid?:boolean; legacy?:string };
type Result = { status: number; body: object };
const fail = (status: number, error: string): Result => ({ status, body: { error } });
const ok = (body: object = {}): Result => ({ status: 200, body });
const wards = ['lumakanda', 'lugari', 'mautuma', 'chekalini', 'chevaywa', 'lwandeti'];
const day = 86400000;

type Listing = {id:number; category:string; status:string; resident:number; title:string; body:string; ward:string; revision:number; draft:string|null; live:string|null};
const listingQuery = `SELECT a.*,coalesce(b.revision,j.revision,0) AS revision,b.draft,coalesce(b.live,j.live) AS live
  FROM adverts a LEFT JOIN business_profiles b ON b.ad=a.id LEFT JOIN job_versions j ON j.ad=a.id`;

function snapshot(row:Listing) {
  const {title,body,ward,category}=row;
  return {title,body,ward,category,...JSON.parse(row.draft || '{}')};
}
function privateListing(row:Listing) {
  const {id,status,resident,revision,live}=row;
  const profile=snapshot(row);
  return {...profile,id,status,resident,revision,published:!!live || status==='Approved',
    needsVerification:!!profile.phone && profile.phone!==JSON.parse(live || '{}').phone};
}

export function initialize(sql: Query) {
  sql('CREATE TABLE IF NOT EXISTS article_comments(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, slug TEXT NOT NULL, author INTEGER NOT NULL REFERENCES residents, body TEXT NOT NULL, created INTEGER NOT NULL)');
  sql('CREATE INDEX IF NOT EXISTS article_thread ON article_comments(kind,slug,id)');
  sql('CREATE TABLE IF NOT EXISTS publications(kind TEXT, slug TEXT, revision INTEGER, content TEXT NOT NULL, PRIMARY KEY(kind,slug))');
  sql('CREATE TABLE IF NOT EXISTS residents(id INTEGER PRIMARY KEY, name TEXT NOT NULL, key TEXT UNIQUE NOT NULL, staff INTEGER NOT NULL DEFAULT 0)');
  sql('CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, resident INTEGER REFERENCES residents, expires INTEGER)');
  sql('CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires)');
  sql('CREATE TABLE IF NOT EXISTS members(resident INTEGER REFERENCES residents, ward TEXT, PRIMARY KEY(resident, ward))');
  sql(`CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY AUTOINCREMENT, author INTEGER REFERENCES residents,
    ward TEXT NOT NULL, kind TEXT NOT NULL, title TEXT, body TEXT NOT NULL, created INTEGER NOT NULL, parent INTEGER REFERENCES entries ON DELETE CASCADE)`);
  sql('CREATE INDEX IF NOT EXISTS chat_date ON entries(created)');
  sql('CREATE INDEX IF NOT EXISTS group_members ON members(ward,resident)');
  sql('CREATE INDEX IF NOT EXISTS chat_sender ON entries(author,id)');
  sql('CREATE INDEX IF NOT EXISTS chat_latest ON entries(ward,id)');
  sql('CREATE INDEX IF NOT EXISTS threads ON entries(parent, id)');
  sql('CREATE INDEX IF NOT EXISTS local_threads ON entries(ward, parent, id)');
  sql('CREATE TABLE IF NOT EXISTS likes(entry INTEGER REFERENCES entries ON DELETE CASCADE, resident INTEGER REFERENCES residents, PRIMARY KEY(entry, resident))');
  sql('CREATE TABLE IF NOT EXISTS reports(entry INTEGER REFERENCES entries ON DELETE CASCADE, resident INTEGER REFERENCES residents, reason TEXT, PRIMARY KEY(entry, resident))');
  sql('CREATE TABLE IF NOT EXISTS limits(bucket TEXT PRIMARY KEY, until INTEGER, count INTEGER)');
  sql('CREATE INDEX IF NOT EXISTS limit_expiry ON limits(until)');
  sql(`CREATE TABLE IF NOT EXISTS accounts(
    resident INTEGER PRIMARY KEY REFERENCES residents, phone TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    ward TEXT NOT NULL, email TEXT, kind TEXT, team INTEGER NOT NULL DEFAULT 0,
    sms INTEGER NOT NULL DEFAULT 0, consent_updated INTEGER)`);
  sql('CREATE INDEX IF NOT EXISTS ward_sms ON accounts(ward,sms)');
  sql('CREATE TABLE IF NOT EXISTS assignments(project TEXT PRIMARY KEY, resident INTEGER REFERENCES accounts)');
  sql(`CREATE TABLE IF NOT EXISTS progress(id INTEGER PRIMARY KEY, project TEXT, resident INTEGER REFERENCES accounts,
    percent INTEGER, note TEXT, created INTEGER)`);
  sql(`CREATE TABLE IF NOT EXISTS adverts(id INTEGER PRIMARY KEY, resident INTEGER REFERENCES accounts,
    category TEXT, title TEXT, body TEXT, ward TEXT, status TEXT DEFAULT 'Pending', created INTEGER)`);
  sql('CREATE TABLE IF NOT EXISTS listing_review(category TEXT PRIMARY KEY, required INTEGER NOT NULL)');
  sql('CREATE TABLE IF NOT EXISTS job_versions(ad INTEGER PRIMARY KEY REFERENCES adverts, revision INTEGER NOT NULL, live TEXT)');
  sql('CREATE TABLE IF NOT EXISTS business_profiles(ad INTEGER PRIMARY KEY REFERENCES adverts, revision INTEGER NOT NULL, draft TEXT NOT NULL, live TEXT)');
  sql('CREATE TABLE IF NOT EXISTS business_photos(src TEXT PRIMARY KEY, resident INTEGER REFERENCES accounts)');
  sql('CREATE TABLE IF NOT EXISTS owner(id INTEGER PRIMARY KEY CHECK(id=1), password_hash TEXT NOT NULL)');
  sql('CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY, resident INTEGER REFERENCES residents, event TEXT, created INTEGER)');
  sql('CREATE INDEX IF NOT EXISTS person_activity ON activity(resident, id)');
  sql('CREATE INDEX IF NOT EXISTS recent_activity ON activity(created)');
  sql(`CREATE TABLE IF NOT EXISTS access_requests(resident INTEGER PRIMARY KEY REFERENCES accounts, role TEXT, project TEXT, note TEXT, created INTEGER)`);
  sql('CREATE TABLE IF NOT EXISTS migrations_done(name TEXT PRIMARY KEY)');
  if (!sql("SELECT 1 FROM migrations_done WHERE name='owner-review'").length) {
    sql('CREATE TABLE IF NOT EXISTS previous_assignments AS SELECT * FROM assignments');
    sql('CREATE TABLE IF NOT EXISTS previous_team AS SELECT resident FROM accounts WHERE team=1');
    // Previous assignments and team grants did not require owner verification.
    sql(`INSERT OR IGNORE INTO access_requests SELECT resident,'Project',min(project),
      'Previous assignments: ' || group_concat(project, ', ') ||
      CASE WHEN resident IN (SELECT resident FROM previous_team) THEN '. Previously on the MP team.' ELSE '' END,?
      FROM assignments GROUP BY resident`, Date.now());
    sql("INSERT OR IGNORE INTO access_requests SELECT resident,'MP','','Previous team access',? FROM accounts WHERE team=1", Date.now());
    sql('UPDATE accounts SET team=0 WHERE team=1');
    sql('DELETE FROM assignments');
    sql("INSERT INTO migrations_done VALUES('owner-review')");
  }
  initializeDirectory(sql);
  // Rename only the built-in publisher. Resident names and messages are unchanged.
  sql("UPDATE residents SET name='The Lugarian' WHERE id=1 AND key='site' AND name='Lugari.ke'");
  if (!sql('SELECT id FROM residents WHERE id=1').length) {
    sql("INSERT INTO residents(id,name,key,staff) VALUES(1,'The Lugarian','site',1)");
    sql("INSERT INTO entries(author,ward,kind,title,body,created) VALUES(1,'','welcome',?,?,?)",
      'What would you improve in your ward?', 'Tell us one change you would like to see, and where. You can reply here or start a discussion in your ward group.', Date.now());
  }
}

const clean = (input: unknown) => typeof input === 'string' ? input.trim() : '';
const positive = (input: unknown) => typeof input === 'number' && Number.isSafeInteger(input) && input > 0 ? input : 0;

const ownerEmail='mainaenock10@gmail.com';

function reviewChat(sql:Query,data:Payload) {
  const group=clean(data.group), ward=clean(data.ward), kind=clean(data.kind);
  const before=positive(data.before), sender=positive(data.sender);
  const search=clean(data.search).slice(0,100).toLowerCase();
  const where:string[]=[], args:(string|number)[]=[];
  if(group==='general')where.push("e.ward=''");
  else if(group){
    if(!wards.includes(group))return fail(400,'Choose a group.');
    where.push('e.ward=?');args.push(group);
  }
  if(ward){where.push('a.ward=?');args.push(ward);}
  if(sender){where.push('e.author=?');args.push(sender);}
  if(before&&data.analytics!==1){where.push('e.id<?');args.push(before);}
  const days=positive(data.days);
  if(days){
    if(![7,30,90].includes(days))return fail(400,'Choose a time period.');
    const eat=3*3600000;
    where.push('e.created>=?');
    args.push((Math.floor((Date.now()+eat)/day)-days+1)*day-eat);
  }
  if(kind==='reported')where.push('EXISTS(SELECT 1 FROM reports WHERE entry=e.id)');
  else if(kind){
    if(!['post','reply','notice'].includes(kind))return fail(400,'Choose a message type.');
    where.push('e.kind=?');args.push(kind);
  }
  if(search){
    where.push("(instr(lower(e.body),?) OR instr(lower(e.title),?) OR instr(lower(r.name),?) OR '#'||e.author=?)");
    args.push(search,search,search,search);
  }
  const source=`FROM entries e JOIN residents r ON r.id=e.author
    LEFT JOIN accounts a ON a.resident=e.author`;
  const conditions=where.length?'WHERE '+where.join(' AND '):'';
  if(data.analytics===1){
    const [stats]=sql(`SELECT count(*) AS messages,count(DISTINCT e.author) AS senders,
      count(e.parent) AS replies,count(CASE WHEN EXISTS(SELECT 1 FROM reports WHERE entry=e.id) THEN 1 END) AS reported
      ${source} ${conditions}`,...args);
    const totals=sql(`SELECT e.ward AS chatGroup,a.ward AS senderWard,count(*) AS amount
      ${source} ${conditions} GROUP BY e.ward,a.ward`,...args);
    return ok({stats,totals});
  }
  // The cursor stays stable if another message arrives during review.
  const rows=sql<{id:number}>(`SELECT e.id,e.kind,e.title,e.body,e.created,e.ward AS chatGroup,
    e.author AS sender,r.name,a.ward AS senderWard,substr(p.body,1,180) AS quote,
    (SELECT group_concat(DISTINCT reason) FROM reports WHERE entry=e.id) AS flags
    ${source} LEFT JOIN entries p ON p.id=e.parent
    ${conditions}
    ORDER BY e.id DESC LIMIT 21`,...args);
  return ok({rows:rows.slice(0,20),next:rows.length>20?rows[19].id:0});
}

function directory(sql:Query,data:Payload) {
  const offset=positive(data.offset);
  const size=30;
  const search=clean(data.search).slice(0,100).toLowerCase();
  const ward=clean(data.ward), role=clean(data.role), kind=clean(data.kind);
  const filters:string[]=[], args:string[]=[];
  if (search) {
    filters.push("(instr(lower(name),?) OR instr(lower(email),?) OR instr(phone,?) OR resident=?)");
    args.push(search,search,search.replace(/[ ()-]/g,'').replace(/^0/,'+254') || 'none',search.replace(/^#/,''));
  }
  if (ward) {filters.push('ward=?'); args.push(ward);}
  const group=clean(data.group);
  if(group){
    if(!wards.includes(group))return fail(400,'Choose a group.');
    filters.push('resident IN (SELECT resident FROM members WHERE ward=?)');args.push(group);
  }
  if (role) {filters.push('role=?'); args.push(role);}
  if(kind==='business'||kind==='employer'){
    filters.push("kind IN (?, 'business_employer')");args.push(kind);
  }else if(kind==='resident')filters.push("kind!='incomplete'");
  else if(kind){filters.push('kind=?');args.push(kind.replace(/_only$/,''));}
  if (data.pending===1) filters.push('requested IS NOT NULL');
  const where=filters.length?' WHERE '+filters.join(' AND '):'';
  const people=`WITH people AS (SELECT a.resident,r.name,a.phone,a.email,a.ward,a.sms,coalesce(a.kind,'incomplete') AS kind,
    CASE WHEN a.team=1 THEN 'MP' WHEN EXISTS(SELECT 1 FROM assignments WHERE resident=a.resident) THEN 'Project' ELSE 'User' END AS role,
    q.created AS requested,q.role AS wanted,q.project,q.note,
    (SELECT group_concat(project) FROM assignments WHERE resident=a.resident) AS assigned,
    (SELECT created FROM activity WHERE resident=a.resident AND event IN ('Registration','Sign-in') ORDER BY id DESC LIMIT 1) AS lastLogin
    FROM accounts a JOIN residents r ON a.resident=r.id LEFT JOIN access_requests q ON q.resident=a.resident) `;
  const [queues]=sql("SELECT (SELECT count(*) FROM adverts WHERE status IN ('Pending','Phone pending') AND category='businesses') AS ads,(SELECT count(*) FROM adverts WHERE status='Pending' AND category='jobs') AS jobs,(SELECT count(DISTINCT entry) FROM reports) AS reports");
  if(data.summary===1)return ok({queues,ownerEmail});
  const [counts]=sql(people+`SELECT count(*) AS total,count(requested) AS pending,coalesce(sum(sms),0) AS sms,
    count(CASE WHEN role!='User' THEN 1 END) AS special FROM people`+(data.overview===1?where:''),...(data.overview===1?args:[]));
  const history=data.history===1;
  if(data.overview===1) {
    // Align monthly buckets with the dates shown in the Kenyan activity log.
    const eat=3*3600000;
    const now=new Date(Date.now()+eat);
    const months=Array.from({length:6},(_,i)=>Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-5+i,1));
    const activity=sql<{month:string; registrations:number; logins:number}>(people+`
      SELECT strftime('%Y-%m', created/1000, 'unixepoch', '+3 hours') AS month,
        sum(event='Registration') AS registrations, sum(event='Sign-in') AS logins
      FROM activity WHERE created>=? AND resident IN (SELECT resident FROM people ${where}) AND event IN ('Registration','Sign-in')
      GROUP BY month`,months[0]-eat,...args);
    const trend=months.map(time=>{
      const month=new Date(time).toISOString().slice(0,7);
      return activity.find(row=>row.month===month) || {month,registrations:0,logins:0};
    });
    const types=sql(people+'SELECT kind,count(*) AS amount FROM people'+where+' GROUP BY kind',...args);
    return ok({counts,queues,trend,types,ownerEmail,results:[],total:0});
  }
  const source=history?` FROM (SELECT p.*,l.event,l.created,l.id AS eventId FROM activity l LEFT JOIN people p ON p.resident=l.resident)`:' FROM people';
  const [count]=sql<{total:number}>(people+'SELECT count(*) AS total'+source+where,...args);
  const results=sql(people+'SELECT *'+source+where+(history?' ORDER BY eventId DESC':' ORDER BY requested DESC,resident DESC')+' LIMIT ? OFFSET ?',...args,size,offset);
  return ok({counts,queues,ownerEmail,results,total:count.total});
}

export function handle(sql: Query, command: Command, setupCode: string, localSetup = false): Result {
  const { data, session, next, key, source, write } = command;
  const action = data.action;
  const ward = clean(data.ward);
  const now = Date.now();
  const log=(resident:number,event:string)=>sql('INSERT INTO activity(resident,event,created) VALUES(?,?,?)',resident,event,now);
  const [user] = sql<Profile>(`SELECT r.id,r.name,a.ward,coalesce(a.kind,CASE WHEN r.id=1 THEN 'owner' ELSE 'resident' END) AS kind,a.sms,a.email,
    (r.id=1 OR a.team=1) AS staff, (r.id=1) AS admin
    FROM sessions s JOIN residents r ON r.id=s.resident LEFT JOIN accounts a ON a.resident=r.id
    WHERE s.token<>'' AND s.token=? AND s.expires>? AND (a.resident IS NOT NULL OR
      (r.id=1 AND EXISTS(SELECT 1 FROM owner)))`, session, now);
  const project = clean(data.project);
  const validProject = projects.some(item => item.slug === project) ||
    !!(project && sql("SELECT 1 FROM publications WHERE kind='projects' AND slug=?",project).length);
  const reviewRequired=(category:string)=>sql<{required:number}>('SELECT required FROM listing_review WHERE category=?',category)[0]?.required!==0;
  const account = () => {
    if (!user) return null;
    const assigned = sql<{project:string}>('SELECT project FROM assignments WHERE resident=?', user.id).map(row => row.project);
    return { ...user, assigned, reviewRequired:{jobs:reviewRequired('jobs'),businesses:reviewRequired('businesses')},
      phone:sql<{phone:string}>('SELECT phone FROM accounts WHERE resident=?',user.id)[0]?.phone,
      ads: sql<Listing>(listingQuery+' WHERE a.resident=? ORDER BY a.id DESC',user.id).map(privateListing),
      ...(user.staff ? {
        pending: sql<Listing>(listingQuery+" WHERE a.status IN ('Pending','Phone pending') AND (a.category='jobs' OR ?=1) ORDER BY a.id",user.admin).map(privateListing),
        totals: sql('SELECT ward,count(*) AS total,sum(sms) AS opted FROM accounts GROUP BY ward'),
      } : {}),
      request: sql('SELECT role,project FROM access_requests WHERE resident=?',user.id)[0],
      decision: sql("SELECT event FROM activity WHERE resident=? AND (event='Request declined' OR event LIKE 'Owner set %') ORDER BY id DESC LIMIT 1",user.id)[0],
    };
  };
  if (ward && !wards.includes(ward)) return fail(400, 'Choose a ward.');
  const joined = (slug: string) => Boolean(user && sql('SELECT 1 FROM members WHERE resident=? AND ward=?', user.id, slug).length);
  const id = positive(data.id);
  const kind = clean(data.kind);
  const slug = clean(data.slug);
  if (data.view === 'comments' || action === 'comment' || action === 'remove-comment') {
    const builtIn = kind === 'projects' ? projects.some(item=>item.slug===slug) :
      ['lugari-classrooms-december','lugari-road-photos','lugari-november-projects','get-to-know-your-lugari-ward',
        'finding-lugari-bursary-information','football-tournament-launch-2022','ward-volleyball-archive'].includes(slug);
    if (!['projects','news'].includes(kind) || (!builtIn && !sql('SELECT 1 FROM publications WHERE kind=? AND slug=?',kind,slug).length))
      return fail(404,'Post not found.');
  }

  if (!write) {
    const view = clean(data.view);
    if (view === 'comments') {
      const rows = sql(`SELECT c.id,c.body,c.created,r.name,(c.author=? OR ?=1) AS removable
        FROM article_comments c JOIN residents r ON r.id=c.author
        WHERE c.kind=? AND c.slug=? AND c.id<? ORDER BY c.id DESC LIMIT 16`,
        user?.id ?? 0,user?.admin ?? 0,kind,slug,positive(data.before) || Number.MAX_SAFE_INTEGER);
      return ok({comments:rows.slice(0,15),more:rows.length>15, signedIn:!!user});
    }
    if (view === 'publications') {
      if (data.editor && !user?.admin) return fail(403,'Super admin access required.');
      const before = positive(data.before) || Number.MAX_SAFE_INTEGER;
      const rows = sql<{id:number;revision:number;content:string}>(
        'SELECT rowid AS id,revision,content FROM publications WHERE rowid < ? ORDER BY rowid DESC LIMIT 25',before);
      const items = rows.map(row => {
        const item = JSON.parse(row.content);
        // Listings only need thumbnails. Include the full text for the open article or owner editor.
        if (item.slug !== data.slug && !data.editor) {
          const photos = item.blocks.flatMap((block:{photo?:object}) => block.photo ? [block.photo] : []);
          item.image = photos[0];
          item.gallery = photos.slice(1,2);
          delete item.blocks;
        }
        return {...item,revision:row.revision};
      });
      return ok({items,next:rows.length === 25 ? rows[24].id : undefined});
    }
    if (view === 'owner') return ok({admin:!!user?.admin, privateSetup:!localSetup, setup:!sql('SELECT 1 FROM owner').length});
    if (view === 'account') return ok({account:account()});
    if (view === 'progress') return ok({updates:sql(`SELECT p.id,project,percent,note,created,r.name FROM progress p
      JOIN residents r ON p.resident=r.id WHERE project=? ORDER BY p.id DESC LIMIT 50`,project)});
    if (view === 'adverts') {
      const rows=sql<Listing>(listingQuery+" WHERE a.status NOT IN ('Filled','Removed') AND (a.status='Approved' OR b.live IS NOT NULL OR j.live IS NOT NULL) AND a.category=? AND (?=0 OR a.id=?) ORDER BY a.id DESC LIMIT 100",clean(data.category),id,id);
      return ok({ads:rows.map(row=>({id:row.id,...(row.live?JSON.parse(row.live):snapshot(row))}))});
    }
    if (view === 'reports' && !user?.staff) return fail(403, 'Staff sign-in required.');
    const me = user ? { id:user.id,name:user.name,staff:user.staff, groups: sql<{ward: string}>('SELECT ward FROM members WHERE resident=?', user.id).map(row => row.ward) } : null;
    if(view==='inbox'){
      const latest=sql(`SELECT e.id,e.ward,e.created,e.kind,r.name,substr(e.body,1,90) AS body,(e.author=?) AS mine
        FROM entries e JOIN residents r ON r.id=e.author
        WHERE e.id IN (${['',...wards].map(()=>'(SELECT max(id) FROM entries WHERE ward=?)').join(',')})
        ORDER BY e.id DESC`,user?.id??0,'',...wards);
      return ok({latest,me});
    }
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
      if(view!=='chat') conditions.push('e.parent IS NULL');
      else conditions.push('1=1');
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
    const rows = sql(`SELECT e.id,e.ward,e.kind,e.title,e.body,e.created,e.parent,r.name,(r.staff=1 OR EXISTS (SELECT 1 FROM accounts a WHERE a.resident=r.id AND a.team=1)) AS staff,
      (e.author=?) AS mine, (SELECT count(*) FROM likes WHERE entry=e.id) AS likes,
      EXISTS(SELECT 1 FROM likes WHERE entry=e.id AND resident=?) AS liked,
      (SELECT count(*) FROM entries WHERE parent=e.id) AS replies,
      EXISTS(SELECT 1 FROM reports WHERE entry=e.id AND resident=?) AS reported
      ${view === 'chat' ? ', (SELECT substr(body,1,140) FROM entries WHERE id=e.parent) AS quote' : ''}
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
  if (action === 'owner-login' || action === 'owner-setup') {
    const setup = action === 'owner-setup';
    const [owner] = sql<{password_hash:string}>('SELECT password_hash FROM owner WHERE id=1');
    if (command.prepare && limited('owner:' + source, 15, 600000)) return fail(429,'Try again in ten minutes.');
    if (clean(data.email).toLowerCase() !== ownerEmail) return fail(401,'Check your credentials.');
    if (setup && (owner || (!localSetup && !command.inviteValid && (setupCode.length<32 || setupCode!==command.setupCode))))
      return fail(403,'Setup is unavailable. Open a valid private setup link.');
    if (command.prepare) return ok({stored:owner?.password_hash});
    if (!next || !command.credential || (!setup && command.credential!==owner?.password_hash)) {
      log(1,'Failed sign-in');
      return fail(401,'Check your credentials.');
    }
    if (setup) sql('INSERT INTO owner VALUES(1,?)',command.credential);
    sql('DELETE FROM sessions WHERE expires<=? OR token=?',now,session);
    sql('INSERT INTO sessions VALUES(?,1,?)',next,now+8*3600000);
    log(1,setup?'Owner setup':'Sign-in');
    return ok();
  }
  if (command.prepare) {
    if (limited('login:' + source, 30, 600000) || limited('phone:' + key, 12, 600000))
      return fail(429, 'Please wait a few minutes and try again.');
    if (action === 'register' && limited('register:' + source, 8, 3600000))
      return fail(429, 'Please wait before creating another account.');
    const [record] = sql<{password_hash:string}>('SELECT password_hash FROM accounts WHERE phone=?', clean(data.phone));
    return ok({ stored: record?.password_hash });
  }
  if (action === 'login' || action === 'register') {
    if (!command.credential || !next) {
      const [record]=sql<{resident:number}>('SELECT resident FROM accounts WHERE phone=?',clean(data.phone));
      if(record) log(record.resident,'Failed sign-in');
      return fail(401, 'Check your phone number and password.');
    }
    const phone = clean(data.phone);
    if (action === 'register') {
      const name = clean(data.name);
      if (!validPublicName(name)) return fail(400,'Choose another public name.');
      if (!ward) return fail(400,'Choose a ward.');
      if (sql('SELECT 1 FROM accounts WHERE phone=?', phone).length) return fail(409, 'Unable to register this number. Try signing in.');
      const [legacy] = sql<{id:number}>('SELECT id FROM residents WHERE key=? AND staff=0 AND id NOT IN (SELECT resident FROM accounts)', command.legacy || '');
      if (command.legacy && !legacy) return fail(400, 'Check your previous community code.');
      const person = legacy ?? sql<{id:number}>('INSERT INTO residents(name,key) VALUES(?,?) RETURNING id', name, token())[0];
      if (legacy) {
        sql('DELETE FROM sessions WHERE resident=?',person.id);
        sql('UPDATE residents SET key=?,name=? WHERE id=?',token(),name,person.id);
      }
      sql("INSERT INTO accounts(resident,phone,password_hash,ward,kind) VALUES(?,?,?,?,'resident')",
        person.id, phone, command.credential, ward);
      sql('INSERT OR IGNORE INTO members(resident,ward) VALUES(?,?)', person.id, ward);
    }
    const [person] = sql<{resident:number}>('SELECT resident FROM accounts WHERE phone=? AND password_hash=?', phone, command.credential);
    if (!person) return fail(401, 'Check your phone number and password.');
    sql('DELETE FROM sessions WHERE expires<=? OR token=?', now, session);
    sql('INSERT INTO sessions(token,resident,expires) VALUES(?,?,?)', next, person.resident, now + 30 * day);
    enqueue(sql,person.resident);
    log(person.resident,action==='register'?'Registration':'Sign-in');
    return ok();
  }
  if (!user) return fail(401, 'Sign in to take part.');
  if (action === 'publish-record') {
    if (!user.admin) return fail(403,'Super admin access required.');
    const parsed = publication.safeParse(data.item);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return fail(400, 'Check ' + issue.path.join(' ') + '. ' + issue.message);
    }
    const item = parsed.data;
    if (item.ward && !wards.includes(item.ward)) return fail(400,'Choose a ward.');
    const [previous] = sql<{revision:number;content:string}>('SELECT revision,content FROM publications WHERE kind=? AND slug=?', item.kind,item.slug);
    if ((previous?.revision ?? 0) !== data.revision) return fail(409,'This record changed. Reload and review the latest version before publishing.');
    const revision = Math.max(now, (previous?.revision ?? 0) + 1);
    const original = previous ? JSON.parse(previous.content) : projects.find(p=>p.slug===item.slug);
    const progressUpdated = item.kind !== 'projects' ? undefined :
      original?.progress !== item.progress ? revision : original?.progressUpdated;
    const fields = item.kind === 'projects' && item.facts ? projectFields(item.facts) : {};
    sql('INSERT OR REPLACE INTO publications VALUES(?,?,?,?)', item.kind,item.slug,revision,JSON.stringify({...item,...fields,progressUpdated}));
    log(user.id,'Published ' + item.kind + '/' + item.slug);
    return ok({revision});
  }
  if (limited('activity:' + user.id, 60, 60000)) return fail(429, 'Please wait a minute and try again.');
  if (action === 'project-facts') {
    if (!validProject || !sql('SELECT 1 FROM assignments WHERE project=? AND resident=?',project,user.id).length)
      return fail(403,'You are not assigned to this project.');
    const parsed = projectFactsSchema.safeParse(data.facts);
    if (!parsed.success) return fail(400,'Enter a title and value for each project detail.');
    const [previous] = sql<{revision:number;content:string}>("SELECT revision,content FROM publications WHERE kind='projects' AND slug=?",project);
    if ((previous?.revision ?? 0) !== data.revision) return fail(409,'This project changed. Reload and review the latest details before publishing.');
    const {image,details,gallery,...original} = previous ? JSON.parse(previous.content) : projects.find(p=>p.slug===project)!;
    const blocks = original.blocks ?? [
      ...(image ? [{photo:image}] : []), ...(details ?? []), ...(gallery ?? []).map((photo:object)=>({photo})),
    ];
    const revision = Math.max(now,(previous?.revision ?? 0)+1);
    const content = {...original,blocks,facts:parsed.data,...projectFields(parsed.data)};
    sql("INSERT OR REPLACE INTO publications VALUES('projects',?,?,?)",project,revision,JSON.stringify(content));
    log(user.id,'Updated project details for ' + project);
    return ok({revision});
  }
  if (action === 'comment') {
    const body = clean(data.body);
    if (!body || body.length > 1500) return fail(400,'Check the length of your message.');
    if (limited('posts:' + user.id,8,60000)) return fail(429,'Please wait a minute and try again.');
    sql('INSERT INTO article_comments(kind,slug,author,body,created) VALUES(?,?,?,?,?)',kind,slug,user.id,body,now);
    return ok();
  }
  if (action === 'remove-comment') {
    const removed = sql('DELETE FROM article_comments WHERE id=? AND kind=? AND slug=? AND (author=? OR ?=1) RETURNING id',id,kind,slug,user.id,user.admin);
    return removed.length ? ok() : fail(403,'You cannot remove this comment.');
  }
  if (action === 'profile') {
    if (user.admin) return fail(403,'Use a separate public account.');
    const kind = clean(data.kind);
    if (!ward && Number(data.sms)) return fail(400,'Choose a ward in Edit profile before enabling SMS.');
    if (!profileKinds.includes(kind) || ![0,1].includes(Number(data.sms)))
      return fail(400, 'Choose your account type and ward.');
    const name = clean(data.name);
    if (name && !validPublicName(name))
      return fail(400, 'Choose another public name.');
    sql('UPDATE accounts SET kind=?,ward=?,sms=?,consent_updated=?,email=? WHERE resident=?',
      kind, ward, Number(data.sms), now, clean(data.email) || null, user.id);
    enqueue(sql,user.id);
    if (name) sql('UPDATE residents SET name=? WHERE id=?',name,user.id);
    return ok();
  }
  if (action === 'request-access') {
    const role=clean(data.role), note=clean(data.note);
    if (user.admin || !['MP','Project'].includes(role) || (role==='Project' && !validProject) || !note || note.length>400)
      return fail(400,'Choose a role and provide your name and responsibility.');
    if (sql('SELECT 1 FROM access_requests WHERE resident=?',user.id).length) return fail(409,'Your request is already pending.');
    sql('INSERT INTO access_requests VALUES(?,?,?,?,?)',user.id,role,role==='MP'?'':project,note,now);
    log(user.id,'Requested '+role);
    return ok();
  }
  if(action==='review-chat')return user.admin?reviewChat(sql,data):fail(403,'Super admin access required.');
  if (action === 'directory' || action === 'access' || action==='end-sessions') {
    if (!user.admin) return fail(403,'Super admin access required.');
    if (action==='directory') return directory(sql,data);
    if (!id || !sql('SELECT 1 FROM accounts WHERE resident=?',id).length) return fail(404,'Account not found.');
    if (action==='end-sessions') {
      sql('DELETE FROM sessions WHERE resident=?',id);
      log(id,'Signed out by owner');
      return ok();
    }
    const role=clean(data.role);
    const [pending]=sql<{created:number}>('SELECT created FROM access_requests WHERE resident=?',id);
    if ((pending?.created || 0)!==positive(data.requested)) return fail(409,'Request changed. Refresh the directory.');
    if (role==='Unassign') {
      if (!validProject || !sql('DELETE FROM assignments WHERE project=? AND resident=? RETURNING project',project,id).length)
        return fail(409,'This assignment has changed. Refresh the directory.');
      enqueue(sql,id);
      log(id,'Removed project · '+project);
      return ok();
    }
    if (role==='Reject' && pending) {
      sql('DELETE FROM access_requests WHERE resident=?',id);
      log(id,'Request declined');
      return ok();
    }
    if (!['MP','Project','User'].includes(role) || (role!=='User' && data.verified!==1)) return fail(400,'Confirm identity before granting access.');
    if (role==='Project') {
      if (!validProject) return fail(400,'Choose a project.');
      const [current]=sql<{resident:number}>('SELECT resident FROM assignments WHERE project=?',project);
      if (current && current.resident!==id) return fail(409,'This project is assigned to account #'+current.resident+'. Revoke their assignment first.');
      sql('INSERT OR IGNORE INTO assignments VALUES(?,?)',project,id);
    } else {
      sql('DELETE FROM assignments WHERE resident=?',id);
    }
    sql('UPDATE accounts SET team=? WHERE resident=?',role==='MP'?1:0,id);
    sql('DELETE FROM access_requests WHERE resident=?',id);
    enqueue(sql,id);
    log(id,'Owner set '+role+(role==='Project'?' · '+project:''));
    return ok();
  }
  if (action==='team' || action==='assign') return fail(403,'Use super admin verification.');
  if (action === 'progress') {
    if (!validProject || !sql('SELECT 1 FROM assignments WHERE project=? AND resident=?',project,user.id).length)
      return fail(403,'You are not assigned to this project.');
    const percent = data.percent;
    const note = clean(data.note);
    if (typeof percent !== 'number' || !Number.isInteger(percent) || percent < 0 || percent > 100 || !note || note.length > 1200)
      return fail(400,'Enter a percentage and a short update.');
    sql('INSERT INTO progress(project,resident,percent,note,created) VALUES(?,?,?,?,?)',project,user.id,percent,note,now);
    return ok();
  }
  if(action==='business-photo'){
    if(!advertCategories(user.kind).includes('businesses'))return fail(403,'Business owner access required.');
    if(limited('business-photo:'+user.id,24,3600000))return fail(429,'Photo limit reached. Try again in an hour.');
    const src='/media/post-'+crypto.randomUUID();
    sql('INSERT INTO business_photos VALUES(?,?)',src,user.id);
    return ok({src});
  }
  if(action==='admin-listings'){
    if(!user.admin)return fail(403,'Super admin access required.');
    const category=clean(data.category);
    if(!['jobs','businesses'].includes(category))return fail(400,'Choose a listing type.');
    const filters=['a.category=?'];
    const args:(string|number)[]=[category];
    if(data.filter==='removed')filters.push("a.status='Removed'");
    else filters.push("a.status!='Removed'");
    if(data.filter==='public')filters.push("(a.status='Approved' OR a.live IS NOT NULL)");
    const search=clean(data.search).slice(0,100);
    if(search){
      filters.push(`(instr(lower(a.title),lower(?)) OR instr(lower(r.name),lower(?)) OR
        instr(lower(a.ward),lower(?)) OR instr(lower(coalesce(a.live,'')),lower(?)) OR a.resident=?)`);
      args.push(search,search,search,search,Number(search.replace(/^#/,''))||0);
    }
    const offset=positive(data.offset);
    const rows=sql<Listing & {ownerName:string;created:number}>('SELECT a.*,r.name AS ownerName FROM ('+listingQuery+') a JOIN residents r ON r.id=a.resident WHERE '+filters.join(' AND ')+' ORDER BY a.id DESC LIMIT 21 OFFSET ?',...args,offset);
    return ok({more:rows.length>20,ads:rows.slice(0,20).map(row=>({
      ...privateListing(row),ownerName:row.ownerName,created:row.created,
      current:row.live && row.status!=='Approved'?JSON.parse(row.live):null
    }))});
  }
  if(action==='remove-listing'){
    if(!user.admin)return fail(403,'Super admin access required.');
    const [row]=sql<Listing>(listingQuery+' WHERE a.id=? AND a.category=?',id,clean(data.category));
    if(!row || row.status==='Removed' || row.revision!==data.revision || row.status!==data.status)
      return fail(409,'This listing changed. Refresh the list before removing it.');
    // Retain the record for moderation history, but retire every public version.
    sql("UPDATE adverts SET status='Removed' WHERE id=?",id);
    sql('UPDATE job_versions SET live=NULL WHERE ad=?',id);
    sql('UPDATE business_profiles SET live=NULL WHERE ad=?',id);
    log(row.resident,'Super admin removed '+row.category+' #'+id);
    return ok();
  }
  if(action==='listing-review'){
    if(!user.admin)return fail(403,'Super admin access required.');
    const category=clean(data.category);
    if(!['jobs','businesses'].includes(category) || (data.required!==0 && data.required!==1))
      return fail(400,'Choose a valid review setting.');
    sql('INSERT OR REPLACE INTO listing_review VALUES(?,?)',category,data.required);
    log(user.id,(data.required?'Enabled':'Disabled')+' review for '+category);
    return ok();
  }
  if(action==='fill-job'){
    const [job]=sql<Listing>(listingQuery+" WHERE a.id=? AND a.resident=? AND a.status!='Removed' AND a.category='jobs'",id,user.id);
    if(!job)return fail(403,'You can only manage your own job posts.');
    if(job.status==='Filled')return fail(409,'This job has already been filled.');
    if(job.revision!==data.revision)return fail(409,'This job changed. Reload to see its latest details.');
    sql("UPDATE adverts SET status='Filled' WHERE id=?",id);
    sql('INSERT OR REPLACE INTO job_versions(ad,revision,live) VALUES(?,?,NULL)',id,job.revision+1);
    log(user.id,'Marked job #'+id+' as filled');
    return ok();
  }
  if (action === 'advertise') {
    const title = clean(data.title), body = clean(data.body);
    const allowed=advertCategories(user.kind);
    // Older single-role clients did not send a category.
    const category=clean(data.category)||(allowed.length===1?allowed[0]:'');
    const reopening=data.reopen===1;
    if(reopening && (!id || category!=='jobs'))return fail(400,'Choose a filled job to reopen.');
    if(!allowed.length)return fail(403,'Select Business owner or Employer in your profile.');
    if(!category)return fail(400,'Choose a business or job.');
    if(!allowed.includes(category))return fail(403,'This profile cannot submit that type of advertisement.');
    if (!title || title.length > 100 || !body || body.length > 1200 || !ward)
      return fail(400,category==='businesses'?'Check your business details.':'Check the job details.');
    const review=reviewRequired(category);
    function submitted(adId:number){
      if(review)return ok({id:adId,status:'Pending'});
      let status='Approved';
      if(category==='businesses'){
        const [row]=sql<Listing>(listingQuery+' WHERE a.id=?',adId);
        const profile=snapshot(row);
        // Publish the listing immediately, keeping only the last verified contact number.
        const previous=JSON.parse(row.live || '{}').phone;
        if(profile.phone!==previous){
          profile.phone=previous;
          status='Phone pending';
        }
        sql('UPDATE business_profiles SET live=? WHERE ad=?',JSON.stringify(profile),adId);
      }else{
        sql('UPDATE job_versions SET live=NULL WHERE ad=?',adId);
      }
      sql('UPDATE adverts SET status=? WHERE id=?',status,adId);
      return ok({id:adId,status});
    }
    if(category==='businesses'){
      if(data.id && !id)return fail(400,'Invalid business id.');
      const phone=mobileNumber(clean(data.phone)), email=clean(data.email);
      const address=clean(data.address), hours=clean(data.hours);
      const photos=clean(data.photos).split(',').filter(Boolean);
      if(!phone)return fail(400,'Enter a valid Kenyan mobile number.');
      if(email && (email.length>254 || !/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)))return fail(400,'Check your business email.');
      if(address.length>200 || hours.length>150)return fail(400,'Shorten your address or opening hours.');
      const {lat,lng}=data;
      if((lat!=null || lng!=null) && (typeof lat!=='number'||typeof lng!=='number'|| !Number.isFinite(lat)|| !Number.isFinite(lng)||Math.abs(lat)>85 || Math.abs(lng)>180))
        return fail(400,'Choose a valid map location.');
      if(photos.length>6 || new Set(photos).size!==photos.length || photos.some(src=>!sql('SELECT 1 FROM business_photos WHERE resident=? AND src=?',user.id,src).length))
        return fail(400,'Choose up to six of your own business photos.');
      const draft=JSON.stringify({phone,email,address,hours,lat,lng,photos});
      if(id){
        const [row]=sql<Listing>(listingQuery+" WHERE a.id=? AND a.resident=? AND a.status!='Removed' AND a.category='businesses'",id,user.id);
        if(!row)return fail(403,'You can only edit your own business.');
        if(row.revision!==data.revision)return fail(409,'This profile has changed. Reload before editing.');
        const live=row.live || (row.status==='Approved'?JSON.stringify(snapshot(row)):null);
        sql("UPDATE adverts SET title=?,body=?,ward=?,status='Pending' WHERE id=?",title,body,ward,id);
        sql('INSERT OR REPLACE INTO business_profiles(ad,revision,draft,live) VALUES(?,?,?,?)',id,row.revision+1,draft,live);
        return submitted(id);
      }
      const [ad]=sql<{id:number}>('INSERT INTO adverts(resident,category,title,body,ward,created) VALUES(?,?,?,?,?,?) RETURNING id',user.id,category,title,body,ward,now);
      sql('INSERT INTO business_profiles(ad,revision,draft) VALUES(?,1,?)',ad.id,draft);
      return submitted(ad.id);
    }
    if(data.id){
      const [job]=sql<Listing>(listingQuery+" WHERE a.id=? AND a.resident=? AND a.status!='Removed' AND a.category='jobs'",id,user.id);
      if(!job || (job.status==='Filled')!==reopening || job.revision!==data.revision)return fail(409,'This job is unavailable or has changed.');
      const live=reopening?null:job.live || (job.status==='Approved'?JSON.stringify(snapshot(job)):null);
      // Older filled jobs lost their revision when closed. Avoid reusing an earlier review number.
      const revision=reopening && job.revision===0?now:job.revision+1;
      sql("UPDATE adverts SET title=?,body=?,ward=?,status='Pending' WHERE id=?",title,body,ward,id);
      sql('INSERT OR REPLACE INTO job_versions(ad,revision,live) VALUES(?,?,?)',id,revision,live);
      if(reopening)log(user.id,'Reopened job #'+id);
      return submitted(id);
    }
    const [job]=sql<{id:number}>('INSERT INTO adverts(resident,category,title,body,ward,created) VALUES(?,?,?,?,?,?) RETURNING id',
      user.id,category,title,body,ward,now);
    return submitted(job.id);
  }
  if (action === 'review') {
    if (!user.staff) return fail(403,'Team access required.');
    const [row]=sql<Listing>(listingQuery+" WHERE a.id=? AND a.status IN ('Pending','Phone pending')",id);
    if(!row)return fail(409,'This listing is no longer pending.');
    if(row.category==='businesses'){
      if(!user.admin)return fail(403,'Super admin access required.');
      if(row.revision!==data.revision)return fail(409,'This business changed. Reload and review the latest version.');
      if(data.approve===1){
        if(!row.draft)return fail(400,'Ask the owner to add a public phone number first.');
        if(privateListing(row).needsVerification && data.verified!==1)return fail(400,'Verify this number with the business owner before approval.');
        sql('UPDATE business_profiles SET live=? WHERE ad=?',JSON.stringify(snapshot(row)),id);
      }
    }
    if(row.category==='jobs'){
      if(row.revision!==(data.revision??0))return fail(409,'This job changed. Reload and review the latest details.');
      if(data.approve===1)sql('UPDATE job_versions SET live=NULL WHERE ad=?',id);
    }
    log(row.resident,(data.approve===1?'Approved ':'Rejected ')+row.category+' #'+id);
    sql("UPDATE adverts SET status=? WHERE id=? AND status IN ('Pending','Phone pending')", data.approve === 1 ? 'Approved' : row.status==='Phone pending'?'Phone rejected':'Rejected',id);
    return ok();
  }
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

export async function communityAPI(request: Request, dispatch: (command: Command) => Result | Promise<Result>, store?: Parameters<typeof uploadPhoto>[1]): Promise<Response> {
  const url = new URL(request.url);
  const headers = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  const write = request.method === 'POST';
  const reject = (status: number) => Response.json({ error: 'Invalid request.' }, { status, headers });
  let data: Payload;
  if (write) {
    if (store && url.searchParams.has('photo') && request.headers.get('origin') === url.origin &&
        request.headers.get('content-type')?.startsWith('multipart/form-data;')) {
      if(url.searchParams.has('business')){
        const reservation=await communityAPI(new Request(url.origin+'/api/community',{
          method:'POST',headers:{origin:url.origin,cookie:request.headers.get('cookie')||'','content-type':'application/json'},
          body:JSON.stringify({action:'business-photo'})
        }),dispatch);
        if(!reservation.ok)return reservation;
        return uploadPhoto(request,store,(await reservation.json() as {src:string}).src);
      }
      const owner = await communityAPI(new Request(url.origin + '/api/community?view=owner', {headers:request.headers}), dispatch);
      if (!(await owner.json() as {admin?:boolean}).admin) return reject(403);
      return uploadPhoto(request, store);
    }
    if (request.headers.get('origin') !== url.origin ||
        request.headers.get('content-type')?.split(';')[0] !== 'application/json' || !request.body) return reject(403);
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let body = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      body += decoder.decode(value, { stream: true });
      if (body.length > (url.searchParams.has('publish') ? 120000 : 10000)) return reject(413);
    }
    try { data = JSON.parse(body + decoder.decode()); } catch { return reject(400); }
    if (body.length > 10000 && data?.action !== 'publish-record' && data?.action !== 'project-facts') return reject(413);
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        typeof data.action !== 'string' || data.action !== clean(data.action)) return reject(400);
  } else if (request.method === 'GET') {
    data = { project:url.searchParams.get('project'), category:url.searchParams.get('category'), view: url.searchParams.get('view'), ward: url.searchParams.get('ward'),
      slug:url.searchParams.get('slug'), kind:url.searchParams.get('kind'), editor:url.searchParams.has('editor'),
      before: Number(url.searchParams.get('before')), id: Number(url.searchParams.get('id')) };
  } else return reject(405);

  const secure = url.protocol === 'https:';
  const name = secure ? '__Host-lugari' : 'lugari_local';
  const cookie = request.headers.get('cookie')?.split(/;\s*/).find(pair => pair.startsWith(name + '='))?.slice(name.length + 1);
  const ownerAuth=data.action==='owner-login'||data.action==='owner-setup';
  const issue = ownerAuth || data.action === 'register' || data.action === 'login';
  const next = issue ? token() : '';
  const command: Command = {
    data, write, session: cookie ? await digest(cookie) : '', next: issue ? await digest(next) : '',
    key: '', source: issue ? await digest(request.headers.get('CF-Connecting-IP') || 'local') : '',
  };
  if (write && (ownerAuth || data.action === 'profile')) {
    const email = clean(data.email);
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
      return Response.json({error:'Check your email address.'},{status:400,headers});
  }
  if (ownerAuth) {
    const password=typeof data.password==='string'?data.password:'';
    command.setupCode=clean(data.setupCode);
    // This flag is computed on the server. Never accept it from the submitted fields.
    if (data.action==='owner-setup' && url.origin===invite.origin && Date.now()<Date.parse(invite.expires)) {
      command.inviteValid = (await digest(command.setupCode))===invite.digest;
    }
    delete data.setupCode;
    delete data.password;
    if (password.trim().length<10 || new TextEncoder().encode(password).length>72)
      return Response.json({error:'Use a password of at least 10 characters and at most 72 bytes.'},{status:400,headers});
    const lookup=await dispatch({...command,prepare:true});
    if (lookup.status!==200) return Response.json(lookup.body,{status:lookup.status,headers});
    const {stored}=lookup.body as {stored?:string};
    if (data.action==='owner-setup') command.credential=await hash(password,11);
    else if (stored && await compare(password,stored)) command.credential=stored;
  } else if (issue) {
    const phone = mobileNumber(clean(data.phone));
    const password = typeof data.password === 'string' ? data.password : '';
    const legacy = clean(data.legacy);
    delete data.password;
    delete data.legacy;
    if (!phone) return Response.json({error:'Enter a valid Kenyan mobile number.'},{status:400,headers});
    if (password.trim().length < 8 || new TextEncoder().encode(password).length > 72)
      return Response.json({error:'Use at least 8 characters and at most 72 bytes for your password.'},{status:400,headers});
    data.phone = phone;
    command.key = await digest(phone);
    const lookup = await dispatch({...command,prepare:true});
    if (lookup.status !== 200) return Response.json(lookup.body,{status:lookup.status,headers});
    const { stored } = lookup.body as {stored?:string};
    if (data.action === 'register') {
      command.credential = await hash(password, 11);
      if (legacy) command.legacy = await digest(legacy);
    } else if (stored && await compare(password,stored)) command.credential = stored;
    else if (!stored) await hash(password,11);
  }
  const result = await dispatch(command);
  if (result.status === 200 && (issue || data.action === 'logout')) {
    headers.set('Set-Cookie', name + '=' + next + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' +
      (ownerAuth ? '28800' : issue ? '2592000' : '0') + (secure ? '; Secure' : ''));
  }
  return Response.json(result.body,
    { status: result.status, headers });
}
