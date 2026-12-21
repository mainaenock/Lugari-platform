import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { communityAPI, handle, initialize, staffDigest } from '../workers/board.ts';

test('memberships, announcements, ownership, moderation and revocation', async () => {
  const db = new DatabaseSync(':memory:');
  const sql = (q, ...args) => db.prepare(q).all(...args);
  initialize(sql);
  initialize(sql);
  const secret = randomUUID();
  let staff = await staffDigest(secret);
  const origin = 'https://lugari.test';
  const request = async (cookie, data, expected = 200, from = origin) => {
    const get = typeof data === 'string';
    const url = origin + '/api/community' + (get ? data : '');
    const response = await communityAPI(new Request(url, {
      method: get ? 'GET' : 'POST', headers: { cookie, origin: from, 'content-type': 'application/json' },
      body: get ? undefined : JSON.stringify(data),
    }), command => handle(sql, command, staff));
    const result = await response.json();
    assert.equal(response.status, expected, JSON.stringify(result.error));
    return { ...result, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  const resident = await request('', { action: 'register', name: 'Test Resident', ward: 'mautuma', staff: true });
  const second = await request('', { action: 'register', name: 'Second Reader', ward: 'lugari' });
  const post = { action: 'publish', ward: 'mautuma', body: 'Market day?' };
  await request('', post, 401);
  await request(resident.cookie, post, 403, 'https://elsewhere.test');
  await request(second.cookie, post, 403);
  await request(resident.cookie, { ...post, action: 'announce', title: 'News' }, 403);
  await request(resident.cookie, post);
  const feed = await request('', '?ward=mautuma');
  assert.equal(feed.entries.length, 1);
  assert.equal(feed.entries[0].staff, 0);
  assert.equal(feed.me, null);
  assert.deepEqual((await request('', '?view=groups')).entries, []);
  const id = feed.entries[0].id;
  await request(second.cookie, { action: 'join', ward: 'mautuma' });
  await request(second.cookie, { action: 'reply', id, body: 'Friday' });
  await request(second.cookie, { action: 'like', id });
  await request(second.cookie, { action: 'like', id });
  assert.equal((await request('', '?ward=mautuma')).entries[0].likes, 1);
  await request(second.cookie, { action: 'remove', id }, 403);
  await request(second.cookie, { action: 'report', id, reason: 'Spam' });
  await request(resident.cookie, '?view=reports', 403);
  const admin = await request('', { action: 'login', code: secret });
  assert.equal((await request(admin.cookie, '?view=reports')).entries[0].reasons, 'Spam');
  await request(admin.cookie, { action: 'remove', id });
  assert.equal((await request('', '?view=replies&id=' + id)).entries.length, 0);
  await request(admin.cookie, { action: 'announce', title: 'Test notice', body: 'Staff message', ward: 'lugari' });
  const notice = (await request('', '?view=announcements&ward=lugari')).entries[0];
  assert.equal(notice.title, 'Test notice');
  assert.equal((await request('', '?view=announcements&ward=mautuma')).entries.length, 0);
  await request(second.cookie, { action: 'reply', id: notice.id, body: 'Reply' }, 400);
  staff = '';
  await request('', { action: ' login ' }, 400);
  await request('', { action: 'login', code: '' }, 401);
  await request('', '?view=reports', 403);
  assert.equal((await request('', '')).me, null);
  await request(admin.cookie, '?view=reports', 403);
  await request(resident.cookie, { action: 'logout' });
  await request(resident.cookie, post, 401);
  const restored = await request('', { action: 'login', code: resident.code });
  assert.deepEqual((await request(restored.cookie, '')).me.groups, ['mautuma']);
  db.close();
});
