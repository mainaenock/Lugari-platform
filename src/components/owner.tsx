'use client';

import { useEffect, useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import './owner.css';
const OwnerTools=dynamic(()=>import('./owner-tools'));
const OwnerChat=dynamic(()=>import('./owner-chat'),{loading:()=> <p role="status">Loading chat…</p>});
import Link from './link';
import { usePublications } from '@/services/publications';
import { BriefcaseBusiness, Settings, Newspaper } from 'lucide-react';
const Publisher = dynamic(() => import('./publisher'));
import { tenant, wardName } from '@/lib/tenant';
import { send } from '@/services/community';
import { ShieldCheck, Search, Users, ClipboardCheck, History, LayoutGrid, Megaphone, Flag, ExternalLink, LogOut, ArrowRight, MessageSquare, Menu, X, FolderKanban, UserRoundCheck, LockKeyhole } from 'lucide-react';

type Person = {
  resident:number; name:string; phone:string; email:string; kind:string; role:string; ward:string; sms:number;
  lastLogin:number; requested:number; wanted:string; note:string; project:string; assigned:string;
  event:string; eventId:number; created:number;
};


type Month={month:string; registrations:number; logins:number};
type Directory = {ownerEmail:string;trend?:Month[];types?:{kind:string;amount:number}[];queues:{ads:number;jobs:number;reports:number};results:Person[]; total:number; counts:{total:number;pending:number;special:number;sms:number}};
const labels:Record<string,string>={resident:'Resident',business:'Resident · Business owner',employer:'Resident · Employer',business_employer:'Resident · Business owner · Employer',incomplete:'Profile incomplete'};
const segments:Record<string,string>={resident:'Resident only',business:'Business owner only',employer:'Employer only',business_employer:'Business owner & employer',incomplete:'Profile incomplete'};
const typeFilters={resident:'All residents',business:'Business owners',employer:'Employers',resident_only:segments.resident,business_only:segments.business,employer_only:segments.employer,business_employer:segments.business_employer,incomplete:segments.incomplete};
const date=(time:number)=>time?new Date(time).toLocaleString('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'medium',timeStyle:'short'}):'No recorded sign-in';
const errorText=(error:unknown)=>error instanceof Error && !(error instanceof TypeError)?error.message:'Check your connection and try again.';
const initialFilters={group:'',search:'',ward:'',role:'',kind:'',offset:0};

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
    {mode==='loading' ? !error && <p>Checking accessâ€¦</p> :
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
  const [tab,setTab]=useState('Overview');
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
        const result=await send({action:'directory',...filters,summary:Number(tab==='Chat'||tab==='Reports'),overview:Number(tab==='Overview'),history:Number(tab==='Activity'),pending:Number(tab==='Requests')}) as Directory;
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
  const [menu,setMenu]=useState(false);
  const [query,setQuery]=useState('');
  function navigate(page:string,patch:Partial<typeof filters>={}){
    setTab(page);change({...initialFilters,...patch});setMenu(false);setQuery('');setError('');
    window.scrollTo(0,0);
  }
  const overview=tab==='Overview';
  const pages=[
    {name:'Overview',icon:LayoutGrid,description:'Monitor accounts, access requests and community activity.'},
    {name:'News',icon:Newspaper,description:'Write stories, arrange photos and publish to the news page.'},
    {name:'Projects',icon:FolderKanban,description:'Publish new projects or update existing records.'},
    {name:'Advertisements',icon:Megaphone,description:'Manage business listings and verify phone numbers.'},
    {name:'Jobs',icon:BriefcaseBusiness,description:'Manage posted jobs and review new vacancies.'},
    {name:'People',icon:Users,description:'Find residents, manage roles and assign projects.'},
    {name:'Requests',icon:ClipboardCheck,description:'Verify MP and project access before approving a request.'},
    {name:'Chat',icon:MessageSquare,description:'Review public conversations and compare activity across wards and groups.'},
    {name:'More tools',icon:Settings,description:'Manage ward contacts, case work, campaigns and site records.'},
    {name:'Activity',icon:History,description:'Review account activity and access decisions.'}
  ];
  return <div className="owner">
    <aside className={menu?'oa-open':''} id="oa-menu">
      <div className="oa-brand"><span/><div className="brand-name"><b>The</b> Lugarian<small>Admin workspace</small></div></div>
      <nav aria-label="Workspace">
        <h3>Workspace</h3>
        {pages.map(({name,icon:Icon})=><button key={name} aria-current={tab===name?'page':undefined} onClick={()=>navigate(name)}><Icon/>{name}{name==='Advertisements' && <b>{directory?.queues.ads}</b>}{name==='Jobs' && <b>{directory?.queues.jobs}</b>}</button>)}
        <button aria-current={tab==='Reports'?'page':undefined} onClick={()=>navigate('Reports')}><Flag/>Reports <b>{directory?.queues.reports}</b></button>
        <h3>Your website</h3>
        <Link href="/"><ExternalLink/>View website</Link>
        <Link href="/projects/"><ExternalLink/>View projects</Link>
      </nav>
      <button className="oa-out" disabled={busy} onClick={()=>act({action:'logout'})}><LogOut size={17}/>Sign out</button>
      <small><LockKeyhole size={13}/>Protected admin workspace</small>
    </aside>
    <div className="oa-main">
      <header>
        <button className="oa-toggle" aria-controls="oa-menu" aria-expanded={menu} aria-label="Workspace menu" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
        <form onSubmit={e=>{e.preventDefault();navigate('People',{search:query.trim()});}}>
          <Search size={20}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search accounts" placeholder="Find a person…"/>
        </form>
        <Link href="/">View website <ExternalLink size={16}/></Link>
        <div className="oa-profile"><b>M</b><div>Super admin<small>{directory?.ownerEmail}</small></div></div>
      </header>
      <div className="oa-content">
        <div className="oa-crumb"><button onClick={()=>navigate('Overview')}>Workspace</button> / <span>{tab}</span></div>
        <div className="split oa-heading"><div><h1>{overview?'Dashboard':tab}</h1><p>{pages.find(p=>p.name===tab)?.description??'Review flagged public messages.'}</p></div>
          {overview && <button className="btn" onClick={()=>navigate('Requests')}><ClipboardCheck size={17}/>Review requests</button>}
        </div>
        {error && <p role="alert" className="error">{error}</p>}
        {['Advertisements','Jobs','More tools'].includes(tab)?<OwnerTools key={tab} tab={tab} updated={()=>refresh(n=>n+1)}/>:
        tab==='News'||tab==='Projects'?<Publisher key={tab} kind={tab==='News'?'news':'projects'}/>:
        tab==='Chat'||tab==='Reports'?<OwnerChat key={tab} reported={tab==='Reports'}
          person={id=>navigate('People',{search:'#'+id})} members={group=>navigate('People',{group})}
          updated={()=>refresh(n=>n+1)}/>:
        overview ? <>
          <div className="oa-scope">
            <label>Registered ward<select value={filters.ward} onChange={e=>change({ward:e.target.value})}><option value="">All wards</option>{tenant.wards.map(w=><option key={w.slug} value={w.slug}>{w.name}</option>)}</select></label>
            <label>Group membership<select value={filters.group} onChange={e=>change({group:e.target.value})}><option value="">Any membership</option>{tenant.wards.map(w=><option key={w.slug} value={w.slug}>{w.name}</option>)}</select></label>
            <button className="quiet-button" onClick={()=>change(initialFilters)}>Reset</button>
          </div>
          <Overview directory={directory} navigate={(page,patch)=>navigate(page,{...filters,...patch})}/>
        </> :
    <div className="panel flow">
      {filters.group&&<button className="text-link" onClick={()=>change({group:''})}>{wardName(filters.group)} group members <X size={15}/></button>}
      <form className="owner-filters" onSubmit={e=>e.preventDefault()}>
        <label className="field"><span><Search className="inline" size={16}/> Find a person</span><input type="search" placeholder="Name, phone, email or #" value={filters.search} onChange={e=>change({search:e.target.value})}/></label>
        <label className="field">Ward<select value={filters.ward} onChange={e=>change({ward:e.target.value})}><option value="">All wards</option>{tenant.wards.map(w=><option key={w.slug} value={w.slug}>{w.name}</option>)}</select></label>
        <label className="field">Account type<select value={filters.kind} onChange={e=>change({kind:e.target.value})}><option value="">All types</option>{Object.entries(typeFilters).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field">Access<select value={filters.role} onChange={e=>change({role:e.target.value})}><option value="">All roles</option><option>User</option><option>MP</option><option>Project</option></select></label>
        <button type="button" className="quiet-button" onClick={()=>change(initialFilters)}>Reset</button>
      </form>
      {notice && <p className="success" role="status">{notice}</p>}
      {selected && <Review key={selected.resident} person={selected} busy={busy} act={act} close={()=>setSelected(undefined)}/>}
      {!directory ? !error && <p role="status">Loadingâ€¦</p> : <>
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
    </div>}
      </div>
    </div>
  </div>;
}

type Decision = (values:Record<string,string|number>)=>Promise<void>;
function Review({person:p,busy,act,close}:{person:Person;busy:boolean;act:Decision;close:()=>void}) {
  const projects=usePublications().catalog.list('projects');
  const projectName=(slug:string)=>projects.find(p=>p.slug===slug)?.title || slug;
  const [role,setRole]=useState(p.wanted||p.role);
  const [project,setProject]=useState(p.project||p.assigned?.split(',')[0]||'');
  const base={action:'access',id:p.resident,requested:p.requested||0};
  return <form className="panel flow" onSubmit={e=>{
    e.preventDefault();
    const verified=Number(new FormData(e.currentTarget).has('verified'));
    void act({...base,role,project,verified});
  }}>
    <div className="split"><h2 id="review-access" tabIndex={-1}>{p.name} Â· #{p.resident}</h2><button className="quiet-button" type="button" onClick={close}>Close</button></div>
    <p>{p.phone} Â· {p.email||'No email'} Â· {wardName(p.ward)} Â· {labels[p.kind]}</p>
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
    {role!=='User' && <label key={role+project} className="check"><input type="checkbox" required name="verified"/>I verified this personâ€™s identity and authority for this role independently.</label>}
    <div className="button-row">
      <button disabled={busy} className="btn">{role==='User'?'Set user access':'Approve '+role}</button>
      {p.wanted && <button type="button" disabled={busy} className="quiet-button" onClick={()=>act({...base,role:'Reject'})}>Decline request</button>}
      <button type="button" disabled={busy} className="quiet-button" onClick={()=>act({action:'end-sessions',id:p.resident})}>Sign out all devices</button>
    </div>
  </form>;
}

function Overview({directory,navigate}:{directory?:Directory;navigate:(page:string,patch?:Partial<typeof initialFilters>)=>void}) {
  const counts=directory?.counts;
  const months=directory?.trend??[];
  const highest=Math.max(0,...months.flatMap(m=>[m.registrations,m.logins]));
  const peak=Math.max(2,Math.ceil(highest/2)*2);
  const colors=['#215c4e','#ee7355','#eab33e','#8271b9','#88aebe'];
  const groups=Object.entries(segments).map(([kind,label],i)=>({
    kind,label,color:colors[i],value:directory?.types?.find(t=>t.kind===kind)?.amount??0
  }));
  let end=0;
  const stops=groups.map(g=>{
    const start=end;
    end+=100*g.value/(counts?.total||1);
    return g.color+' '+start+'% '+end+'%';
  });
  const cards=[
    {title:'Total accounts',value:counts?.total,hint:'Registered users',Icon:Users},
    {title:'Awaiting review',value:counts?.pending,hint:'Pending access requests',Icon:ClipboardCheck},
    {title:'Special access',value:counts?.special,hint:'MP and project accounts',Icon:UserRoundCheck},
    {title:'SMS opt-ins',value:counts?.sms,hint:'Agreed to receive texts',Icon:MessageSquare}
  ];
  return <>
    <div className="oa-cards">{cards.map(({title,value,hint,Icon})=>
      <div className="oa-card" key={title}><div>{title}<span><Icon size={18}/></span></div><strong>{value??'—'}</strong><small>{hint}</small></div>)}</div>
    <div className="oa-charts">
      <section className="oa-card">
        <div className="split"><h2>Account activity</h2><small className="oa-range">Last 6 months</small></div>
        <p>New registrations and successful sign-ins</p>
        <div className="oa-legend"><span><i style={{background:colors[1]}}/>Registrations</span><span><i style={{background:colors[0]}}/>Sign-ins</span></div>
        <div className="oa-chart">
          {[peak,peak/2,0].map((n,i)=><div className="oa-line" style={{top:i*50+'%'}} key={n}><span>{n}</span></div>)}
          {months.map(m=>{
            const label=new Date(m.month+'-01T00:00:00Z').toLocaleString('en-GB',{month:'short',timeZone:'UTC'});
            const detail=m.month+' · '+m.registrations+' registrations · '+m.logins+' sign-ins';
            return <div className="oa-pair" key={m.month} title={detail} role="img" aria-label={detail}>
              {[m.registrations,m.logins].map((n,i)=><div key={i} style={{height:100*n/peak+'%',background:colors[1-i]}}>{n>0 && <b>{n}</b>}</div>)}
              <span>{label}</span>
            </div>;
          })}
          {!highest && <span className="oa-empty">{directory?'No activity in this period':'Loading activity…'}</span>}
        </div>
        <button className="oa-more" onClick={()=>navigate('Activity')}>View activity log <ArrowRight size={16}/></button>
      </section>
      <section className="oa-card">
        <div className="split"><h2>Account types</h2><Users size={19}/></div>
        <p>Community profiles at a glance</p>
        <div className="oa-ring" style={{background:counts?.total?'conic-gradient('+stops.join(',')+')':'var(--border)'}}>
          <div><strong>{counts?.total??'—'}</strong>Total accounts</div>
        </div>
        <div className="oa-types">{groups.map(g=><button key={g.kind} onClick={()=>navigate('People',{kind:['resident','business','employer'].includes(g.kind)?g.kind+'_only':g.kind})}>
          <i style={{background:g.color}}/>{g.label}<b>{directory?g.value:'—'}</b>
        </button>)}</div>
        <button className="oa-more" onClick={()=>navigate('People')}>Manage people <ArrowRight size={16}/></button>
      </section>
    </div>
  </>;
}
