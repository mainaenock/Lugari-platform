'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { articleBlocks, usePublications } from '@/services/publications';
import { Progress } from './accounts';
import Link from '@/components/link';
import { CalendarDays, MapPin } from 'lucide-react';
import { formatDate, money } from '@/lib/format';
import { directories } from '@/lib/routes';
import { baseUrl, tenant, wardName } from '@/lib/tenant';
import type { Project, Resource } from '@/lib/types';
import { resourceUrl, type Catalog } from '@/services/catalog';
import { ArticleActions, DetailActions, IntakeForm } from './engagement';
import { MapPanel, PageHeading, ResourceGrid, SectionHeading, SourceLabel, TrustBadge } from './content';
import { ReadAloud } from './read-aloud';
import { BackLink, DeadlineTag, LocalDate, LocalImage, Translate } from './preferences';

function ArticleBody({item}: {item:Resource}) {
  function photo(media: NonNullable<Resource['image']>) {
    return <figure key={media.src}>
      <LocalImage media={media} mode="gallery" />
      <figcaption className="small muted">{media.alt}{media.caption && ' · ' + media.caption}</figcaption>
    </figure>;
  }
  return <>{articleBlocks(item).map((block,index) => 'photo' in block ? photo(block.photo) :
    <p className="publication-text" key={index}>{block.heading && <strong><Translate>{block.heading}</Translate></strong>}<Translate>{block.text}</Translate></p>)}</>;
}

function NewsArticle({ item }: { item: Resource }) {
  const path = resourceUrl(item);
  const details = item.details ?? [];
  return <article className="news-article">
    <BackLink parent={{ label: directories.news.title, href: '/news/' }} />
    <h1><Translate>{item.title}</Translate></h1>
    <div className="rsrc-meta">
      <SourceLabel source={item.source} date={item.date} />
      <Translate>{item.trust}</Translate>
      <ReadAloud paragraphs={[item.title, item.summary, ...details.flatMap(detail => [detail.heading, detail.text].filter(Boolean))]} />
    </div>
    <p className="lead"><Translate>{item.summary}</Translate></p>
    <ArticleBody item={item} />
    {item.slug === 'get-to-know-your-lugari-ward' && <Link className="text-link" href="/wards/"><Translate>Select your ward</Translate></Link>}
    {item.slug === 'finding-lugari-bursary-information' && <Link className="text-link" href="/education/"><Translate>Bursary forms</Translate></Link>}
    <ArticleActions href={path} shareUrl={new URL(path, baseUrl).href} title={item.title} />
  </article>;
}

export function PublishedPage() {
  const params = useSearchParams();
  const {catalog,status} = usePublications(true,params.get('id') ?? '');
  const item = catalog.find(params.get('kind') ?? '',params.get('id') ?? '');
  if (!item?.blocks) return <p className="wrap section" role="status">{status === 'loading' ? 'Loading…' :
    status === 'error' ? 'Unable to load this post. Check your connection and reload.' : 'Post not found.'}</p>;
  return <Detail item={item} catalog={catalog} />;
}

export function ResourceDetail({ item }: { item: Resource }) {
  const {catalog} = usePublications(item.kind === 'projects' || item.kind === 'news',item.slug);
  return <Detail item={catalog.find(item.kind,item.slug) ?? item} catalog={catalog} />;
}

