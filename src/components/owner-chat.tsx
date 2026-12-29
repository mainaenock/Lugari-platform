'use client';

import {useEffect, useState} from 'react';
import {ChevronDown, Flag, MessagesSquare, RefreshCw, Search, X} from 'lucide-react';
import {send} from '@/services/community';
import {tenant, wardName} from '@/lib/tenant';
import {ReactionImage, splitReaction} from './chat-media';

type Row={
  id:number; sender:number; name:string; senderWard:string|null; chatGroup:string;
  created:number; kind:string; title:string|null; body:string; quote:string|null; flags:string|null;
};
type Batch={rows:Row[];next:number};
type Stats={messages:number;senders:number;replies:number;reported:number};
type Totals={stats:Stats;totals:{chatGroup:string;senderWard:string|null;amount:number}[]};
const empty={days:0,group:'',ward:'',kind:'',search:'',sender:0};
const kinds:Record<string,string>={post:'Message',reply:'Reply',notice:'Announcement',welcome:'Welcome'};
const date=new Intl.DateTimeFormat('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'});

export default function OwnerChat({reported,person,members,updated}:{updated:()=>void;reported:boolean;person:(id:number)=>void;members:(group:string)=>void}){
  const [filters,setFilters]=useState({...empty,kind:reported?'reported':''});
  const [analytics,setAnalytics]=useState(false);
  const [summary,setSummary]=useState<Totals>();
  const [rows,setRows]=useState<Row[]>([]);
  const [before,setBefore]=useState(0);
  const [next,setNext]=useState(0);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const [revision,refresh]=useState(0);
  function change(patch:Partial<typeof empty>){
    setSummary(undefined);setFilters({...filters,...patch});setRows([]);setBefore(0);setNext(0);setBusy(true);setError('');
  }
  useEffect(()=>{
    let current=true;
    const timer=setTimeout(async()=>{
      try{
        const result=await send({action:'review-chat',...filters,before,analytics:Number(analytics)});
        if(!current)return;
        if(analytics){setSummary(result as Totals);return;}
        const batch=result as Batch;
        setRows(previous=>before?[...previous,...batch.rows]:batch.rows);
        setNext(batch.next);
      }catch(err){
        if(!current)return;
        setRows([]);setNext(0);
        setError(err instanceof Error&&!(err instanceof TypeError)?err.message:'Could not load messages. Please retry.');
      }finally{if(current)setBusy(false);}
    },filters.search&&!before?300:0);
    return ()=>{current=false;clearTimeout(timer);};
  },[filters,before,revision,analytics]);

  async function moderate(row:Row,action:'dismiss'|'remove'){
    if(action==='remove'&&!confirm('Remove this public message and all its replies?'))return;
    setBusy(true);
    try{
      await send({action,id:row.id});
      change({});updated();
    }catch(err){
      setError(err instanceof Error?err.message:'Could not save the decision.');
      setBusy(false);
    }
  }
  const wards=tenant.wards.map(w=><option key={w.slug} value={w.slug}>{w.name}</option>);
  return <div className="oa-review">
    <div className="oa-chat-mode">
      <button aria-pressed={!analytics} onClick={()=>{setAnalytics(false);change({});}}>Messages</button>
      <button aria-pressed={analytics} onClick={()=>{setAnalytics(true);change({});}}>Analytics</button>
    </div>
    <section className="panel">
      <div className="oa-chat-filters">
        <label className="field"><span><Search size={15} className="inline"/> Search chat</span>
          <input type="search" placeholder="Message, name or #ID" maxLength={100} value={filters.search} onChange={e=>change({search:e.target.value})}/></label>
        <label className="field">Chat group<select value={filters.group} onChange={e=>change({group:e.target.value})}>
          <option value="">All groups</option><option value="general">Constituency-wide only</option>{wards}</select></label>
        <label className="field">Sender’s ward<select value={filters.ward} onChange={e=>change({ward:e.target.value})}>
          <option value="">All wards</option>{wards}</select></label>
        <label className="field">Show<select value={filters.kind} onChange={e=>change({kind:e.target.value})}>
          <option value="">All messages</option><option value="reported">Reported only</option><option value="post">Posts</option>
          <option value="reply">Replies</option><option value="notice">Announcements</option></select></label>
        <label className="field">Period<select value={filters.days} onChange={e=>change({days:Number(e.target.value)})}>
          <option value={0}>All time</option>{[7,30,90].map(d=><option key={d} value={d}>Last {d} days</option>)}
        </select></label>
      </div>
      <div className="oa-chat-tools">
        {filters.sender>0&&<button type="button" onClick={()=>change({sender:0})}>Sender #{filters.sender} <X size={14}/></button>}
        {filters.group&&filters.group!=='general'&&<button onClick={()=>members(filters.group)}>View group members</button>}
        <button onClick={()=>change(empty)}>Reset filters</button>
        <button disabled={busy} onClick={()=>change({})}><RefreshCw size={14}/>Refresh</button>
      </div>
    </section>
    {analytics&&summary?<ChatStats data={summary} review={patch=>{setAnalytics(false);change(patch);}}/>:
    <section className="panel">
      <div className="split"><h2><MessagesSquare size={18} className="inline"/> Public messages</h2><small>Newest first · East Africa Time</small></div>
      {error&&<p role="alert" className="error">{error} <button className="text-link" onClick={()=>{setBusy(true);setError('');setBefore(0);refresh(n=>n+1);}}>Retry</button></p>}
      {!busy&&!error&&!rows.length&&<p className="oa-no-chat">No messages match these filters.</p>}
      {rows.map(row=>{
        const {text,gif}=splitReaction(row.body);
        return <article className="oa-chat-row" key={row.id}>
          <div className="split"><div><strong>{row.name}</strong> <small>#{row.sender} · {wardName(row.senderWard??'')||'No registered ward'}</small></div>
            <time dateTime={new Date(row.created).toISOString()}>{date.format(row.created)}</time></div>
          <div className="oa-chat-tags"><span>{wardName(row.chatGroup)||'All Lugari'}</span>{kinds[row.kind]}
            {row.flags&&<b><Flag size={13}/>{row.flags}</b>}</div>
          {row.quote&&<blockquote>{row.quote}</blockquote>}
          {row.title&&<strong>{row.title}</strong>}
          {gif&&<ReactionImage gif={gif} still/>}
          {text&&<p>{text}</p>}
          <div className="oa-chat-tools">
            <button disabled={busy} onClick={()=>change({sender:row.sender,search:''})}>Filter by sender</button>
            {row.senderWard&&<button onClick={()=>person(row.sender)}>View account</button>}
            {row.flags&&<button disabled={busy} onClick={()=>moderate(row,'dismiss')}>Dismiss report</button>}
            <button className="oa-remove" disabled={busy} onClick={()=>moderate(row,'remove')}>Remove message</button>
          </div>
        </article>;
      })}
      {busy&&<p role="status" className="oa-no-chat">Loading messages…</p>}
      {!busy&&!!next&&<button className="quiet-button" onClick={()=>{setBusy(true);setBefore(next);}}>Load older messages <ChevronDown size={16}/></button>}
    </section>}
  </div>;
}

function ChatStats({data,review}:{data:Totals;review:(patch:Partial<typeof empty>)=>void}){
  const {stats,totals}=data;
  const metrics=[['Messages',stats.messages],['Unique senders',stats.senders],['Replies',stats.replies],['Reported messages',stats.reported]];
  function chart(group:boolean){
    const values=new Map<string,number>();
    for(const row of totals){
      const key=(group?row.chatGroup:row.senderWard)||'';
      values.set(key,(values.get(key)||0)+row.amount);
    }
    return <section className="panel">
      <h2>{group?'Messages by chat group':'Messages by registered ward'}</h2>
      <p>{group?'Where messages were posted':'Where senders are currently registered'}</p>
      {!stats.messages&&<p className="oa-no-chat">No activity for these filters.</p>}
      {[...values].sort((a,b)=>b[1]-a[1]).map(([key,count])=>
        <button key={key} className="oa-breakdown" disabled={!group&&!key}
          onClick={()=>review(group?{group:key||'general'}:{ward:key})}>
          <span>{wardName(key)||(group?'All Lugari':'No registered ward')}</span>
          <span><i style={{width:(count*100/stats.messages)+'%',background:group?'#267b63':'#dc7853'}}/></span>
          <strong>{count}</strong>
        </button>)}
    </section>;
  }
  return <>
    <div className="oa-cards">{metrics.map(([label,value])=><div className="oa-card" key={label}>{label}<strong>{value}</strong></div>)}</div>
    <div className="oa-comparison">{chart(true)}{chart(false)}</div>
    <div className="split"><small>Includes public posts, replies and notices still on the site. Dates use East Africa Time.</small>
      <button className="btn" onClick={()=>review({})}>Review matching messages</button></div>
  </>;
}
