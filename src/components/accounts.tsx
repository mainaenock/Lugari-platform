'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from './link';
import { UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { send, useText, type Fields } from '@/services/community';
import { setPreference } from '@/services/local';
import { tenant, wardName } from '@/lib/tenant';
import { advertCategories, profileKind } from '@/lib/account-types';
import { projects } from '@/data/projects';

type Ad = {id:number; title:string; body:string; ward:string; category:string; status:string; resident:number};
type Account = {
  id:number; name:string; kind:string | null; ward:string; email:string | null; sms:number;
  admin:number; staff:number; assigned:string[]; ads:Ad[];
  pending:Ad[]; request?:{role:string; project:string}; decision?:{event:string};
  totals:{ward:string;total:number;opted:number}[];
};
const options = [['business','Business owner','businesses'],['employer','Employer','jobs']];
const title = (slug:string) => projects.find(p=>p.slug===slug)?.title;
const message = (err:unknown) => err instanceof Error && !(err instanceof TypeError) ? err.message : 'Check your connection and try again.';
const fields = (event:FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(event.currentTarget)) as Record<string,string>;

export function WardOptions() {
  return tenant.wards.map(ward => <option key={ward.slug} value={ward.slug}>{ward.name}</option>);
}

export function useAccount() {
  const [account,setAccount] = useState<Account|null>();
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    let current = true;
    let sequence=0;
    const refresh = async () => {
      const ticket=++sequence;
      try {
        const result = await fetch('/api/community?view=account',{cache:'no-store'});
        if (!result.ok) throw new Error();
        const data = await result.json();
        if (current && ticket===sequence) { setAccount(data.account); setFailed(false); }
      } catch { if (current && ticket===sequence) { setAccount(null); setFailed(true); } }
    };
    void refresh();
    window.addEventListener('focus',refresh);
    window.addEventListener('account-change',refresh);
    return ()=>{ current=false; window.removeEventListener('focus',refresh); window.removeEventListener('account-change',refresh); };
  },[]);
  return {account,failed};
}

export function AccountLink() {
  const {account} = useAccount();
  const t = useText();
  const label = t(account ? 'My account' : 'Sign in');
  const initial = account?.name?.trim().slice(0, 1).toUpperCase();
  return <Link className="account-avatar" href={account ? '/account/' : '/sign-in/'} aria-label={label} title={label}>
    <span aria-hidden="true">{initial || <UserRound size={20} />}</span>
  </Link>;
}

export function Credentials({registration=false,ward='',complete}:{registration?:boolean;ward?:string;complete?:()=>void}) {
  const t = useText();
  const router=useRouter();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [create,setCreate] = useState(registration);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = fields(event);
    setBusy(true); setError('');
    try {
      await send({...values,action:create?'register':'login'});
      const {account} = await (await fetch('/api/community?view=account',{cache:'no-store'})).json();
      if (!account) throw new Error('Please enable cookies to sign in.');
      setPreference('ward',account.ward);
      window.dispatchEvent(new Event('account-change'));
      if (complete && account.kind) complete();
      else router.replace('/account/');
    } catch(err) { setError(message(err)); setBusy(false); }
  }
  return <form className="flow credentials" key={String(create)} onSubmit={submit} method="post">
    <label className="field">{t('Phone number')}<input required type="tel" name="phone" autoComplete="username" placeholder="0712 345 678" maxLength={24}/></label>
    {create && <label className="field">{t('Ward')}<select name="ward" required defaultValue={ward}><option value="">{t('Choose ward')}</option><WardOptions/></select></label>}
    <label className="field">{t('Password')}<input required name="password" type="password" minLength={8} maxLength={72} autoComplete={create?'new-password':'current-password'}/>
      {create && <span className="small muted">{t('Use at least 8 characters.')}</span>}</label>
    {create && <>
      <label className="field">{t('Email (optional)')}<input type="email" name="email" autoComplete="email" maxLength={254}/></label>
      <details><summary>{t('Already have a community code?')}</summary><label className="field">{t('Previous code (optional)')}<input type="password" autoComplete="off" name="legacy" /></label></details>
      <p className="small muted">{t('Your phone and email stay private. You can choose ward SMS updates later.')}</p>
    </>}
    {error && <p role="alert" className="error">{t(error)}</p>}
    <button className="btn" disabled={busy}>{t(create?'Create account':'Sign in')}</button>
    {complete ? <button className="text-link" type="button" onClick={()=>{setCreate(!create); setError('');}}>{t(create?'Sign in':'Create account')}</button> :
    <Link className="text-link" href={create?'/sign-in/':'/register/'}>{t(create?'Already registered? Sign in':'Create account')}</Link>}
  </form>;
}

export function SignIn({registration=false}:{registration?:boolean}) {
  const {account} = useAccount();
  return <div className="panel flow account-form">{account ? <><Link className="btn" href="/account/">My account</Link><SignOut/></> : <Credentials registration={registration}/>}</div>;
}

