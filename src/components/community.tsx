'use client';

import { Suspense, useState, useEffect, useRef, useLayoutEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, ArrowLeft, Info, Search, MessagesSquare, X, ArrowDown, ArrowRight, ChevronRight, CircleUserRound, MapPin, Megaphone, PenLine, RefreshCw, Users } from 'lucide-react';
import { tenant, wardName } from '@/lib/tenant';
import { useSimulation } from '@/services/local';
import { send, useBoard, useText, type Change, type Entry, type View } from '@/services/community';
import { CommunityAccount, WardOptions } from './community-account';
import { Composer, Message } from './community-post';
import { LocalDate } from './preferences';
import Link from './link';
import {useInbox} from './chat-launcher';

type Screen = Exclude<View, 'chat' | 'replies' | 'reports'>;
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
  if(screen!=='announcements')return <Chat key={screen+ward} ward={ward} list={screen==='groups'}/>;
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

  const title = 'Announcements';
  const join = (slug = '', login = false) => setAccount({ ward: slug || ward || preferred, login });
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
          {writing && !account && <Composer {...actions} key={me?.id ?? 'guest'} ward={ward} notice={announce}
            done={() => setWriting(false)} />}
          {announce && <p className="muted">{t('Only The Lugarian staff can publish here. Announcements are read-only.')}</p>}
          {page?.entries.map(entry => <Message key={entry.id} entry={entry} {...actions} />)}
          {page && !page.entries.length && <div className="empty-board">
            {announce ? <Megaphone size={34} /> : <Users size={34} />}
            <h2>{t(announce ? 'No announcements yet' : 'Start the first discussion')}</h2>
            <p>{t(announce ? 'New notices for this area will appear here.' : 'Ask a question or share a local update with your neighbours.')}</p>
            {announce && <Link href="/alerts/" className="text-link">{t('Important notices')} <ArrowRight size={18} /></Link>}
          </div>}
          {page?.more && <button className="quiet-button" disabled={loading} onClick={() => reload(page.entries.at(-1)?.id)}>{t('Older messages')}</button>}
        {loading && <p role="status">{t('Loading…')}</p>}
        {!!me?.staff && <>
          <button className="quiet-button" aria-expanded={reviewing} onClick={() => setReviewing(!reviewing)}>{t('Review reports')}</button>
          {reviewing && <Reports actions={actions} />}
        </>}
      </div>
      <aside className="flow">
        <section className="task-column">
          <h2>{t('Ward groups')}</h2>
          {ordered.map(item => <Link key={item.slug} className="task-row" href={groupPath(item.slug)}>
            {item.name}{me?.groups.includes(item.slug) && <span className="small success">{t('Joined')}</span>}
            <ChevronRight size={20} />
          </Link>)}
        </section>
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

