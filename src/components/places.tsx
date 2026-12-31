'use client';

import { usePublications } from '@/services/publications';
import Link from '@/components/link';
import { ArrowRight, ChevronDown, ChevronRight } from 'lucide-react';
import { MapPanel, PageHeading } from './content';
import { LocalDate, LocalImage, BackLink, Translate, WardChoice } from './preferences';
import { LatestAnnouncement } from './latest-announcement';
import { LocalAnnouncements } from './editors';
import { SectionTabs, type Topic } from './section-tabs';
import { resourceUrl, wardLinks } from '@/services/catalog';
import { constituencySource, tenant, wardStatisticsSource, type Ward } from '@/lib/tenant';
import type { Resource, ResourceKind } from '@/lib/types';

const wardSections: [ResourceKind, string, string?][] = [
  ['projects', 'Development projects', 'Projects'], ['opportunities', 'Jobs and training', 'Jobs'],
  ['schools', 'Schools'], ['businesses', 'Local businesses', 'Businesses'],
  ['events', 'Events'], ['public-participation', 'Have your say'],
];

export function Wards() {
  return <>
    <PageHeading title="Wards of Lugari" intro="Choose your ward. This device will remember it for your next visit." />
    <div className="narrow section">
      {wardLinks().map(ward => <WardChoice key={ward.slug} slug={ward.slug} name={ward.name} />)}
    </div>
  </>;
}

function WardListing({ label, href, items }: { label: string; href: string; items: Resource[] }) {
  return <div className="ward-listing">
    <div className="ward-heading">
      <h2><Translate>{label}</Translate></h2>
      <Link className="text-link" href={href}>
        <Translate>{href === '/news/' ? 'All news' : 'View all'}</Translate><ArrowRight size={19} />
      </Link>
    </div>
    {items.slice(0, 4).map(item => <Link key={item.slug} className="ward-entry" href={resourceUrl(item)} aria-labelledby={'ward-' + item.slug}>
      {item.image && <LocalImage media={item.image} />}
      <div>
        <div className="story-meta">
          <strong><Translate>{item.category}</Translate></strong>
          {item.date && <LocalDate value={item.date} />}
          {item.deadline && <span><Translate>Deadline</Translate> <LocalDate value={item.deadline} /></span>}
          {item.trust === 'Demo data' && <span className="status"><Translate>Demo data</Translate></span>}
        </div>
        <h3 id={'ward-' + item.slug}><Translate>{item.title}</Translate></h3>
        <p><Translate>{item.summary}</Translate></p>
      </div>
      <ChevronRight size={22} aria-hidden="true" />
    </Link>)}
  </div>;
}

function WardServices({ slug }: { slug: string }) {
  return <details className="task-column ward-services">
    <summary><Translate>Ward services</Translate><ChevronDown size={20} aria-hidden="true" /></summary>
    {[
      ['Ward group', '/community/?ward=' + slug], ['Announcements', '/announcements/?ward=' + slug],
      ['Important notices', '/alerts/'], ['Public offices and groups', '/organizations/'],
      ['Report a problem', '/report/'], ['Track a report', '/report/status/'],
      ['Reported problems', '/community/issues/'], ['All services', '/services/'],
    ].map(([title, href]) => <Link className="task-row" href={href} key={href}>
      <Translate>{title}</Translate><ChevronRight size={20} aria-hidden="true" />
    </Link>)}
  </details>;
}

export function WardPage({ ward }: { ward: Ward }) {
  const {catalog} = usePublications();
  const items = catalog.list(undefined, ward.slug);
  const news = catalog.list('news').filter(item => item.ward === ward.slug || !item.ward)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const topics: Topic[] = [{
    id: 'news', label: 'Community news', short: 'News',
    content: <>
      <Link className="text-link" href={'/community/?ward=' + ward.slug}>
        <Translate>Open ward group</Translate> <ArrowRight size={18} />
      </Link>
      <LatestAnnouncement ward={ward.slug} />
      <LocalAnnouncements ward={ward.slug} />
      <WardListing label="Community news" href="/news/" items={news} />
    </>,
  }];
  for (const [kind, label, short] of wardSections) {
    const collection = items.filter(item => item.kind === kind);
    if (collection.length) topics.push({
      id: kind, label, short,
      content: <WardListing label={label} href={'/' + kind + '/?ward=' + ward.slug} items={collection} />,
    });
  }
  topics.push({
    id: 'about', label: 'About this ward', short: 'About',
    content: <>
      <h2><Translate>About this ward</Translate></h2>
      <p><Translate>{ward.summary}</Translate></p>
      {ward.approximatePopulation !== undefined && <>
        <p>{new Intl.NumberFormat('en-KE').format(ward.approximatePopulation)} <Translate>residents</Translate> · {ward.areaKm2} km² (2015)</p>
        <a className="text-link" href={wardStatisticsSource}><Translate>County ward statistics</Translate></a>
      </>}
      <p><a className="text-link" href={constituencySource}><Translate>Constituency directory</Translate></a></p>
      <MapPanel query={ward.name + ' Ward, ' + tenant.county} />
    </>,
  });

  return <>
    <div className="ward-title"><div className="wrap">
      <BackLink parent={{ label: 'Wards', href: '/wards/' }} />
      <h1><Translate>{ward.name + ' Ward'}</Translate></h1>
    </div></div>
    <SectionTabs name="Ward sections" topics={topics} aside={<WardServices slug={ward.slug} />} />
  </>;
}
