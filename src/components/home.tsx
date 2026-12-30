'use client';

import Link from '@/components/link';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Pause, Play, Search } from 'lucide-react';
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
  { label: 'Chat', href: '/community/', icon: Users },
  { label: 'Find a job', href: '/jobs/', icon: BriefcaseBusiness },
  { label: 'Bursary forms', href: '/education/', icon: GraduationCap },
  { label: 'Find a school', href: '/schools/', icon: School },
  { label: 'Farming and markets', href: '/agriculture/', icon: Sprout },
  { label: 'Find a business', href: '/businesses/', icon: Store },
  { label: 'Report a problem', href: '/report/', icon: MessageSquareWarning },
];

function Story({ story, lead = false }: { story: Resource; lead?: boolean }) {
  const comparison = lead && story.gallery?.[0] &&
    (story.slug === 'lugari-road-photos' || story.slug === 'muyugi-primary-school');
  return <Link className={lead ? 'lead-story' : 'story-row'} href={resourceUrl(story)}>
    {comparison && story.image && story.gallery ? <div className="story-pair">
      {[story.gallery[0], story.image].map((media, i) => <div key={media.src}>
        <LocalImage media={media} mode="lead" /><span><Translate>{i === 0 ? 'Before' : 'After'}</Translate></span>
      </div>)}
    </div> : story.image && <LocalImage media={story.image} mode={lead ? 'lead' : 'card'} />}
    <div>
      <p className="story-meta"><strong><Translate>{story.category}</Translate></strong>
        {story.date && <LocalDate value={story.date} />}
      </p>
      <h3><Translate>{story.title}</Translate></h3>
      {lead && <p className="story-summary"><Translate>{story.summary}</Translate></p>}
    </div>
  </Link>;
}

function Headlines({ slides }: { slides: Resource[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState<boolean | null>(null);
  const [reduced, setReduced] = useState(true);
  const [hover, setHover] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { saver } = useSimulation().preferences;
  const stopped = paused ?? (reduced || saver);
  const count = slides.length;
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (stopped || hover || count < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(i => (i + 1) % count);
    }, 7500);
    return () => clearInterval(timer);
  }, [count, stopped, hover]);
  function select(i: number) {
    setPaused(true);
    setIndex((i + count) % count);
  }
  return <section className="headlines" aria-label="Featured news and projects" aria-roledescription="carousel"
    onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
    onFocus={event => { if (event.target.matches(':focus-visible')) setPaused(true); }}
    onKeyDown={event => {
      if (event.key === 'ArrowLeft') select(index - 1);
      if (event.key === 'ArrowRight') select(index + 1);
    }}>
    <div className="headline-track" aria-live={stopped ? 'polite' : 'off'}
      onTouchStart={event => {
        const t = event.touches[0];
        touch.current = event.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchEnd={event => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - start.x;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(end.clientY - start.y)) select(index + (dx < 0 ? 1 : -1));
      }}>
      {slides.map((story, i) => <div key={story.slug} className="headline-slide" inert={i !== index}
        aria-hidden={i !== index} style={{ transform: 'translateX(' + (i - index) * 100 + '%)' }}>
        <Story story={story} lead />
      </div>)}
    </div>
    {count > 1 && <div className="headline-controls">
      <button type="button" aria-label={stopped ? 'Play slideshow' : 'Pause slideshow'} onClick={() => setPaused(!stopped)}>
        {stopped ? <Play size={17}/> : <Pause size={17}/>}
      </button>
      <button type="button" aria-label="Previous story" onClick={() => select(index - 1)}><ChevronLeft size={20}/></button>
      <div className="headline-dots">{slides.map((s, i) => <button key={s.slug} type="button" aria-label={'Show ' + s.title}
        aria-current={i === index ? 'true' : undefined} onClick={() => select(i)} />)}</div>
      <button type="button" aria-label="Next story" onClick={() => select(index + 1)}><ChevronRight size={20}/></button>
    </div>}
  </section>;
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
  const featured = ['lugari-road-photos', 'lugari-classrooms-december', 'chevaywa-tvc', 'muyugi-primary-school'];
  const slides = featured.flatMap(slug => [...stories, ...projects].filter(item => item.slug === slug)).sort(localFirst);
  const more = stories.filter(item => !slides.includes(item)).sort(localFirst);

  return <>
    <h1 className="sr-only">{tenant.name}</h1>
    <div className="finder"><div className="wrap">
      <SearchBar />
      <button type="button" className="finder-search btn" aria-haspopup="dialog" aria-controls="global-search"
        onClick={() => {
          const dialog = document.querySelector<HTMLDialogElement>('#global-search');
          dialog?.showModal();
          dialog?.querySelector('input')?.focus();
        }}>
        <Search size={21} aria-hidden="true" />
        <span className="sr-only"><Translate>Search</Translate></span>
      </button>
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
          {slides.length > 0 && <Headlines key={ward} slides={slides} />}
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
