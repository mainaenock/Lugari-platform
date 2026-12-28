'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Check, ChevronRight, CircleUserRound, MapPin, Megaphone, PenLine, RefreshCw, Users } from 'lucide-react';
import { tenant, wardName } from '@/lib/tenant';
import { useSimulation } from '@/services/local';
import { send, useBoard, useText, type Change, type View } from '@/services/community';
import { CommunityAccount, WardOptions } from './community-account';
import { Composer, Message } from './community-post';
import { LocalDate } from './preferences';
import Link from './link';

type Screen = Exclude<View, 'replies' | 'reports'>;
const pages = {
  feed: '/community/', groups: '/community/groups/', announcements: '/announcements/',
};
const groupPath = (slug: string) => pages.feed + '?ward=' + slug;

export function CommunityBoard({ screen }: { screen: Screen }) {
  return <Suspense fallback={<div className="wrap section" role="status">Loading…</div>}>
    <BoardRoute screen={screen} />
  </Suspense>;
}

function BoardRoute({ screen }: { screen: Screen }) {
  const params = useSearchParams();
  const slug = params.get('ward') ?? '';
  const ward = screen !== 'groups' && wardName(slug) ? slug : '';
  return <Board screen={screen} ward={ward} key={screen + ':' + ward} />;
}