const chatDate=(time:number)=>new Date(time).toLocaleDateString('en-GB',{timeZone:'Africa/Nairobi',day:'numeric',month:'short',year:'numeric'});
function Chat({ward,list}:{ward:string;list:boolean}){
  const t=useText();
  const preferred=useSimulation().preferences.ward;
  const {page,failure,reload,loading}=useBoard('chat',ward);
  const {latest,unread,opened}=useInbox(true);
  const [account,setAccount]=useState<{ward:string;login:boolean}|null>(null);
  const [reply,setReply]=useState<Entry>();
  const [details,setDetails]=useState(false);
  const [review,setReview]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [query,setQuery]=useState('');
  const [away,setAway]=useState(false);
  const log=useRef<HTMLDivElement>(null);
  const historyHeight=useRef(0);

  const me=page?.me??null;
  const offline=!!failure;
  const joined=(slug:string)=>me?.groups.includes(slug);
  const count=(slug:string)=>page?.groups.find(item=>item.ward===slug)?.total??0;
  const join=(slug='',login=false)=>setAccount({ward:slug||ward||preferred,login});
  const change:Change=async fields=>{
    if(busy)return false;
    setBusy(true);setError('');
    try{
      await send(fields);
      if(fields.action==='logout'){
        setReply(undefined);setReview(false);setDetails(false);
        window.dispatchEvent(new Event('account-change'));
      }
      if(['publish','reply'].includes(String(fields.action)))setAway(false);
      await reload();
      window.dispatchEvent(new Event('chat-update'));
      return true;
    }catch(err){
      const message=err instanceof Error&&!(err instanceof TypeError)?err.message:'Could not connect. Try again.';
      setError(message);
      if(message==='Sign in to take part.')join('',true);
      return false;
    }finally{setBusy(false);}
  };
  const actions={me,change,busy,offline,join};
  const newest=page?.entries[0]?.id??0;
  const last=latest.find(row=>!ward||row.ward===ward||(!row.ward&&row.kind==='notice'));
  const incoming=(last?.id??0)>newest;
  const ready=!!page;
  useEffect(()=>{
    if(ready&&!away&&!offline&&incoming)void reload();
  },[last?.id,away,offline,incoming,reload,ready]);
  useLayoutEffect(()=>{
    const box=log.current;
    if(!box||away)return;
    const observer=new ResizeObserver(()=>{box.scrollTop=box.scrollHeight;});
    observer.observe(box);
    return ()=>observer.disconnect();
  },[away]);
  useLayoutEffect(()=>{
    const box=log.current;
    if(!box||!page)return;
    if(historyHeight.current){
      box.scrollTop+=box.scrollHeight-historyHeight.current;
      historyHeight.current=0;
    }else if(!away)box.scrollTop=box.scrollHeight;
  },[page,away]);
  useEffect(()=>{
    if(!list&&!away&&!offline&&newest)opened(ward,newest);
  },[list,away,offline,newest,ward,opened]);
  function membership(slug:string){
    const member=joined(slug);
    return <button className="chat-member" disabled={!page||busy||offline} onClick={()=>{
      if(!me)return join(slug);
      if(member&&!confirm(t('Leave this group? Your messages will stay public.')))return;
      void change({action:member?'leave':'join',ward:slug});
    }}>{member&&<Check size={15}/>}{t(member?'Leave group':'Join group')}</button>;
  }
  const all=t('All Lugari');
  const rooms=[{name:all,slug:''},...[...tenant.wards].sort((a,b)=>{
    const rank=(slug:string)=>latest.find(row=>row.ward===slug)?.id??(preferred===slug?0:-1);
    return rank(b.slug)-rank(a.slug);
  })].filter(item=>item.name.toLowerCase().includes(query.trim().toLowerCase()));
  const rows=[...(page?.entries??[])].reverse();
  const title=wardName(ward)||all;
  const identity=me?<button disabled={busy||offline} onClick={()=>change({action:'logout'})}>{t('Sign out')}</button>:
    <button disabled={offline} onClick={()=>join('',true)}>{t('Sign in')}</button>;
  return <div className={'chats'+(list?' chat-listing':'')}>
    {account&&<CommunityAccount {...account} close={()=>setAccount(null)} complete={async()=>{await reload();setAccount(null);window.dispatchEvent(new Event('account-change'));}}/>}
    <nav className="chat-list" aria-label={t('Community sections')}>
      <div className="chat-top"><Link href="/" aria-label={t('Home')}><ArrowLeft/></Link><h1>{t('Chats')}</h1>{identity}</div>
      <label className="chat-search"><Search size={18}/><input type="search" placeholder={t('Search chats')} aria-label={t('Search chats')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className="chat-tabs"><Link href={pages.feed}>{t('Feed')}</Link><Link href={pages.groups} aria-current={list?'page':undefined}>{t('Ward groups')}</Link><Link href={pages.announcements}>{t('Announcements')}</Link></div>
      {list&&<p>{t('Read any group. Join to post and reply. Your messages are public.')}</p>}
      {!rooms.length&&<p>{t('No matching chats')}</p>}
      {rooms.map(({slug,name})=>{
        const preview=slug?latest.find(row=>row.ward===slug):latest[0];
        return <section key={slug} className={slug===ward&&!list?'chat-selected':''}>
          <Link href={slug?groupPath(slug):pages.feed}>
            <span className={'chat-avatar tone-'+slug}>{slug?name.slice(0,2).toUpperCase():<MessagesSquare size={23}/>}</span>
            <div><h2>{name}{slug&&joined(slug)&&<Check size={14}/>}</h2>
              <small>{preview?preview.name+' · '+t(preview.body):slug?count(slug)+' '+t(count(slug)===1?'member':'members'):t('Public chat')}</small>
            </div>
            {unread.some(row=>row.ward===slug)&&<i aria-label={t('New messages')}/>}
          </Link>
          {list&&slug&&membership(slug)}
        </section>;
      })}
      {list&&error&&<p role="alert">{t(error)}</p>}
      {list&&failure&&<p role="status">{t(failure)}</p>}
    </nav>
    {!list&&<div className="chat-room">
      <nav className="chat-head" aria-label={t('Community sections')}>
        <Link href={pages.groups} aria-label={t('Ward groups')}><ArrowLeft size={22}/></Link>
        <span className={'chat-avatar tone-'+ward}>{ward?title.slice(0,2).toUpperCase():<MessagesSquare/>}</span>
        <button onClick={()=>setDetails(!details)} aria-expanded={details}><strong>{title}</strong><small>{t('Public chat')}{ward&&page?' · '+count(ward)+' '+t(count(ward)===1?'member':'members'):''}</small></button>
        <button aria-label={t('Chat details')} onClick={()=>setDetails(!details)}><Info size={21}/></button>
        <Link href="/" aria-label={t('Home')}><X size={22}/></Link>
      </nav>
      {details&&<aside className="chat-info">
        <div className="split">{me?.name}{identity}{ward&&membership(ward)}<Link href={pages.announcements}>{t('Announcements')}</Link>
        <button aria-label={t('Close')} onClick={()=>setDetails(false)}><X size={17}/></button></div>
        <p>{t('Respect your neighbours. Share information you can check. Keep phone numbers and private details out of messages.')}</p>
        <p>{t('Use Report to flag abuse, spam or misleading information for staff review.')}</p>
        <Link href="/community/culture/">{t('Culture and community')}</Link>
        {!!me?.staff&&<><button onClick={()=>setReview(!review)}>{t('Review reports')}</button>{review&&<Reports actions={actions}/>}</>}
      </aside>}
      {failure&&<div role="status" className="chat-status">{t(failure)} <button onClick={()=>reload()}>{t('Retry')}</button></div>}
      {error&&<div role="alert" className="chat-status">{t(error)} <button onClick={()=>setError('')}>{t('Close')}</button></div>}
      <div className="chat-log" ref={log} role="log" aria-label={title} onScroll={e=>{
        const box=e.currentTarget;
        setAway(box.scrollHeight-box.scrollTop-box.clientHeight>=60);
      }}>
        {page?.more&&<button className="chat-day" disabled={loading} onClick={()=>{
          historyHeight.current=log.current?.scrollHeight||0;
          void reload(rows[0]?.id);
        }}>{t('Older messages')}</button>}
        {!page&&loading&&<p className="chat-day">{t('Loading…')}</p>}
        {page&&!rows.length&&<div className="chat-empty"><MessagesSquare size={38}/><h2>{t('Start the first discussion')}</h2><p>{t('Ask a question or share a local update with your neighbours.')}</p></div>}
        {rows.map((entry,index)=><div key={entry.id} className="chat-row">
          {(!index||chatDate(entry.created)!==chatDate(rows[index-1].created))&&<div className="chat-day">{chatDate(entry.created)}</div>}
          <Message entry={entry} {...actions} respond={item=>{
            if(!me&&!offline)return join(item.ward);
            setReply(item);
            requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>('.chat-input textarea')?.focus());
          }}/>
        </div>)}
      </div>
      {away&&<button className="chat-jump" aria-label={t('New messages')} onClick={()=>{
        setAway(false);if(log.current)log.current.scrollTop=log.current.scrollHeight;
      }}>{incoming&&t('New messages')}<ArrowDown size={17}/></button>}
      {page&&<Composer key={(me?.id||0)+':'+(reply?.id||0)} {...actions} chat ward={reply?.ward??ward} parent={reply?.id} quote={reply?.name+' · '+reply?.body} done={()=>setReply(undefined)}/>}
    </div>}
  </div>;
}
