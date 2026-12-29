'use client';

import Link from '@/components/link';
import { ArrowRight, BriefcaseBusiness, ChevronRight, GraduationCap, MessageSquareWarning, School, Sprout, Store, Users } from 'lucide-react';
import { SearchBar } from '@/components/layout';
import { LocalDate, LocalImage, Translate, WardPicker } from '@/components/preferences';
import { LatestAnnouncement } from './latest-announcement';
import { LocalAnnouncements } from '@/components/editors';
import { catalog, resourceUrl } from '@/services/catalog';
import { useSimulation } from '@/services/local';
import { tenant, wardName } from '@/lib/tenant';
import type { Resource } from '@/lib/types';

const shortcuts = [
  { label: 'Community feed', href: '/community/', icon: Users },
  { label: 'Find a job', href: '/jobs/', icon: BriefcaseBusiness },
  { label: 'Bursary forms', href: '/education/', icon: GraduationCap },
  { label: 'Find a school', href: '/schools/', icon: School },
  { label: 'Farming and markets', href: '/agriculture/', icon: Sprout },
  { label: 'Find a business', href: '/businesses/', icon: Store },
  { label: 'Report a problem', href: '/report/', icon: MessageSquareWarning },
];

function Story({ story, lead = false }: { story: Resource; lead?: boolean }) {
  return <Link className={lead ? 'lead-story' : 'story-row'} href={resourceUrl(story)}>
    {story.image && <LocalImage media={story.image} mode={lead ? 'lead' : 'card'} />}
    <div>
      <p className="story-meta"><strong><Translate>{story.category}</Translate></strong>
        {story.date && <LocalDate value={story.date} />}
      </p>
      <h3><Translate>{story.title}</Translate></h3>
      {lead && <p className="story-summary"><Translate>{story.summary}</Translate></p>}
    </div>
  </Link>;
}

export default function Home() {
  const { ward } = useSimulation().preferences;
  const selected = wardName(ward);
  const stories = catalog.list('news').filter(item => item.trust !== 'Demo data')
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const notices = catalog.list('alerts').filter(item => item.trust !== 'Demo data' && item.status !== 'Archived' && (!ward || !item.ward || item.ward === ward));
  const projects = catalog.list('projects').filter(item => item.trust !== 'Demo data');
  const nearby = (item: Resource) => Boolean(ward && item.ward === ward);
  const localFirst = (a: Resource, b: Resource) => Number(nearby(b)) - Number(nearby(a));
  const [lead, ...more] = stories.sort(localFirst);

  return <>
    <h1 className="sr-only">{tenant.name}</h1>
    <div className="finder"><div className="wrap">
      <SearchBar />
      <WardPicker />
    </div></div>
    <div className="wrap front-page">
      {notices.length > 0 && <section className="notice flow-tight">
        <h2><Translate>Important notices</Translate></h2>
        {notices.map(item => <Link className="text-link" key={item.slug} href={resourceUrl(item)}><Translate>{item.title}</Translate> <ArrowRight size={20} /></Link>)}
      </section>}
      <LatestAnnouncement ward={ward} />
      <LocalAnnouncements ward={ward} />
      {selected && <Link className="ward-focus" href={'/wards/' + ward + '/'}>
        <strong><Translate>{selected + ' Ward'}</Translate></strong>
        <span><Translate>News, projects and services</Translate><ArrowRight size={20} /></span>
      </Link>}
      <div className="front-columns">
        <section className="news-column">
          <div className="home-heading">
            <h2><Translate>Latest news</Translate></h2>
            <Link className="text-link" href="/news/"><Translate>All news</Translate> <ArrowRight size={19} /></Link>
          </div>
          {lead && <Story story={lead} lead />}
          <div className="other-stories">{more.slice(0, 2).map(item => <Story key={item.slug} story={item} />)}</div>
        </section>
        <section className="task-column">
          <h2><Translate>What do you need?</Translate></h2>
          {shortcuts.map(({ href, label, icon: Icon }) => <Link className="task-row" key={href} href={href}>
            <Icon size={25} strokeWidth={1.7} aria-hidden="true" />
            <Translate>{label}</Translate>
            <ChevronRight size={21} aria-hidden="true" />
          </Link>)}
          <Link className="text-link" href="/services/"><Translate>All services</Translate><ArrowRight size={20} /></Link>
        </section>
      </div>
      <section className="front-projects">
        <div className="home-heading">
          <h2><Translate>Local projects</Translate></h2>
          <Link className="text-link" href="/projects/"><Translate>All projects</Translate><ArrowRight size={19} /></Link>
        </div>
        <div className="project-lineup">
          {projects.sort(localFirst).slice(0, 3).map(project =>
            <Link key={project.slug} href={resourceUrl(project)}>
              {project.image && <LocalImage media={project.image} />}
              <div>
                <p className="story-meta">{wardName(project.ward)}{project.date && <LocalDate value={project.date} />}</p>
                <h3>{project.title}</h3>
              </div>
            </Link>
          )}
        </div>
      </section>
    </div>
  </>;
}