function Board({ screen, ward }: { screen: Screen; ward: string }) {
  const t = useText();
  const router = useRouter();
  const preferred = useSimulation().preferences.ward;
  const { page, loading, failure, saved, reload } = useBoard(screen, ward);
  const [account, setAccount] = useState<{ ward: string; login: boolean } | null>(null);
  const [writing, setWriting] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const me = page?.me ?? null;
  const offline = !!failure;
  const announce = screen === 'announcements';
  const groups = screen === 'groups';
  const title = announce ? 'Announcements' : groups ? 'Ward groups' : 'Community';
  const join = (slug = '', login = false) => setAccount({ ward: slug || ward || preferred, login });
  const count = (slug: string) => page?.groups.find(item => item.ward === slug)?.total ?? 0;
  const ordered = [...tenant.wards].sort((a, b) => Number(b.slug === preferred) - Number(a.slug === preferred));

  const change: Change = async fields => {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await send(fields);
      if (fields.action === 'logout') {
        window.dispatchEvent(new Event('account-change'));
        setWriting(false);
        setReviewing(false);
      }
      await reload();
      return true;
    } catch (err) {
      const message = err instanceof Error && !(err instanceof TypeError) && !(err instanceof SyntaxError)
        ? err.message : 'Could not connect. Try again.';
      setError(message);
      if (message === 'Sign in to take part.') join('', true);
      return false;
    } finally { setBusy(false); }
  };
  const actions = { change, me, busy, offline, join };

  function membership(slug: string) {
    const member = me?.groups.includes(slug);
    return <button className={member ? 'quiet-button' : 'btn'} disabled={offline || busy || !page}
      onClick={() => {
        if (!me) return join(slug);
        if (member && !confirm(t('Leave this group? Your messages will stay public.'))) return;
        void change({ action: member ? 'leave' : 'join', ward: slug });
      }}>{member && <Check size={18} />}{t(member ? 'Leave group' : 'Join group')}</button>;
  }

  return <div className="community">
    <div className="wrap community-heading">
      <h1>{t(title)}</h1>
      {me ? <div className="community-identity">
        <CircleUserRound size={22} /><strong>{me.name}</strong>
        <button className="text-link" disabled={busy || offline} onClick={() => change({ action: 'logout' })}>{t('Sign out')}</button>
      </div> : <button className="text-link" disabled={offline} onClick={() => join('', true)}><CircleUserRound size={21} />{t('Sign in')}</button>}
    </div>
    <nav className="topic-band" aria-label={t('Community sections')}>
      <div className="topic-list wrap">
        {(['feed', 'groups', 'announcements'] as const).map(key =>
          <Link key={key} aria-current={screen === key ? 'page' : undefined}
            href={pages[key] + (key !== 'groups' && ward ? '?ward=' + ward : '')}>
            {t(key === 'feed' ? 'Feed' : key === 'groups' ? 'Ward groups' : 'Announcements')}
          </Link>)}
      </div>
    </nav>
    {account && <CommunityAccount {...account} close={() => { setAccount(null); if (!me) setWriting(false); }}
      complete={async () => { await reload(); setAccount(null); }} />}
    <div className="wrap board-layout">
      <div className="flow">
        {failure && <div role="status" className="notice">{t(failure)} {saved > 0 && <LocalDate value={new Date(saved).toISOString()} />}
          <button className="text-link" onClick={() => reload()}>{t('Retry')}</button></div>}
        {error && <div className="notice error board-error" role="alert">{t(error)}
          <button className="text-link" onClick={() => setError('')}>{t('Close')}</button></div>}
        {groups ? <>
          <p className="muted">{t('Read any group. Join to post and reply. Your messages are public.')}</p>
          <div className="group-list">
            {ordered.map(item => <section key={item.slug}>
              <Link href={groupPath(item.slug)}>
                <Users size={25} /><div><h2>{item.name}</h2>
                  <span className="small muted">{item.slug === preferred && t('My ward') + ' · '}
                    {page && count(item.slug) + ' ' + t(count(item.slug) === 1 ? 'member' : 'members')}</span>
                </div><ChevronRight size={22} />
              </Link>
              {membership(item.slug)}
            </section>)}
          </div>
        </> : <>
          <div className="board-toolbar">
            <label><MapPin size={19} /><select aria-label={t('Filter by ward')} value={ward}
              onChange={event => router.push(pages[screen] + (event.target.value ? '?ward=' + event.target.value : ''))}>
              <option value="">{t('All Lugari')}</option><WardOptions />
            </select></label>
            <button className="icon-button" aria-label={t('Refresh')} disabled={loading} onClick={() => reload()}><RefreshCw size={20} /></button>
            {!writing && (!announce || !!me?.staff) && <button className="btn" onClick={() => {
              setWriting(true);
              if (!me && !offline) join();
            }}><PenLine size={19} />{t(announce ? 'New announcement' : offline ? 'Write a draft' : 'New post')}</button>}
          </div>
          {ward && !announce && <div className="group-head">
            <h2>{t(wardName(ward) + ' Ward')}</h2>
            {membership(ward)}
          </div>}
          {writing && !account && <Composer {...actions} key={me?.id ?? 'guest'} ward={ward} notice={announce}
            done={() => setWriting(false)} />}
          {announce && <p className="muted">{t('Only Lugari.ke staff can publish here. Announcements are read-only.')}</p>}
          {page?.entries.map(entry => <Message key={entry.id} entry={entry} {...actions} />)}
          {page && !page.entries.length && <div className="empty-board">
            {announce ? <Megaphone size={34} /> : <Users size={34} />}
            <h2>{t(announce ? 'No announcements yet' : 'Start the first discussion')}</h2>
            <p>{t(announce ? 'New notices for this area will appear here.' : 'Ask a question or share a local update with your neighbours.')}</p>
            {announce && <Link href="/alerts/" className="text-link">{t('Important notices')} <ArrowRight size={18} /></Link>}
          </div>}
          {page?.more && <button className="quiet-button" disabled={loading} onClick={() => reload(page.entries.at(-1)?.id)}>{t('Older messages')}</button>}
        </>}
        {loading && <p role="status">{t('Loading…')}</p>}
        {!!me?.staff && <>
          <button className="quiet-button" aria-expanded={reviewing} onClick={() => setReviewing(!reviewing)}>{t('Review reports')}</button>
          {reviewing && <Reports actions={actions} />}
        </>}
      </div>
      <aside className="flow">
        {!groups && <section className="task-column">
          <h2>{t('Ward groups')}</h2>
          {ordered.map(item => <Link key={item.slug} className="task-row" href={groupPath(item.slug)}>
            {item.name}{me?.groups.includes(item.slug) && <span className="small success">{t('Joined')}</span>}
            <ChevronRight size={20} />
          </Link>)}
        </section>}
        <section className="board-guidance flow-tight">
          <h2>{t('Community rules')}</h2>
          <p>{t('Respect your neighbours. Share information you can check. Keep phone numbers and private details out of messages.')}</p>
          <p>{t('Use Report to flag abuse, spam or misleading information for staff review.')}</p>
          <Link className="text-link" href="/community/culture/">{t('Culture and community')} <ArrowRight size={17} /></Link>
        </section>
      </aside>
    </div>
  </div>;
}

function Reports({ actions }: { actions: Omit<Parameters<typeof Message>[0], 'entry'> }) {
  const { page, failure, reload } = useBoard('reports');
  const t = useText();
  const change: Change = async fields => {
    const ok = await actions.change(fields);
    if (ok) await reload();
    return ok;
  };
  return <section className="flow">
    {failure && <p role="alert">{t(failure)}</p>}
    {page?.entries.length === 0 && <p>{t('No reports waiting.')}</p>}
    {page?.entries.map(entry => <Message key={entry.id} entry={entry} {...actions} change={change} />)}
  </section>;
}