function Detail({item,catalog}: {item:Resource;catalog:Catalog}) {
  useEffect(() => {
    if (item.revision) document.title = item.title + ' | The Lugarian';
  }, [item]);
  const path = resourceUrl(item);
  const ward = wardName(item.ward);
  const place = item.location || ward;
  const project = item.kind === 'projects' ? item as Project : undefined;
  const cover = project && !item.blocks ? item.image : undefined;
  const photos = [cover ? undefined : item.image, ...(item.gallery || [])].filter(media => media !== undefined);
  const compact = item.kind === 'news' || item.kind === 'projects';
  const candidates = catalog.list(item.kind, compact ? undefined : item.ward).filter(record => record.slug !== item.slug);
  if (compact) {
    const priority = (record: Resource) => (item.ward && record.ward === item.ward ? 2 : 0) + Number(!!record.image);
    candidates.sort((a, b) => priority(b) - priority(a));
  }
  const related = candidates.slice(0, compact ? 6 : 3);
  const news = item.kind === 'news';
  return <>
    {!news &&
    <PageHeading title={item.title} intro={item.summary} parent={{ label: directories[item.kind].title, href: '/' + item.kind + '/' }}>
      {item.kind === 'alerts' && <>
        {item.date && <LocalDate value={item.date} />}
        <ReadAloud paragraphs={[item.title, item.summary, ...(item.details ?? []).flatMap(detail => [detail.heading, detail.text])]} />
      </>}
      <TrustBadge trust={item.trust} />
      {item.status && <span className="status" data-tone="warm">{project && 'Source status · '}<Translate>{item.status}</Translate></span>}
      {place && <span className="rsrc-meta"><MapPin size={15} />{place}</span>}
    </PageHeading>}
    <div className="wrap section flow">
      {news ? <NewsArticle item={item} /> : <div className="content-grid">
        <div className="flow">
          {project && item.blocks && <div className="news-article"><ArticleBody item={item} /></div>}
          {cover && <figure className="detail-cover flow-tight">
            <LocalImage media={cover} mode="gallery" />
            <figcaption className="small muted">{cover.alt}. {cover.caption}</figcaption>
          </figure>}
          {project && <section className="panel flow"><h2><Translate>Project progress</Translate></h2>
            <Progress key={project.slug} slug={project.slug} original={project.progress} updated={project.progressUpdated}/>
            <dl className="grid two small">
              <div><dt className="muted">Reference</dt><dd>{project.slug}</dd></div>
              <div><dt className="muted">Implementing institution</dt><dd>{project.organization || 'Unavailable'}</dd></div>
              <div><dt className="muted">Funding source</dt><dd>{project.funding || 'Unavailable'}</dd></div>
              <div><dt className="muted">{project.estimatedCost !== undefined ? 'Published allocation' : 'Approved budget'}</dt><dd>{project.price === undefined ? 'Unavailable' : money(project.price)}</dd></div>
              {project.estimatedCost !== undefined && <div><dt className="muted">Published estimated cost</dt><dd>{money(project.estimatedCost)}</dd></div>}
              <div><dt className="muted">Recorded spending</dt><dd>{project.spent === undefined ? 'Unavailable' : money(project.spent)}</dd></div>
              <div><dt className="muted">Financial year</dt><dd>{project.financialYear ?? 'Unavailable'}</dd></div>
            </dl>
          </section>}
          {!item.blocks && (project || item.details?.length) && <section className="panel flow"><h2><Translate>{project ? 'Timeline and updates' : 'Details'}</Translate></h2>
            <ol className="timeline">
              {(item.details || [{ heading: formatDate(item.date), text: item.summary }]).map(detail => <li key={detail.heading}><h3><Translate>{detail.heading}</Translate></h3><p><Translate>{detail.text}</Translate></p></li>)}
            </ol>
          </section>}
          {!item.blocks && photos.length > 0 && <section className="panel flow"><h2><Translate>{project ? 'Project photos' : 'Photos'}</Translate></h2>
            <div className={'grid ' + (photos.length === 1 ? 'single' : 'two')}>{photos.map(media => <figure className="flow-tight" key={media.src}>
              <LocalImage mode="gallery" media={media} /><figcaption className="small muted">{media.alt}. {media.caption}</figcaption></figure>)}</div>
          </section>}
          {item.kind === 'opportunities' && <>
            {item.deadline && <div className="panel flow-tight"><h2><Translate>Deadline</Translate></h2><p><CalendarDays size={18} /> <LocalDate value={item.deadline} /></p><DeadlineTag date={item.deadline} /></div>}
            <div className="panel flow-tight"><h2><Translate>How to apply</Translate></h2>
              {item.href ? <a className="btn" href={item.href}>Open the official resource</a> : <p>Contact the organizer for application instructions.</p>}
              <Link className="text-link" href="/account/subscriptions/">Set alerts for similar opportunities</Link>
            </div>
          </>}
          {item.kind === 'marketplace' && <div className="notice">Check the item, the seller’s identity and any documents in person before paying.</div>}
          {item.kind === 'businesses' && <section className="panel flow-tight"><h2><Translate>Contact and services</Translate></h2><p>{item.summary}</p><p className="muted">Phone and WhatsApp details are unavailable for this listing.</p>{place && <a className="text-link" href={'https://www.openstreetmap.org/search?query=' + encodeURIComponent(place + ', Kenya')}>Find the area on a map</a>}</section>}
          {item.kind === 'events' && <section className="panel flow-tight"><h2><Translate>Event information</Translate></h2><p><LocalDate value={item.date} />{place && ' · ' + place}</p><p>{item.organization || 'Organizer unavailable'}</p><p>Use the reminder or RSVP controls to try the event workflow.</p></section>}
          {item.kind === 'schools' && <section className="panel flow-tight"><h2>School information</h2><p>{item.category}{place ? ' · ' + place : ''}</p><p className="muted">Published contact and enrolment data are unavailable in this profile.</p>{catalog.find('projects', item.slug) && <Link className="text-link" href={'/projects/' + item.slug + '/'}>View the school’s development record</Link>}</section>}
          {item.kind === 'public-participation' && <><p className="notice">Responses to this consultation are saved on this device. They do not count as a vote.</p><IntakeForm bucket="consultation response" subject={item.title} label="Share a response" /></>}
        </div>
        <aside className="flow" aria-label="Sources and actions">
          <section className="panel flow"><h2><Translate>Source and attribution</Translate></h2><TrustBadge trust={item.trust} /><SourceLabel source={item.source} date={item.date} />
            {item.organization && <p>{item.organization}</p>}
            <DetailActions href={path} shareUrl={new URL(path, baseUrl).href} title={item.title} kind={item.kind} />
          </section>
          {place && <MapPanel query={place + ', ' + tenant.county} />}
          {project && <div className="panel flow-tight"><h3>Documents and corrections</h3>
            {item.source.url && <p><a className="text-link" href={item.source.url}>Read the source update</a></p>}
            <p className="small muted">No correction is listed for this record.</p>
            <Link className="text-link" href={'/corrections/?subject=' + encodeURIComponent(item.title)}>Report incorrect information</Link></div>}
          {item.kind === 'businesses' && <IntakeForm bucket="business claim" subject={item.title} label="Claim this business" includeWard={false} />}
          {item.kind === 'marketplace' && <IntakeForm bucket="listing report" subject={item.title} label="Report listing" includeWard={false} />}
        </aside>
      </div>}
      {project && <IntakeForm bucket="project observation" subject={item.title} label="Submit a project observation" includeWard={false} />}
      {related.length > 0 && (compact ?
        <section className="recommendations" aria-labelledby="related-heading">
          <h2 id="related-heading"><Translate>{project ? 'More projects' : 'More news'}</Translate></h2>
          <div className="recommendation-row">
            {related.map(record => <Link key={record.slug} className="recommendation" href={resourceUrl(record)}>
              {record.image && <LocalImage media={record.image} />}
              <h3><Translate>{record.title}</Translate></h3>
              <small>{project && record.status ? <Translate>{record.status}</Translate> :
                record.date ? <LocalDate value={record.date} /> : <Translate>{record.category}</Translate>}</small>
            </Link>)}
          </div>
        </section> :
        <section><SectionHeading title={'Related ' + item.kind.replaceAll('-', ' ')} /><ResourceGrid items={related} /></section>)}
    </div>
  </>;
}