export function SignOut() {
  const router=useRouter();
  const [error,setError]=useState('');
  return <><button className="text-link" onClick={async()=>{
    try { await send({action:'logout'}); window.dispatchEvent(new Event('account-change')); router.replace('/sign-in/'); }
    catch(err){setError(message(err));}
  }}>Sign out</button>{error && <p role="alert">{error}</p>}</>;
}

export function Profile({account:a}:{account:Account}) {
  const t=useText();
  const [error,setError]=useState('');
  const router=useRouter();
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const {business,employer,...values}=fields(event);
    try {
      await send({...values,action:'profile',kind:profileKind(!!business,!!employer),sms:values.sms?1:0});
      setPreference('ward',values.ward);
      window.dispatchEvent(new Event('account-change'));
      router.replace('/account/');
    } catch(err){setError(message(err));}
  }
  return <form className="panel flow" onSubmit={save}>
    <h2>{t(a.kind?'Account details':'How will you use The Lugarian?')}</h2>
    <fieldset className="flow-tight">
      <legend>{t('Account type')}</legend>
      <label className="check"><input type="checkbox" checked disabled/>{t('Resident')}</label>
      <p className="muted small">{t('Everyone is a resident. Select either or both options if they apply to you.')}</p>
      {options.map(([value,label,category])=><label className="check" key={value}>
        <input type="checkbox" name={value} defaultChecked={advertCategories(a.kind).includes(category)}/>{t(label)}
      </label>)}
    </fieldset>
    <p className="muted small">{t('Business owners can advertise services. Employers can post jobs. You can change this later.')}</p>
    <details open={!!a.kind} className="flow-tight">
      <summary>{t('Profile and ward')}</summary>
      <label className="field">{t('Public name')}<input name="name" defaultValue={a.name} maxLength={50}/></label>
      <label className="field">{t('Ward')}<select name="ward" defaultValue={a.ward} required><WardOptions/></select></label>
      <label className="field">{t('Email (optional)')}<input type="email" name="email" defaultValue={a.email || ''} maxLength={254}/></label>
    </details>
    <label className="check"><input type="checkbox" name="sms" defaultChecked={!!a.sms}/>{t('Send me ward updates by SMS when the service launches.')}</label>
    {error && <p role="alert">{error}</p>}
    <button className="btn">{t(a.kind?'Save changes':'Continue')}</button>
  </form>;
}

