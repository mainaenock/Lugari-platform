'use client';

import { useEffect, useState } from 'react';
import { privateGroups } from '@/lib/navigation';
import { tenant, wardName } from '@/lib/tenant';
import { send } from '@/services/community';
import { useAccount } from './accounts';
import { AdminView } from './admin';
import { InstitutionView } from './workspace';
import { BusinessDetails, type Ad } from './businesses';

export default function OwnerTools({tab,updated}:{tab:string;updated:()=>void}){
  const {account,failed}=useAccount();
  const [showAll,setShowAll]=useState<boolean>();
  const [tool,choose]=useState('wards');
  const [message,setMessage]=useState('');
  if(failed)return <p role="alert">Unable to load the review queue. Reload to try again.</p>;
  if(!account?.admin)return <p role="status">Checking access…</p>;
  if(tab==='More tools'){
    const [area,section]=tool.split('/');
    return <div className="flow">
      <label className="field">Choose a tool
        <select value={tool} onChange={e=>choose(e.target.value)}>
          <option value="wards">Ward contacts</option>
          {(['admin','portal'] as const).map(group=><optgroup key={group} label={group==='admin'?'Administration':'Community management'}>
            {privateGroups[group].filter(([,slug])=>!['dashboard','projects','team'].includes(slug) && !(group==='admin' && slug==='media')).map(([name,slug])=>
              <option key={slug} value={group+'/'+slug}>{slug==='ads'?'Advertising inquiries':name}</option>)}
          </optgroup>)}
        </select>
      </label>
      {tool==='wards'?<section className="panel flow"><h2>Ward contacts</h2>
        <p>Registration totals and SMS preferences. Messaging is not active.</p>
        {tenant.wards.map(w=>{const row=account.totals.find(r=>r.ward===w.slug);
          return <div className="split" key={w.slug}><strong>{w.name}</strong><span>{row?.total||0} accounts · {row?.opted||0} opted in</span></div>;})}
      </section>:<div className="flow" key={tool}>
        <p className="notice">These legacy tools use records saved in this browser.</p>
        {area==='admin'?<AdminView section={section}/>:<InstitutionView section={section}/>}
      </div>}
    </div>;
  }
  const category=tab==='Jobs'?'jobs':'businesses';
  const all=showAll??!account.reviewRequired[category];
  const ads=account.pending.filter(ad=>ad.category===category);
  return <section className="flow">
    <ReviewSetting category={category} required={account.reviewRequired[category]}/>
    <div className="button-row">
      <button className="chip" aria-pressed={all} onClick={()=>setShowAll(true)}>All listings</button>
      <button className="chip" aria-pressed={!all} onClick={()=>setShowAll(false)}>Awaiting review ({ads.length})</button>
    </div>
    {all?<ListingDirectory category={category} updated={updated}/>:<>
    {message && <p role="status">{message}</p>}
    {!ads.length && <p className="panel">No {tab==='Jobs'?'jobs':'businesses'} awaiting review.</p>}
    {ads.map(ad=><Review key={ad.id+'-'+ad.revision} ad={ad} done={approved=>{
      setMessage(ad.title+(ad.status==='Phone pending'?' phone number':'')+(approved?' approved.':' rejected.'));
      window.dispatchEvent(new Event('account-change'));
      updated();
    }}/>)}
    </>}
  </section>;
}

function ReviewSetting({category,required}:{category:'businesses'|'jobs';required:boolean}){
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function toggle(){
    setBusy(true);
    try{
      await send({action:'listing-review',category,required:Number(!required)});
      window.dispatchEvent(new Event('account-change'));
      setMessage('Setting saved.');
    }catch(e){setMessage(e instanceof Error?e.message:'Unable to save.');}
    finally{setBusy(false);}
  }
  return <section className="panel flow-tight">
    <label className="check">
      <input type="checkbox" checked={required} disabled={busy} onChange={toggle}/>
      <strong>Require review before publishing {category==='jobs'?'jobs':'businesses'}</strong>
    </label>
    <p>{required?'New submissions and edits need approval.':'New submissions and edits go live immediately.'} {category==='jobs'?'This includes reopened jobs.':'New or changed phone numbers still need verification.'}</p>
    <small>Existing requests stay in the queue.</small>
    <span role="status">{busy?'Saving…':message}</span>
  </section>;
}

function Review({ad,done}:{ad:Ad;done:(approved:boolean)=>void}){
  const [verified,check]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const phoneOnly=ad.status==='Phone pending';
  const business=ad.category==='businesses';
  async function decide(approve:boolean){
    setBusy(true);setError('');
    try{
      await send({action:'review',id:ad.id,revision:ad.revision,approve:Number(approve),verified:Number(verified)});
      done(approve);
    }catch(e){setError(e instanceof Error?e.message:'Unable to save.');setBusy(false);}
  }
  return <article className="panel flow business">
    <span className="eyebrow">{wardName(ad.ward)} · Account #{ad.resident} · {phoneOnly?'Published · Verify phone only':ad.published?'Edit':'New listing'}</span>
    <h2>{ad.title}</h2>
    {business?<BusinessDetails ad={ad}/>:<p className="business-body">{ad.body}</p>}
    {business && !ad.phone && <p>Ask the owner to add a business phone before approval.</p>}
    {ad.needsVerification && <label className="check"><input type="checkbox" checked={verified} onChange={e=>check(e.target.checked)}/>I contacted the owner and verified {ad.phone} for this business.</label>}
    {error && <p role="alert">{error}</p>}
    <div className="button-row">
      <button className="btn" disabled={busy || (business && !ad.phone) || (ad.needsVerification && !verified)} onClick={()=>decide(true)}>{phoneOnly?'Approve number':'Approve'}</button>
      <button className="quiet-button" disabled={busy} onClick={()=>decide(false)}>{phoneOnly?'Reject number':'Reject'}</button>
    </div>
  </article>;
}

