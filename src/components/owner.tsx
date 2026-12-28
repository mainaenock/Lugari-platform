'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from './link';
import { projects } from '@/data/projects';
import { tenant, wardName } from '@/lib/tenant';
import { send } from '@/services/community';
import { ShieldCheck, Search, Users, ClipboardCheck, History } from 'lucide-react';

type Person = {
  resident:number; name:string; phone:string; email:string; kind:string; role:string; ward:string; sms:number;
  lastLogin:number; requested:number; wanted:string; note:string; project:string; assigned:string;
  event:string; eventId:number; created:number;
};
type Directory = {queues:{ads:number;reports:number};results:Person[]; total:number; counts:{total:number;pending:number;special:number;sms:number}};
const labels:Record<string,string>={resident:'Resident',business:'Business owner',employer:'Employer',incomplete:'Profile incomplete'};
const projectName=(slug:string)=>projects.find(p=>p.slug===slug)?.title || slug;
const date=(time:number)=>time?new Date(time).toLocaleString('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'}):'No recorded sign-in';
const errorText=(error:unknown)=>error instanceof Error && !(error instanceof TypeError)?error.message:'Check your connection and try again.';
const initialFilters={search:'',ward:'',role:'',kind:'',offset:0};

export default function Owner() {
  const [invitation,setInvitation]=useState('');
  const [mode,setMode]=useState('loading');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const secret=new URLSearchParams(window.location.hash.slice(1)).get('invite') || '';
    if(secret) window.history.replaceState(window.history.state,'',window.location.pathname);
    fetch('/api/community?view=owner',{cache:'no-store'}).then(r=>r.json()).then(result=>{
      setInvitation(secret);
      const restricted=result.privateSetup ?? result.codeRequired ?? true;
      setMode(result.admin?'dashboard':result.setup && (!restricted || secret)?'setup':'login');
    }).catch(()=>setError('Connect to the internet and reload this page.'));
  },[]);
  const setup=mode==='setup';
  async function authenticate(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    if(setup && form.get('password')!==form.get('confirm')) {setError('The passwords do not match.');return;}
    setBusy(true);setError('');
    try {
      await send({action:setup?'owner-setup':'owner-login',email:String(form.get('email')),password:String(form.get('password')),setupCode:setup?invitation:''});
      setInvitation('');
      window.dispatchEvent(new Event('account-change'));
      setMode('dashboard');
    } catch(err){setError(errorText(err));}
    finally{setBusy(false);}
  }
  if(mode==='dashboard')return <Dashboard exit={()=>{setMode('login');window.dispatchEvent(new Event('account-change'));}}/>;
  return <div className="wrap section"><div className="panel flow account-form">
    <span className="action-icon"><ShieldCheck/></span>
    <h1>Super admin</h1>
    {mode==='loading' ? !error && <p>Checking access…</p> :
      <form className="flow" method="post" onSubmit={authenticate}>
        <p>{setup?'Create your owner password.':'Sign in with the owner email and password.'}</p>
        <label className="field">Email<input type="email" name="email" required autoComplete="username"/></label>
        <label className="field">{setup?'New password':'Password'}<input name="password" type="password" minLength={10} required autoComplete={setup?'new-password':'current-password'}/></label>
        {setup && <><p className="small muted">Use at least 10 characters.</p><label className="field">Confirm password<input type="password" name="confirm" required autoComplete="new-password"/></label></>}
        <button className="btn" disabled={busy}>{setup?'Create owner password':'Sign in'}</button>
      </form>}
    {error && <p role="alert" className="error">{error}</p>}
  </div></div>;
}

