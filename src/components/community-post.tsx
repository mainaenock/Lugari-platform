'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Smile, Ellipsis, Send, X, BadgeCheck, ChevronDown, Flag, MessageCircle, ThumbsUp, Trash2 } from 'lucide-react';
import { useBoard, useText, type Change, type Entry, type Member } from '@/services/community';
import { wardName } from '@/lib/tenant';
import { useSimulation } from '@/services/local';
import { WardOptions } from './community-account';
import { LocalDate } from './preferences';
import { MediaPicker, ReactionImage, splitReaction, withReaction, type Reaction } from './chat-media';
import { ReadAloud } from './read-aloud';

type Actions = {
  me: Member | null;
  change: Change;
  busy: boolean;
  offline: boolean;
  join: (ward: string) => void;
};

export function Composer({ me, join, ward, notice, parent, change, busy, offline, done, chat, quote }: Actions & {
  chat?:boolean; quote?:string;
  ward: string; notice?: boolean; parent?: number; done: () => void;
}) {
  const t = useText();
  const suffix = ':' + (parent ?? (notice ? 'notice' : 'post')) + ':' + ward;
  const guest = 'lugari-draft:guest' + suffix;
  const draft = me ? 'lugari-draft:' + me.id + suffix : guest;
  // Composers mount only after a visitor opens one.
  const [saved] = useState<{ body: string; title: string; destination: string } | null>(() => {
    try { return JSON.parse(localStorage.getItem(draft) || localStorage.getItem(guest) || 'null'); }
    catch { return null; }
  });
  const [body, setBody] = useState(saved?.body || '');
  const [title, setTitle] = useState(saved?.title || '');
  const [destination, setDestination] = useState(saved?.destination || ward || (notice ? '' : me?.groups[0] || ''));
  const input=useRef<HTMLTextAreaElement>(null);
  const [picker,setPicker]=useState<'emoji'|'gif'>();
  const [tooLong,setTooLong]=useState(false);
  const {gif,text}=splitReaction(body);
  const limit=gif?1500-withReaction(' ',gif).length+1:1500;
  function choose(next?:Reaction){
    const message=withReaction(text,next);
    if(message.length>1500){setTooLong(true);return;}
    save(message,title,destination);
    setPicker(undefined);
  }
  function insert(icon:string){
    const field=input.current;
    if(!field)return;
    const start=field.selectionStart;
    const updated=text.slice(0,start)+icon+text.slice(field.selectionEnd);
    if(updated.length>limit){setTooLong(true);return;}
    save(withReaction(updated,gif),title,destination);
    requestAnimationFrame(()=>field.setSelectionRange(start+icon.length,start+icon.length));
  }
  const [stored, setStored] = useState(!!saved);
  function save(text: string, heading: string, group: string) {
    setTooLong(false);
    setBody(text);
    setTitle(heading);
    setDestination(group);
    try {
      if (text || heading) localStorage.setItem(draft, JSON.stringify({ body: text, title: heading, destination: group }));
      else localStorage.removeItem(draft);
      if (me && saved) localStorage.removeItem(guest);
      setStored(!!(text || heading));
    } catch { setStored(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await change({ action: parent ? 'reply' : notice ? 'announce' : 'publish', body, title, ward: destination, id: parent || 0 })) {
      setPicker(undefined);
      save('', '', destination);
      if (!parent || chat) done();
    }
  }
  const mustJoin = !!(me && !me.staff && destination && !me.groups.includes(destination));
  if(chat) return <form className="chat-compose" onSubmit={submit} onKeyDown={event=>{if(event.key==='Escape')setPicker(undefined);}}>
    {parent && <div className="chat-quote">{quote}<button type="button" aria-label={t('Close')} onClick={done}><X size={18}/></button></div>}
    {!ward && !parent && <label>{t('Send to')} <select required value={destination} onChange={event=>save(body,title,event.target.value)}>
      <option value="">{t('Choose ward')}</option><WardOptions/>
    </select></label>}
    {gif&&<div className="chat-attachment"><ReactionImage gif={gif}/>
      <button type="button" disabled={busy} aria-label={t('Remove GIF')} onClick={()=>choose()}><X size={17}/></button></div>}
    {picker&&<MediaPicker tab={picker} setTab={setPicker} disabled={busy} close={()=>setPicker(undefined)} choose={choose} insert={insert}/>}
    {tooLong&&<small role="alert">{t('Shorten the message to add this.')}</small>}
    <div className="chat-input">
      <div className="chat-tools">
        <button type="button" aria-label={t('Choose emoji')} aria-expanded={picker==='emoji'} onMouseDown={e=>e.preventDefault()} onClick={()=>setPicker(picker==='emoji'?undefined:'emoji')}><Smile size={22}/></button>
        <button type="button" aria-label={t('Choose GIF')} aria-expanded={picker==='gif'} onClick={()=>setPicker(picker==='gif'?undefined:'gif')}><span>GIF</span></button>
      </div>
      <textarea ref={input} aria-label={t(parent?'Your reply':'Your post')} placeholder={t(gif?'Add a caption':'Message')} value={text} disabled={busy}
        rows={1} required={!gif} maxLength={limit} onChange={event=>save(withReaction(event.target.value,gif),title,destination)}
        onKeyDown={event=>{
          if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing&&window.matchMedia('(pointer:fine)').matches){
            event.preventDefault();
            if(body.trim()&&!offline&&!mustJoin&&me&&!busy)event.currentTarget.form?.requestSubmit();
          }
        }}/>
      {mustJoin?<button className="chat-join" type="button" disabled={offline||busy} onClick={()=>change({action:'join',ward:destination})}>{t('Join group')}</button>:
      !me&&!offline?<button type="button" aria-label={t('New post')} onClick={()=>join(destination)}><Send size={20}/></button>:
      <button aria-label={t(parent?'Post reply':'Send message')} disabled={!body.trim()||offline||busy}><Send size={20}/></button>}
    </div>
    {stored&&offline&&<small>{t('Draft saved on this device')}</small>}
  </form>;
  return <form className="compose flow-tight" onSubmit={submit}>
    {!parent && <label className="field">{t(notice ? 'Send to' : 'Ward group')}
      <select value={destination} required={!notice} onChange={event => save(body, title, event.target.value)}>
        <option value="">{t(notice ? 'All Lugari' : 'Choose ward')}</option>
        <WardOptions />
      </select>
    </label>}
    {notice && <label className="field">{t('Announcement title')}
      <input value={title} onChange={event => save(body, event.target.value, destination)} required maxLength={100} />
    </label>}
    <label className="field">{t(parent ? 'Your reply' : notice ? 'Message' : 'Your post')}
      <textarea value={body} maxLength={1500} required rows={parent ? 3 : 5}
        onChange={event => save(event.target.value, title, destination)} />
    </label>
    <p className="small muted">{t('Public message. Keep phone numbers and private details out.')}</p>
    {stored && <p className="small success">{t('Draft saved on this device')}</p>}
    <div className="button-row">
      {mustJoin ? <button type="button" className="btn" disabled={offline || busy} onClick={() => change({ action: 'join', ward: destination })}>
        {t('Join group')} · {wardName(destination)}</button> :
      !me && !offline ? <button type="button" className="btn" onClick={() => join(destination)}>{t('Join the community')}</button> :
      <button className="btn" disabled={!body.trim() || offline || busy || (notice && !title.trim())}>
        {t(parent ? 'Post reply' : notice ? 'Publish announcement' : 'Publish post')}
      </button>}
      <button type="button" disabled={busy} className="quiet-button" onClick={done}>{t('Close')}</button>
      {(body || title) && <button type="button" className="text-link" disabled={busy} onClick={() => {
        if (confirm(t('Discard this draft?'))) save('', '', destination);
      }}>{t('Discard draft')}</button>}
    </div>
  </form>;
}