type ManagedAd=Ad & {ownerName:string;created:number;current:Ad|null};
type Results={ads:ManagedAd[];more:boolean};

function ListingDirectory({category,updated}:{category:string;updated:()=>void}){
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('all');
  const [offset,setOffset]=useState(0);
  const [version,refresh]=useState(0);
  const [message,setMessage]=useState('');
  const [result,setResult]=useState<Results>();
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    const timer=setTimeout(async()=>{
      try{
        const data=await send({action:'admin-listings',category,search,filter,offset}) as Results;
        if(!active)return;
        if(!data.ads.length && offset){setOffset(offset-20);return;}
        setResult(data);
      }catch(e){if(active)setError(e instanceof Error?e.message:'Could not load listings.');}
    },search?250:0);
    return ()=>{active=false;clearTimeout(timer);};
  },[category,search,filter,offset,version]);
  function reload(start:number){
    setOffset(start);setResult(undefined);setError('');refresh(n=>n+1);
  }
  return <section className="flow">
    <div className="panel flow-tight">
      <label className="field">Search listings<input type="search" maxLength={100} value={search} placeholder="Title, ward, owner or account number" onChange={e=>{setSearch(e.target.value);reload(0);}}/></label>
      <div className="split">
        <label className="field">Visibility<select value={filter} onChange={e=>{setFilter(e.target.value);reload(0);}}>
          <option value="all">All except removed</option><option value="public">Public only</option><option value="removed">Removed</option>
        </select></label>
        <button className="quiet-button" onClick={()=>reload(offset)}>Refresh listings</button>
      </div>
    </div>
    {message && <p role="status">{message}</p>}
    {error?<p role="alert">{error}</p>:!result?<p role="status">Loading listings…</p>:<>
      {!result.ads.length && <p>No matching listings.</p>}
      {result.ads.map(ad=><ListingCard key={ad.id} ad={ad} removed={()=>{
        setMessage(ad.title+' removed.');reload(offset);updated();
        window.dispatchEvent(new Event('account-change'));
      }}/>)}
      {(offset>0 || result.more) && <div className="split">
        <button className="quiet-button" disabled={!offset} onClick={()=>reload(offset-20)}>Previous</button>
        <span>Page {offset/20+1}</span>
        <button className="quiet-button" disabled={!result.more} onClick={()=>reload(offset+20)}>Next</button>
      </div>}
    </>}
  </section>;
}

function ListingCard({ad,removed}:{ad:ManagedAd;removed:()=>void}){
  const [confirming,confirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [expanded,expand]=useState(false);
  const display=ad.current||ad;
  async function remove(){
    setBusy(true);setError('');
    try{
      await send({action:'remove-listing',category:ad.category,id:ad.id,revision:ad.revision,status:ad.status});
      removed();
    }catch(e){setBusy(false);setError(e instanceof Error?e.message:'Unable to remove listing.');}
  }
  function details(item:Ad){
    return ad.category==='jobs'?<p className="business-body">{item.body}</p>:<BusinessDetails ad={item}/>;
  }
  return <article className="panel flow-tight business">
    <div className="split"><h2>{display.title}</h2><span className="status">{ad.published?'Public':'Hidden'} · {ad.status}</span></div>
    <p>{wardName(display.ward)} · {ad.ownerName||'Account'} #{ad.resident} · {new Date(ad.created).toLocaleDateString('en-GB',{timeZone:'Africa/Nairobi'})}</p>
    {ad.current && ad.title!==display.title && <p>Submitted title: {ad.title}</p>}
    {!expanded && <p className="business-preview">{display.body}</p>}
    {expanded && <>
      {ad.current && <strong>Public version</strong>}
      {details(display)}
      {ad.current && <><strong>Latest submission · {ad.title} · {wardName(ad.ward)}</strong>{details(ad)}</>}
    </>}
    <div className="button-row">
      <button className="text-link" aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?'Hide details':'View details'}</button>
      {!confirming && ad.status!=='Removed' && <button className="quiet-button" onClick={()=>confirm(true)}>Remove listing</button>}
    </div>
    {confirming && <div className="flow-tight">
      <p>Remove “{display.title}”? This hides the listing, cancels any review and prevents the owner from reopening it.</p>
      <div className="button-row">
        <button className="btn" disabled={busy} onClick={remove}>Confirm removal</button>
        <button className="quiet-button" disabled={busy} onClick={()=>{confirm(false);setError('');}}>Cancel</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>}
  </article>;
}
