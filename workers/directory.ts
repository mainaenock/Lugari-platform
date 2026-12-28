import type { Query } from './board.ts';

// Keep the pending revision in the same SQLite transaction as its source change.
export function initializeDirectory(sql: Query) {
  sql(`CREATE TABLE IF NOT EXISTS directory_queue(
    revision INTEGER PRIMARY KEY AUTOINCREMENT, resident INTEGER NOT NULL UNIQUE REFERENCES accounts
  )`);
  if (!sql("SELECT 1 FROM migrations_done WHERE name='directory-v1'").length) {
    sql('INSERT OR IGNORE INTO directory_queue(resident) SELECT resident FROM accounts');
    sql("INSERT INTO migrations_done VALUES('directory-v1')");
  }
}

export function enqueue(sql: Query, resident: number) {
  sql('INSERT OR REPLACE INTO directory_queue(resident) VALUES(?)', resident);
}

type Value = string | number | null;
const columns = ['account_id','public_name','phone','email','ward','account_type','access_role','projects',
  'sms_opt_in','consent_updated_ms','last_login_ms','revision'] as const;
type Row = Record<typeof columns[number], Value>;

const upsert = `INSERT INTO accounts(${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')})
  ON CONFLICT(account_id) DO UPDATE SET ${columns.slice(1).map(c=>c+'=excluded.'+c).join(',')}
  WHERE excluded.revision>accounts.revision`;

export async function flushDirectory(sql: Query, write: (statement:string, rows:Value[][])=>Promise<unknown>) {
  const rows = sql<Row>(`SELECT a.resident AS account_id,r.name AS public_name,a.phone,a.email,a.ward,
    coalesce(a.kind,'incomplete') AS account_type,
    CASE WHEN a.team=1 THEN 'MP' WHEN EXISTS(SELECT 1 FROM assignments WHERE resident=a.resident)
      THEN 'Project' ELSE 'User' END AS access_role,
    (SELECT group_concat(project) FROM assignments WHERE resident=a.resident) AS projects,
    a.sms AS sms_opt_in,a.consent_updated AS consent_updated_ms,
    (SELECT created FROM activity WHERE resident=a.resident AND event IN ('Registration','Sign-in')
       ORDER BY id DESC LIMIT 1) AS last_login_ms,q.revision
    FROM directory_queue q JOIN accounts a ON a.resident=q.resident
    JOIN residents r ON r.id=a.resident ORDER BY q.revision LIMIT 30`);
  if (!rows.length) return;
  await write(upsert, rows.map(row=>columns.map(c=>row[c])));
  // A profile may have been edited again while awaiting D1.
  sql('DELETE FROM directory_queue WHERE revision<=?',rows[rows.length-1].revision);
}