export function AccountTools({account:a}:{account:Account}) {
  const t=useText();
  const categories=advertCategories(a.kind);
  const roles=[t('Resident'),...options.filter(([, ,category])=>categories.includes(category)).map(([,label])=>t(label))];
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  async function run(data:Fields,form?:HTMLFormElement) {
    setBusy(true); setStatus('');
    try {
      await send(data);
      form?.reset();
      window.dispatchEvent(new Event('account-change'));
      setStatus(data.action==='progress'?'Progress published.':data.action==='advertise'?'Submitted for review.':'Changes saved.');
    } catch(err){setStatus(message(err));}
    finally {setBusy(false);}
  }
  function submit(event:FormEvent<HTMLFormElement>,action:string) {
    event.preventDefault();
    const f=fields(event);
    void run({...f,action,id:Number(f.id||0),percent:Number(f.percent||0),grant:1},event.currentTarget);
  }
  const [requestedRole,setRequestedRole]=useState('Project');
  return <>
    <section className="panel flow-tight">
      <div className="split"><h2>{a.name}</h2><span className="status">Account #{a.id}</span></div>
      {!a.admin && <p>{roles.join(' · ')} · {wardName(a.ward)} · {a.sms?'Ward SMS enabled':'Ward SMS off'}</p>}
      <div className="button-row">{!a.admin && <Link className="text-link" href="/account/settings/">Edit profile</Link>}
        {!!a.staff && <Link className="text-link" href="/portal/dashboard/">Team workspace</Link>}
        {!!a.admin && <Link className="text-link" href="/admin/dashboard/">Administration</Link>}
      </div>
    </section>
    {status && <p role="status" className="notice">{status}</p>}
    {a.assigned.map(slug=><form className="panel flow" key={slug} onSubmit={e=>submit(e,'progress')}>
      <h2>{title(slug)}</h2>
      <input type="hidden" name="project" value={slug}/>
      <label className="field">Work completed (%)<input type="number" name="percent" min="0" max="100" required/></label>
      <label className="field">Public update<textarea name="note" maxLength={1200} required placeholder="What has been completed and what comes next?"/></label>
      <p className="small muted">Your public name and update will appear on the project page immediately.</p>
      <div className="button-row"><button className="btn" disabled={busy}>Publish progress</button><Link className="text-link" href={'/projects/'+slug+'/'}>View public page</Link></div>
    </form>)}
    {!a.admin && <section className="panel flow-tight">
      <h2>Special access</h2>
      <p>{a.staff?'MP':a.assigned.length?'Project':'User'}</p>
      {a.request ? <p className="notice">Awaiting verification · {a.request.role} {title(a.request.project)}</p> : <>
        {a.decision?.event==='Request declined' && <p>Your previous request was declined.</p>}
        <details><summary>Request MP or Project access</summary>
          <form className="flow" onSubmit={e=>submit(e,'request-access')}>
            <label className="field">Requested role<select name="role" value={requestedRole} onChange={e=>setRequestedRole(e.target.value)}><option>Project</option><option>MP</option></select></label>
            {requestedRole==='Project' && <label className="field">Project<select required name="project"><option value="">Choose a project</option>{projects.map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}</select></label>}
            <label className="field">Full name and responsibility<textarea required maxLength={400} name="note"/></label>
            <p className="small muted">The site owner will check your identity before granting access. Do not include passwords or ID numbers.</p>
            <button className="btn" disabled={busy}>Request verification</button>
          </form>
        </details>
      </>}
    </section>}
    {!!a.staff && <>
      <section className="panel flow"><h2>Ward contacts</h2><p className="small muted">Registration and SMS preferences only. Numbers have not been verified. Messaging is not active.</p>
        {tenant.wards.map(w=>{const row=a.totals.find(r=>r.ward===w.slug);return <p key={w.slug}>{w.name} · {row?.total||0} accounts · {row?.opted||0} opted in</p>;})}
      </section>
      <section className="panel flow"><h2>Advertising review</h2>{!a.pending.length && <p>No listings awaiting review.</p>}
        {a.pending.map(ad=><article className="flow-tight" key={ad.id}><h3>{ad.title}</h3><p>{ad.category} · {wardName(ad.ward)} · #{ad.resident}</p><p>{ad.body}</p>
          <div className="button-row">{['Approve','Reject'].map(label=><button className="quiet-button" disabled={busy} key={label} onClick={()=>run({action:'review',id:ad.id,approve:Number(label==='Approve')})}>{label}</button>)}</div>
        </article>)}
      </section>
    </>}
    {!a.admin && categories.map(category=>{
      const business=category==='businesses';
      const heading=t(business?'My business':'Post a job');
      return <form key={category} className="panel flow" aria-label={heading} onSubmit={e=>submit(e,'advertise')}>
        <h2>{heading}</h2>
        <input type="hidden" name="category" value={category}/>
        <label className="field">{t(business?'Your business':'Job title')}
          <input name="title" required maxLength={100} placeholder={t(business?'Enter your business name':'Enter the job title')}/>
        </label>
        <label className="field">{t('Ward')}<select name="ward" defaultValue={a.ward}><WardOptions/></select></label>
        <label className="field">{t(business?'Business details':'Job details')}
          <textarea name="body" maxLength={1200} required placeholder={t(business?'Describe what you offer and how customers can reach you.':'Describe the work and how to apply.')}/>
        </label>
        <p>{t('Once approved, this will appear in')} <Link className="text-link" href={'/'+category+'/'}>{t(business?'Businesses':'Jobs')}</Link>. {t('Only include contact details you want to publish.')}</p>
        <button disabled={busy} className="btn">{t('Submit for review')}</button>
      </form>;
    })}
    {a.ads.map(ad=><p key={ad.id}>{t(ad.category==='businesses'?'My business':'Job')} · {ad.title} · {ad.status}</p>)}
  </>;
}

type Update = {id:number; percent:number; note:string; created:number; name:string};
export function Progress({slug,original}:{slug:string;original?:number}) {
  const [updates,setUpdates]=useState<Update[]>([]);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    async function load(){
      try{
        const res=await fetch('/api/community?view=progress&project='+encodeURIComponent(slug),{cache:'no-store'});
        if(!res.ok) throw new Error();
        const result=await res.json();
        if(active){setUpdates(result.updates);setFailed(false);}
      }catch{if(active)setFailed(true);}
    }
    void load();
    window.addEventListener('focus',load);
    const timer=setInterval(()=>{if(!document.hidden)void load();},60000);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',load);};
  },[slug]);
  const percent=updates[0]?.percent ?? original;
  return <>
    {failed && <p role="status">Unable to check for new project updates.</p>}
    {percent!==undefined ? <><strong>{percent}% complete</strong><progress className="w-full" value={percent} max={100} aria-label="Project progress"/></> : <p>Percentage progress is unavailable.</p>}
    {updates.map(u=><article key={u.id} className="flow-tight"><strong>{u.percent}% · {u.name}</strong><p>{u.note}</p><small>Project manager · {new Date(u.created).toLocaleString('en-KE',{timeZone:'Africa/Nairobi'})}</small></article>)}
    <p className="muted">The original status and financial records reflect the dated source.</p>
  </>;
}

export function Listings({category}:{category:string}) {
  const [ads,setAds]=useState<Ad[]>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    fetch('/api/community?view=adverts&category='+category,{cache:'no-store'}).then(r=>r.json()).then(data=>{if(active)setAds(data.ads);}).catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[category]);
  return <section className="flow">
    {failed ? <p>Unable to load listings.</p> : ads?.length===0 && <h2>No listings published yet</h2>}
    {ads?.map(ad=><article className="panel flow-tight" key={ad.id}><span className="eyebrow">Advertisement · {wardName(ad.ward)}</span><h2>{ad.title}</h2><p>{ad.body}</p></article>)}
    <Link className="text-link" href="/account/">{category==='jobs'?'Post a job':'Advertise your business'}</Link>
  </section>;
}