function Replies({ post, close, ...actions }: Actions & { post: Entry; close: () => void }) {
  const { page, failure, reload, loading } = useBoard('replies', '', post.id);
  const t = useText();
  const change: Change = async fields => {
    const ok = await actions.change(fields);
    if (ok) await reload();
    return ok;
  };
  return <section className="replies flow">
    {failure && <p role="status">{t(failure)}</p>}
    {actions.me ? <Composer key={actions.me.id} {...actions} change={change} parent={post.id} ward={post.ward} done={close} /> :
      <button className="quiet-button" disabled={actions.offline} onClick={() => actions.join(post.ward)}>{t('Join to reply')}</button>}
    {loading && <p role="status">{t('Loading…')}</p>}
    {page?.entries.map(entry => <Message key={entry.id} entry={entry} {...actions} change={change} />)}
    {page?.more && <button className="quiet-button" disabled={loading} onClick={() => reload(page.entries.at(-1)?.id)}>{t('Older replies')}</button>}
  </section>;
}

export function Message({ entry, respond, ...actions }: Actions & { entry: Entry; respond?:(entry:Entry)=>void }) {
  const { me, change, busy, offline } = actions;
  const t = useText();
  const { saver } = useSimulation().preferences;
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(false);
  const notice = entry.kind === 'notice';
  const welcome = entry.kind === 'welcome';
  const reply = entry.kind === 'reply';
  const initials = entry.name.split(' ').slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const displayTitle = welcome ? t(entry.title) : entry.title;
  const {gif,text}=notice||welcome?{gif:undefined,text:entry.body}:splitReaction(entry.body);
  const displayText = welcome ? t(text) : text;
  const chat=!!respond;
  return <article className={'message' + (chat&&entry.mine?' mine':'') + (notice ? ' broadcast' : '')}>
    {chat?<div className="chat-byline"><strong>{entry.name}</strong>{!!entry.staff&&<BadgeCheck size={15}/>}<span>{wardName(entry.ward)||t('All Lugari')}</span>
      <button type="button" aria-label={t('Message options')} aria-expanded={open} onClick={()=>{setOpen(!open);setReport(false);}}><Ellipsis size={18}/></button>
    </div>:<header>
      <span className={'avatar' + (entry.staff ? ' staff' : '')} aria-hidden="true">{entry.staff ? <BadgeCheck size={26} /> : initials}</span>
      <div>
        <strong>{entry.name}</strong>{!!entry.staff && <span className="byline">{t(notice ? 'Announcement' : 'Staff')}</span>}
        <p className="small muted">{wardName(entry.ward) || t('All Lugari')} · <LocalDate value={new Date(entry.created).toISOString()} /></p>
      </div>
    </header>}
    {chat&&entry.quote&&<blockquote>{entry.quote}</blockquote>}
    {displayTitle && <h2>{displayTitle}</h2>}
    {gif&&<div className="chat-sticker"><ReactionImage gif={gif}/></div>}
    {displayText&&<p className="message-copy">{displayText}</p>}
    {/* The same small local photo is included in the offline directory. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {welcome && !saver && !chat && <img className="discussion-photo" src="/media/hero-480.webp" width="480" height="360"
      alt={t('Road construction in Lugari')} />}
    {notice && <ReadAloud paragraphs={[entry.title, entry.body]} />}
    {entry.reasons && <p className="notice">{t('Reported')} · {entry.reasons}</p>}
    {chat&&<div className="chat-meta">
      {!!entry.likes&&<span><ThumbsUp size={12}/> {entry.likes}</span>}
      {!!entry.replies&&<span><MessageCircle size={12}/> {entry.replies}</span>}
      <time dateTime={new Date(entry.created).toISOString()}>{new Date(entry.created).toLocaleTimeString('en-KE',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Africa/Nairobi'})}</time></div>}
    {(!chat||open)&&<div className="message-actions">
      {!reply && <button disabled={busy || offline} aria-pressed={!!entry.liked} onClick={() =>
        me ? change({ action: entry.liked ? 'unlike' : 'like', id: entry.id }) : actions.join(entry.ward)}>
        <ThumbsUp size={19} /> {t(entry.liked ? 'Liked' : 'Like')} {entry.likes || ''}
      </button>}
      {respond && !reply && !notice && <button onClick={()=>{respond(entry);setOpen(false);setReport(false);}}><MessageCircle size={15}/>{t('Reply')} {entry.replies||''}</button>}
      {!chat && !reply && !notice && <button aria-expanded={open} onClick={() => setOpen(!open)}>
        <MessageCircle size={20} />{t(entry.replies ? 'Replies' : 'Reply')} {entry.replies || ''}<ChevronDown size={16} />
      </button>}
      {!!(entry.mine || me?.staff) && <button disabled={busy || offline} onClick={() => {
        if (confirm(t('Remove this message and its replies?'))) change({ action: 'remove', id: entry.id });
      }}><Trash2 size={18} />{t('Remove')}</button>}
      {entry.reasons && <button disabled={busy} onClick={() => change({ action: 'dismiss', id: entry.id })}>{t('Dismiss report')}</button>}
      {!entry.mine && !me?.staff && <button disabled={busy || offline || !!entry.reported} aria-expanded={report}
        onClick={() => me ? setReport(!report) : actions.join(entry.ward)}>
        <Flag size={17} />{t(entry.reported ? 'Reported' : 'Report')}
      </button>}
    </div>}
    {report && <form className="flow-tight" onSubmit={async event => {
      event.preventDefault();
      const reason = String(new FormData(event.currentTarget).get('reason'));
      if (await change({ action: 'report', reason, id: entry.id })) setReport(false);
    }}>
      <label className="field">{t('Reason for reporting')}<select name="reason">
        {['Spam', 'Harassment', 'Misleading information', 'Other'].map(reason => <option key={reason} value={reason}>{t(reason)}</option>)}
      </select></label>
      <button className="btn" disabled={busy}>{t('Send report')}</button>
    </form>}
    {!chat && open && <Replies post={entry} close={() => setOpen(false)} {...actions} />}
  </article>;
}