function Dashboard({exit}:{exit:()=>void}) {
  const [tab,setTab]=useState('People');
  const [filters,setFilters]=useState(initialFilters);
  const [directory,setDirectory]=useState<Directory>();
  const [selected,setSelected]=useState<Person>();
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [revision,refresh]=useState(0);
  const history=tab==='Activity';
  useEffect(()=>{
    let current=true;
    async function load(){
      try {
        const result=await send({action:'directory',...filters,history:Number(tab==='Activity'),pending:Number(tab==='Requests')}) as Directory;
        if(current){setDirectory(result);setError('');}
      }catch(err){
        if(current){setDirectory(undefined);setSelected(undefined);setError(errorText(err));}
      }
    }
    const timer=setTimeout(load,200);
    const check=()=>{void load();};
    window.addEventListener('focus',check);
    const interval=setInterval(check,60000);
    return ()=>{current=false;clearTimeout(timer);clearInterval(interval);window.removeEventListener('focus',check);};
  },[filters,revision,tab]);
  async function act(values:Record<string,string|number>){
    setBusy(true);setError('');setNotice('');
    try{
      await send(values);
      if(values.action==='logout'){exit();return;}
      setSelected(undefined);setDirectory(undefined);
      setNotice(values.action==='end-sessions'?'Account signed out on all devices.':'Access decision saved.');
      refresh(n=>n+1);
    }catch(err){setError(errorText(err));}
    finally{setBusy(false);}
  }
  function change(patch:Partial<typeof filters>){
    setSelected(undefined);setNotice('');setDirectory(undefined);
    setFilters({...filters,offset:0,...patch});
  }
  const counts=directory?.counts;
  return <div className="wrap section flow owner">
    <div className="split"><div><p className="eyebrow">Super admin</p><h1>Account management</h1></div>
      <button className="quiet-button" disabled={busy} onClick={()=>act({action:'logout'})}>Sign out</button></div>
    <div className="metric-grid">{[['Accounts',counts?.total],['Awaiting review',counts?.pending],['MP or Project',counts?.special],['SMS opt-ins',counts?.sms]].map(([label,value])=>
      <div key={label} className="panel flow-tight"><strong className="text-2xl">{value??'—'}</strong><p>{label}</p></div>)}</div>
    <div className="button-row"><Link className="text-link" href="/admin/ads/">Review advertisements ({directory?.queues.ads??'…'})</Link><Link className="text-link" href="/community/">Community reports ({directory?.queues.reports??'…'})</Link></div>
    <div className="button-row">{['People','Requests','Activity'].map((label,i)=>{
      const Icon=[Users,ClipboardCheck,History][i];
      return <button className={tab===label?'btn':'quiet-button'} aria-pressed={tab===label} key={label} onClick={()=>{setTab(label);change(initialFilters);}}><Icon size={18}/>{label}</button>;
    })}</div>
    <div className="panel flow">
      <form className="owner-filters" onSubmit={e=>e.preventDefault()}>
        <label className="field"><span><Search className="inline" size={16}/> Find a person</span><input type="search" placeholder="Name, phone, email or #" value={filters.search} onChange={e=>change({search:e.target.value})}/></label>
        <label className="field">Ward<select value={filters.ward} onChange={e=>change({ward:e.target.value})}><option value="">All wards</option>{tenant.wards.map(w=><option key={w.slug} value={w.slug}>{w.name}</option>)}</select></label>
        <label className="field">Account type<select value={filters.kind} onChange={e=>change({kind:e.target.value})}><option value="">All types</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field">Access<select value={filters.role} onChange={e=>change({role:e.target.value})}><option value="">All roles</option><option>User</option><option>MP</option><option>Project</option></select></label>
        <button type="button" className="quiet-button" onClick={()=>change(initialFilters)}>Reset</button>
      </form>
      {notice && <p className="success" role="status">{notice}</p>}
      {error && <p role="alert" className="error">{error}</p>}
      {selected && <Review key={selected.resident} person={selected} busy={busy} act={act} close={()=>setSelected(undefined)}/>}
      {!directory ? !error && <p role="status">Loading…</p> : <>
        <div className="split"><h2>{tab} ({directory.total})</h2><small>Times shown in East Africa Time</small></div>
        {history && <p className="small muted">Registrations, sign-ins, failed attempts for known accounts and access decisions since tracking began.</p>}
        {!directory.results.length ? <p>No matching records.</p> :
          <div className="data-table"><table><thead><tr><th>Person</th><th>Contact</th><th>Ward</th><th>Type & access</th><th>{history?'Activity':'Last sign-in'}</th>{!history && <th>Review</th>}</tr></thead>
          <tbody>{directory.results.map(p=><tr key={history?p.eventId:p.resident}>
            <th scope="row">{p.name||'Super admin'}<br/>{p.resident && <small>#{p.resident}</small>}</th>
            <td>{p.phone}<br/>{p.email}</td><td>{wardName(p.ward)}{p.sms===1 && <p>SMS opt-in</p>}</td>
            <td>{labels[p.kind]}<br/>{p.role}</td>
            <td>{history?<>{p.event}<br/>{date(p.created)}</>:date(p.lastLogin)}</td>
            {!history && <td>{p.wanted && <p>Requested {p.wanted}</p>}<button className="quiet-button" onClick={()=>{setSelected(p);setError('');setNotice('');requestAnimationFrame(()=>document.getElementById('review-access')?.focus());}}>Review #{p.resident}</button></td>}
          </tr>)}</tbody></table></div>}
        {directory.total>30 && <div className="button-row"><button className="quiet-button" disabled={!filters.offset} onClick={()=>change({offset:filters.offset-30})}>Previous</button><span>Page {filters.offset/30+1}</span><button disabled={filters.offset+30>=directory.total} className="quiet-button" onClick={()=>change({offset:filters.offset+30})}>Next</button></div>}
      </>}
    </div>
  </div>;
}

type Decision = (values:Record<string,string|number>)=>Promise<void>;
function Review({person:p,busy,act,close}:{person:Person;busy:boolean;act:Decision;close:()=>void}) {
  const [role,setRole]=useState(p.wanted||p.role);
  const [project,setProject]=useState(p.project||p.assigned?.split(',')[0]||'');
  const base={action:'access',id:p.resident,requested:p.requested||0};
  return <form className="panel flow" onSubmit={e=>{
    e.preventDefault();
    const verified=Number(new FormData(e.currentTarget).has('verified'));
    void act({...base,role,project,verified});
  }}>
    <div className="split"><h2 id="review-access" tabIndex={-1}>{p.name} · #{p.resident}</h2><button className="quiet-button" type="button" onClick={close}>Close</button></div>
    <p>{p.phone} · {p.email||'No email'} · {wardName(p.ward)} · {labels[p.kind]}</p>
    <p>Current access: {p.role} {p.assigned?.split(',').map(projectName).join(', ')}</p>
    {p.assigned?.split(',').map(slug=><div className="split" key={slug}><span>{projectName(slug)}</span>
      <button type="button" className="quiet-button" disabled={busy} onClick={()=>act({...base,role:'Unassign',project:slug})}>Remove assignment</button></div>)}
    {p.wanted && <div className="notice flow-tight"><strong>Requested {p.wanted} {projectName(p.project)}</strong><p>{p.note}</p><small>{date(p.requested)}</small></div>}
    <div className="grid two">
      <label className="field">Access role<select name="role" value={role} onChange={e=>setRole(e.target.value)}>
        <option>User</option><option>MP</option><option>Project</option>
      </select></label>
      {role==='Project' && <label className="field">Assigned project<select required name="project" value={project} onChange={e=>setProject(e.target.value)}>
        <option value="">Choose a project</option>{projects.map(item=><option key={item.slug} value={item.slug}>{item.title}</option>)}
      </select></label>}
    </div>
    <p>{role==='MP'?'MP can moderate, review listings and publish announcements. This removes any project assignments.':role==='User'?'User removes all MP and project permissions. The public account type stays the same.':'Project allows progress updates on the selected project. Existing projects are retained and MP access is removed.'}</p>
    {role!=='User' && <label key={role+project} className="check"><input type="checkbox" required name="verified"/>I verified this person’s identity and authority for this role independently.</label>}
    <div className="button-row">
      <button disabled={busy} className="btn">{role==='User'?'Set user access':'Approve '+role}</button>
      {p.wanted && <button type="button" disabled={busy} className="quiet-button" onClick={()=>act({...base,role:'Reject'})}>Decline request</button>}
      <button type="button" disabled={busy} className="quiet-button" onClick={()=>act({action:'end-sessions',id:p.resident})}>Sign out all devices</button>
    </div>
  </form>;
}
