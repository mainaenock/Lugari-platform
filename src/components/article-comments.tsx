'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { send, useText } from '@/services/community';
import { CommunityAccount } from './community-account';

type Comment = {id:number;name:string;body:string;created:number;removable:number};
type Thread = {comments:Comment[];signedIn:boolean;more:boolean};

export function ArticleComments({kind,slug}:{kind:string;slug:string}) {
  const t = useText();
  const [thread,setThread] = useState<Thread>();
  const [login,setLogin] = useState(false);
  const [body,setBody] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const pending = useRef<AbortController | null>(null);
  const load = useCallback(async (before=0) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const params = new URLSearchParams({view:'comments',kind,slug,before:String(before)});
      const response = await fetch('/api/community?' + params,{cache:'no-store',signal:controller.signal});
      if (!response.ok) throw new Error();
      const page:Thread = await response.json();
      if (controller.signal.aborted) return;
      setThread(previous=>before && previous ? {...page,comments:[...previous.comments,...page.comments]} : page);
      setError('');
    } catch {
      if (!controller.signal.aborted) setError('Could not connect. Try again.');
    }
  },[kind,slug]);
  useEffect(()=>{
    const refresh = () => { void load(); };
    refresh();
    window.addEventListener('account-change',refresh);
    window.addEventListener('focus',refresh);
    return ()=>{
      pending.current?.abort();
      window.removeEventListener('account-change',refresh);
      window.removeEventListener('focus',refresh);
    };
  },[load]);
  async function change(id?:number) {
    if (busy || (id && !confirm(t('Remove this comment?')))) return;
    setBusy(true);
    setError('');
    try {
      await send(id ? {action:'remove-comment',kind,slug,id} : {action:'comment',kind,slug,body:body.trim()});
      if (!id) setBody('');
      await load();
    } catch(err) {
      const message = err instanceof Error && !(err instanceof TypeError) ? err.message : 'Could not connect. Try again.';
      if (message === 'Sign in to take part.') setLogin(true);
      setError(message);
    } finally { setBusy(false); }
  }
  return <section className="article-comments flow no-print" aria-labelledby="comments-title">
    <h2 id="comments-title"><MessageCircle size={22}/>{t('Comments')}</h2>
    {login && <CommunityAccount ward="" login close={()=>setLogin(false)} complete={()=>setLogin(false)}/>}
    {thread && (thread.signedIn ?
      <form className="flow-tight" onSubmit={event=>{event.preventDefault();void change();}}>
        <label className="field">{t('Write a comment')}
          <textarea rows={3} maxLength={1500} required value={body} disabled={busy} onChange={event=>setBody(event.target.value)}/>
        </label>
        <div className="split"><small className="muted">{t('Comments are public.')}</small>
          <button className="btn" disabled={busy || !body.trim()}>{t('Post comment')}</button>
        </div>
      </form> :
      <button type="button" className="quiet-button" onClick={()=>setLogin(true)}>{t('Sign in to comment')}</button>)}
    {error && <p role="alert">{t(error)} <button className="text-link" onClick={()=>load()}>{t('Retry')}</button></p>}
    {!thread && !error && <p role="status">{t('Loading…')}</p>}
    {thread?.comments.length===0 && <p className="small muted">{t('No comments yet.')}</p>}
    {thread?.comments.map(comment=><article key={comment.id}>
      <div className="rsrc-meta"><strong>{comment.name}</strong>
        <time dateTime={new Date(comment.created).toISOString()}>{new Date(comment.created).toLocaleString('en-KE',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Nairobi'})}</time>
        {!!comment.removable && <button className="text-link" disabled={busy} onClick={()=>change(comment.id)}>{t('Remove')}</button>}
      </div>
      <p className="publication-text">{comment.body}</p>
    </article>)}
    {thread?.more && <button type="button" className="text-link" disabled={busy} onClick={()=>load(thread.comments[thread.comments.length-1].id)}>{t('Older comments')}</button>}
  </section>;
}
