'use client';

import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { privateGroups } from '@/lib/navigation';
import { tenant } from '@/lib/tenant';

import { catalog } from '@/services/catalog';
import { useSimulation, updateLocal } from '@/services/local';
import { AdminView } from './admin';
import { BarChart, Metric, ResourceGrid } from './content';
import { CampaignDesk } from './campaigns';
import { CaseDesk } from './case-desk';
import { configs, RecordDesk } from './editors';
import { ResidentView } from './resident';

import { AccountTools, Profile, SignIn, SignOut, useAccount } from './accounts';
export type Area = keyof typeof privateGroups;
const titles = { portal: 'Institution workspace', admin: 'Platform administration' };

export function Workspace({ area, section }: { area: Area; section: string }) {
  const {account,failed} = useAccount();
  const [show, setShow] = useState(false);
  // Only the older device-local case and campaign tools use this display role.
  useEffect(()=>{
    if (!account) return;
    const role = area==='portal' && account.staff ? 'institution' : area==='admin' && account.admin ? 'admin' : 'resident';
    updateLocal(state=>({...state,role}));
  },[account,area]);
  if (account===undefined) return <p role="status">Checking account…</p>;
  if (!account) return failed ? <p>Connect to the internet to access your account.</p> : <SignIn/>;
  if (!account.kind) return <div className="account-form flow"><Profile account={account}/><SignOut/></div>;
  if ((area==='admin' && !account.admin) || (area==='portal' && !account.staff))
    return <p className="notice">This workspace requires special access. <Link href="/account/">My account</Link></p>;
  if (area==='account') {
    if (!section) return <div className="profile-overview"><AccountTools account={account} overview/></div>;
    if (section==='settings') return account.admin ? <Link href="/admin/dashboard/">Administration</Link> : <Profile account={account}/>;
    return <div className="flow">
      {!account.admin && section==='subscriptions' && <Profile account={account} smsOnly/>}
      <ResidentView section={section}/>
    </div>;
  }
  const label = titles[area];
  return <div className="workspace">
    <aside>
      <div className="panel flow-tight">
        <p className="eyebrow"><ShieldCheck size={15} />Account #{account.id}</p>
        <button type="button" className="plain text-link workspace-menu-toggle" aria-expanded={show} onClick={() => setShow(!show)}>{label}<ChevronDown size={15} /></button>
        <nav className={show ? 'workspace-menu is-open' : 'workspace-menu'} aria-label={label}>
          {privateGroups[area].map(([title, slug]) => <Link href={'/' + area + '/' + (slug ? slug + '/' : '')} key={title} aria-current={section === slug ? 'page' : undefined}>{title}</Link>)}
        </nav>
        <Link href="/account/">My account</Link>
        <SignOut/>
      </div>
    </aside>
    <div className="flow">{area==='admin' && ['dashboard','ads'].includes(section) && <AccountTools account={account}/>}
      {area==='portal' && ['projects','team'].includes(section) ? <AccountTools account={account}/> :
      area === 'portal' ? <InstitutionView section={section} /> :
      section === 'media' ? <RecordDesk section="media" /> : <AdminView section={section} />}</div>
  </div>;
}
function InstitutionView({ section }: { section: string }) {
  const state = useSimulation();
  const events = catalog.list('events');
  const unresolved = state.cases.filter(report => !['Closed', 'Resolved'].includes(report.status));
  const total = state.cases.length;
  const topics = [...new Set(state.cases.map(item => item.category))].map(category => [category, state.cases.filter(item => item.category === category).length] as [string, number]).sort((a, b) => b[1] - a[1]);
  if (section === 'cases') return <CaseDesk />;
  if (section === 'campaigns') return <CampaignDesk />;
  if (Object.hasOwn(configs, section)) return <RecordDesk section={section} key={section} />;
  if (section === 'calendar') return <div className="flow"><h2>Public calendar</h2><ResourceGrid items={events} /><Link className="text-link" href="/portal/appointments/">Open appointments</Link><Link className="text-link" href="/events/">Open the public calendar view</Link></div>;
  if (section === 'analytics') return <div className="flow"><p className="notice">Demo analytics. Case counts reflect this browser. Traffic and engagement require a connected analytics service.</p>
    <div className="metric-grid"><Metric value={total} label="Recorded cases" /><Metric value={unresolved.length} label="Unresolved" /><Metric value={state.campaigns.length} label="Campaigns" /><Metric value={(state.items.announcement || []).length} label="Content records" /></div>
    <div className="grid two"><BarChart name="Issue categories" rows={topics} /><BarChart name="Reports by ward" rows={tenant.wards.map(ward => [ward.name, state.cases.filter(item => item.ward === ward.slug).length])} /></div>
  </div>;
  if (section === 'ai-brief') return <div className="flow">
    <section className="panel flow"><h2>Weekly {tenant.shortName} brief</h2><p className="notice">This summary uses reports stored on this device.</p>
      <p>{total ? total + ' reports are recorded in this browser. ' + unresolved.length + ' are still open.' : 'There are no reports in this browser yet.'} {topics[0] && topics[0][0] + ' is the most common reported category.'}</p>
    </section>
    <div className="grid two"><BarChart name="Community concerns" rows={topics} /><BarChart name="Ward distribution" rows={tenant.wards.map(ward => [ward.name, unresolved.filter(item => item.ward === ward.slug).length])} /></div>
    <section className="panel flow"><h3>Review items</h3><ul className="list-disc pl-6">
      <li>Check open cases and review suggested classification before assignment.</li>
      <li>Review project records with historical source dates before publishing progress updates.</li>
      <li>Confirm public event details and deadline dates from their original sources.</li>
    </ul><Link className="text-link" href="/portal/cases/">Review case inbox</Link></section>
  </div>;
  return <div className="flow"><p className="notice">Demo analytics. Counts reflect the local demonstration.</p>
    <div className="metric-grid"><Metric value={total} label="Community reports" /><Metric value={unresolved.length} label="Unresolved cases" /><Metric value={(state.items['project draft'] || []).filter(item => item.status !== 'Published').length} label="Project drafts" /><Metric value={state.campaigns.length} label="Communication campaigns" /></div>
    <div className="grid two">
      <section className="panel flow-tight"><h2>Case work</h2><p>{unresolved.length} reports to review, verify or refer.</p><Link className="text-link" href="/portal/cases/">Open case inbox</Link></section>
      <section className="panel flow-tight"><h2>Executive brief</h2><p>Review common concerns and open cases in the weekly briefing.</p><Link className="text-link" href="/portal/ai-brief/">Open weekly brief</Link></section>
      <section className="panel flow-tight"><h2>Publishing</h2><p>{(state.items.announcement || []).filter(item => item.status === 'Published').length} published announcements in this browser.</p><Link className="text-link" href="/portal/content/">Manage announcements</Link></section>
      <section className="panel flow-tight"><h2>Calendar</h2><p>{events.length} community events in the directory.</p><Link className="text-link" href="/portal/calendar/">See events and appointments</Link></section>
    </div><BarChart name="Issue categories" rows={topics} />
  </div>;
}
