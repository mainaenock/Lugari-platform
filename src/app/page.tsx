import Link from '@/components/link';
import { ArrowRight, BriefcaseBusiness, CalendarDays, GraduationCap, School, Sprout, Store } from 'lucide-react';
import { SearchBar } from '@/components/layout';
import { LocalImage, Translate } from '@/components/preferences';
import { ProjectPhotos } from '@/components/project-photos';
import { catalog, resourceUrl } from '@/services/catalog';
import { formatDate } from '@/lib/format';
import { tenant, wardName } from '@/lib/tenant';

const shortcuts = [
  { label: 'Jobs', href: '/jobs/', icon: BriefcaseBusiness },
  { label: 'Bursaries', href: '/education/', icon: GraduationCap },
  { label: 'Schools', href: '/schools/', icon: School },
  { label: 'Businesses', href: '/businesses/', icon: Store },
  { label: 'Agriculture', href: '/agriculture/', icon: Sprout },
  { label: 'Events', href: '/events/', icon: CalendarDays },
];

const services = [
  ['Report an issue', '/report/'],
  ['Track a report', '/report/status/'],
  ['Community issues', '/community/issues/'],
  ['Ward alerts', '/account/subscriptions/'],
  ['USSD access', '/access/ussd/'],
];

export const metadata = { alternates: { canonical: '/' } };

export default function Home() {
  const projects = catalog.list('projects').filter(item => item.trust !== 'Demo data');
  const photos = [
    ['mbagara-bridge-road-maintenance', 'Road near Mbagara Bridge'],
    ['majengo-mugunga-road', 'Majengo–Mugunga road'],
    ['kwambu-primary-school', 'Kwambu Primary School'],
  ].flatMap(([slug, caption]) => {
    const project = projects.find(item => item.slug === slug);
    return project?.image ? [{ image: project.image, href: resourceUrl(project), caption }] : [];
  });

  return <>
    <section className="hero" aria-labelledby="home-title">
      <div className="wrap hero-copy">
        <p className="hero-location">{tenant.county} County, {tenant.country}</p>
        <h1 id="home-title">{tenant.shortName}</h1>
        <p className="hero-description"><Translate>Local projects, services and opportunities across six wards.</Translate></p>
        <SearchBar />
      </div>
      <ProjectPhotos photos={photos} />
    </section>

    <nav className="service-strip" aria-label="Local directory">
      <div className="wrap">
        {shortcuts.map(({ label, href, icon: Icon }) =>
          <Link href={href} key={href}><Icon size={22} strokeWidth={1.65} aria-hidden="true" /><Translate>{label}</Translate></Link>
        )}
      </div>
    </nav>

    <section className="wrap home-section">
      <div className="home-heading">
        <h2><Translate>Local projects</Translate></h2>
        <Link className="text-link" href="/projects/"><Translate>All projects</Translate> <ArrowRight size={18} /></Link>
      </div>
      <div className="project-lineup">
        {projects.slice(0, 3).map(project =>
          <Link key={project.slug} href={resourceUrl(project)}>
            {project.image && <LocalImage media={project.image} />}
            <p>{[wardName(project.ward), project.date && formatDate(project.date)].filter(Boolean).join(' · ')}</p>
            <h3>{project.title}</h3>
          </Link>
        )}
      </div>
    </section>

    <div className="wrap home-section local-index">
      <section>
        <h2><Translate>Community news</Translate></h2>
        {catalog.list('news').filter(item => item.trust !== 'Demo data').slice(0, 3).map(item =>
          <Link key={item.slug} href={resourceUrl(item)}>
            {item.date && <time dateTime={item.date}>{formatDate(item.date)}</time>}
            {item.title}
          </Link>
        )}
        <Link className="text-link" href="/news/"><Translate>All stories</Translate> <ArrowRight size={17} /></Link>
      </section>
      <section>
        <h2><Translate>Wards</Translate></h2>
        {tenant.wards.map(ward =>
          <Link key={ward.slug} href={'/wards/' + ward.slug + '/'}>{ward.name}<ArrowRight size={16} /></Link>
        )}
      </section>
      <section>
        <h2><Translate>Resident services</Translate></h2>
        {services.map(([name, href]) =>
          <Link key={href} href={href}><Translate>{name}</Translate><ArrowRight size={16} /></Link>
        )}
      </section>
    </div>
  </>;
}
