'use client';

import { Suspense, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import Link from '@/components/link';
import { catalog, resourceSearchText } from '@/services/catalog';
import { usePublications } from '@/services/publications';
import { directories } from '@/lib/routes';
import { tenant, wardName } from '@/lib/tenant';
import { groups, newsLinks, projectLinks } from '@/lib/navigation';
import { translate } from '@/lib/strings';
import { Translate } from './preferences';
import { matches } from '@/lib/format';
import type { Project, Resource, ResourceKind } from '@/lib/types';
import { useSimulation } from '@/services/local';
import { Empty, MapPanel, ResourceGrid, StoryLineup } from './content';
import { SearchBar } from './layout';

const pageSize = 9;
function DirectoryResults({ kind, items }: { kind: ResourceKind; items: Resource[] }) {
  return kind === 'news' || kind === 'projects' ? <StoryLineup items={items} /> : <ResourceGrid items={items} />;
}

export function Browse({ kind, fixedCategory }: { kind: ResourceKind; fixedCategory?: string }) {
  return <Suspense fallback={<DirectoryResults kind={kind} items={catalog.list(kind).filter(record => !fixedCategory || record.category === fixedCategory).slice(0, pageSize)} />}><Directory kind={kind} fixedCategory={fixedCategory} /></Suspense>;
}

function Directory({ kind, fixedCategory }: { kind: ResourceKind; fixedCategory?: string }) {
  const params = useSearchParams();
  return <DirectoryFilters key={kind + ':' + params.toString()} kind={kind} fixedCategory={fixedCategory} startingCategory={params.get('category') ?? ''} startingWard={wardName(params.get('ward') ?? '') ?? ''} />;
}
function DirectoryFilters({ kind, fixedCategory, startingCategory, startingWard }: { kind: ResourceKind; fixedCategory?: string; startingCategory: string; startingWard: string }) {
  const {catalog} = usePublications(kind === 'news' || kind === 'projects');
  const all = catalog.list(kind).filter(record => !fixedCategory || record.category === fixedCategory);
  const [filters, setFilters] = useState<Record<string, string>>({ Category: startingCategory, Ward: startingWard });
  const [limit, setLimit] = useState(pageSize);
  const [view, setView] = useState<'list' | 'map' | 'calendar'>('list');
  const { preferences } = useSimulation();
  const t = (text: string) => translate(preferences.language, text);
  const cats = Array.from(new Set(all.map(record => record.category))).sort();
  const options: { label: string; values: string[]; match: (record: Resource, value: string) => boolean }[] = [
    { label: 'Ward', values: tenant.wards.map(ward => ward.name), match: (record, value) => wardName(record.ward) === value },
    ...(!fixedCategory ? [{ label: 'Category', values: cats, match: (record: Resource, value: string) => record.category === value }] : []),
  ];
  const select = (label: string, get: (record: Resource) => string | undefined) => ({
    label, values: [...new Set(all.flatMap(record => get(record) || []))].sort(), match: (record: Resource, value: string) => get(record) === value,
  });
  if (kind === 'projects') options.push(select('Status', item => item.status), select('Year', item => item.date?.slice(0, 4)), select('Implementing institution', item => item.organization), select('Funding source', item => (item as Project).funding), {
    label: 'Budget', values: ['Published value', 'Unavailable'], match: (item, value) => (item.price !== undefined) === (value === 'Published value'),
  });
  if (kind === 'opportunities') options.push(select('Organization', item => item.organization), {
    label: 'Deadline', values: ['Date listed', 'Confirm with provider'], match: (item, value) => Boolean(item.deadline) === (value === 'Date listed'),
  });
  if (kind === 'businesses' || kind === 'schools') options.push(select('Source status', item => item.trust));
  const filtered = all.filter(record => matches(resourceSearchText(record), filters.Search ?? '') &&
    options.every(option => !filters[option.label] || option.match(record, filters[option.label])));
  const sort = filters.Sort ?? '';
  if (sort === 'Title') filtered.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'Newest' || (!sort && (kind === 'news' || kind === 'alerts'))) filtered.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (sort === 'Closing date') filtered.sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  if (!sort && preferences.ward && !filters.Ward) {
    filtered.sort((a, b) => Number(b.ward === preferences.ward) - Number(a.ward === preferences.ward));
  }
  function set(label: string, value: string) {
    setFilters(previous => ({ ...previous, [label]: value }));
    setLimit(pageSize);
  }
  function clear() { setFilters({}); setLimit(pageSize); }
  const primary = fixedCategory ? 1 : 2;
  const advanced = options.slice(primary).filter(option => option.values.length);
  const active = advanced.filter(option => filters[option.label]).length;

  function field(option: typeof options[number]) {
    return <label className="field" key={option.label}>{t(option.label)}
      <select value={filters[option.label] || ''} onChange={event => set(option.label, event.target.value)}>
        <option value="">{t('All')}</option>{option.values.map(value => <option value={value} key={value}>{t(value)}</option>)}
      </select>
    </label>;
  }

  // A short news archive is quicker to scan than a screen of filters.
  if (!all.length) {
    if (kind === 'alerts') return null;
    return <Empty title={t('No listings published yet')}>
      <Link className="text-link" href="/account/subscriptions/"><Translate>Set alert preferences</Translate></Link>
    </Empty>;
  }
  if ((kind === 'news' || kind === 'alerts') && all.length <= pageSize && !startingWard && !startingCategory) {
    return <DirectoryResults kind={kind} items={filtered} />;
  }

  return <div className="flow">
    {kind === 'projects' ? <ProjectFilters options={options} filters={filters} search={value => set('Search', value)}
      locations={view === 'map'} apply={(next, locations) => {
        setFilters(next);
        setLimit(pageSize);
        setView(locations ? 'map' : 'list');
      }} /> : <div className="directory-search">
      <div className="filters">
        <label className="field">{t('Search')}<input type="search" placeholder={t(directories[kind].title)} value={filters.Search || ''} onChange={event => set('Search', event.target.value)} /></label>
        {options.slice(0, primary).filter(option => option.label !== 'Ward' || startingWard || all.some(item => item.ward)).map(field)}
        <label className="field">{t('Sort')}<select value={sort} onChange={event => set('Sort', event.target.value)}><option value="">{t('Featured')}</option><option value="Title">{t('Title')}</option><option value="Newest">{t('Newest')}</option>{kind === 'opportunities' && <option value="Closing date">{t('Closing date')}</option>}</select></label>
      </div>
      {advanced.length > 0 && <details className="filter-panel">
        <summary>{t('More filters')}{active > 0 && ' (' + active + ')'}</summary>
        <div className="filters">{advanced.map(field)}</div>
      </details>}
    </div>}
    <div className="split result-toolbar"><p role="status"><strong>{filtered.length}</strong> {t(filtered.length === 1 ? 'result' : 'results')}</p><div className="button-row">
      {kind === 'events' && <><button type="button" className="chip" aria-pressed={view === 'list'} onClick={() => setView('list')}><Translate>List</Translate></button>
        <button type="button" className="chip" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}><Translate>Calendar</Translate></button>
      </>}
      {kind !== 'projects' && Object.values(filters).some(Boolean) && <button className="quiet-button" onClick={clear}><Translate>Clear filters</Translate></button>}
    </div></div>
    {view === 'map' && !preferences.saver && filtered.length > 0 && <MapPanel query={(filters.Ward || tenant.shortName) + ', ' + tenant.county} title="Explore project locations" />}
    {filtered.length === 0 ? <Empty title="No matches for these filters"><button className="btn" onClick={clear}><Translate>Reset filters</Translate></button><Link className="text-link" href="/account/subscriptions/"><Translate>Set alert preferences</Translate></Link></Empty>
      : view === 'calendar' ? <div className="grid two">{[...new Set(filtered.map(item => item.date?.slice(0, 7) ?? 'Unscheduled'))].sort().map(month =>
        <div className="panel flow" key={month}><h3>{month === 'Unscheduled' ? month : new Intl.DateTimeFormat(preferences.language + '-KE', { month: 'long', year: 'numeric', timeZone: 'Africa/Nairobi' }).format(new Date(month))}</h3><ResourceGrid items={filtered.filter(item => item.date?.startsWith(month))} /></div>)}</div>
      : <DirectoryResults kind={kind} items={filtered.slice(0, limit)} />}
    {view !== 'calendar' && filtered.length > limit && <button className="btn" onClick={() => setLimit(current => current + pageSize)}><Translate>Show more results</Translate></button>}
  </div>;
}

type Selections = Record<string, string>;

function ProjectFilters({ options, filters, search, locations, apply }: {
  options: { label: string; values: string[] }[];
  filters: Selections;
  search: (value: string) => void;
  locations: boolean;
  apply: (next: Selections, locations: boolean) => void;
}) {
  const { preferences } = useSimulation();
  const t = (text: string) => translate(preferences.language, text);
  const dialog = useRef<HTMLDialogElement>(null);
  const [searching, setSearching] = useState(false);
  const [draft, setDraft] = useState<Selections>({});
  const [showLocations, setShowLocations] = useState(false);
  const count = Object.keys(filters).filter(key => key !== 'Search' && filters[key]).length;
  const groups = [...options, { label: 'Sort', values: ['', 'Newest', 'Title'] }];

  function open() {
    setDraft(filters);
    setShowLocations(locations);
    dialog.current?.showModal();
    dialog.current?.querySelector('.project-options')?.scrollTo(0, 0);
  }

  return <div className="project-tools">
    <button className="quiet-button" aria-label={t('Search projects')} aria-expanded={searching}
      onClick={() => { if (searching) search(''); setSearching(!searching); }}>
      {searching ? <X size={19}/> : <Search size={19}/>}
    </button>
    {searching && <input autoFocus type="search" aria-label={t('Search projects')} placeholder={t('Search projects')}
      value={filters.Search || ''} onChange={event => search(event.target.value)}
      onKeyDown={event => { if (event.key === 'Escape') { search(''); setSearching(false); } }}/>}
    <button className="quiet-button" aria-haspopup="dialog" onClick={open}>
      <SlidersHorizontal size={17}/>{t('Filters')}{count > 0 && <span>{count}</span>}
    </button>
    <dialog className="project-drawer" ref={dialog} aria-labelledby="project-filter-title"
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="drawer-head">
        <h2 id="project-filter-title">{t('Filters')}</h2>
        <button className="icon-button" aria-label={t('Close')} onClick={() => dialog.current?.close()}><X/></button>
      </div>
      <div className="project-options">
        {groups.filter(group => group.values.length).map(({ label, values }) =>
          <fieldset key={label}>
            <legend>{t(label)}</legend>
            <div className="chip-row">
              {values.map(value => {
                const selected = (draft[label] || '') === value;
                return <button key={value} className="chip" aria-pressed={selected}
                  onClick={() => setDraft({ ...draft, [label]: selected ? '' : value })}>
                  {t(value || 'Featured')}
                </button>;
              })}
            </div>
          </fieldset>)}
        {!preferences.saver && <fieldset>
          <legend>{t('View')}</legend>
          <div className="chip-row">
            <button className="chip" aria-pressed={!showLocations} onClick={() => setShowLocations(false)}>{t('List')}</button>
            <button className="chip" aria-pressed={showLocations} onClick={() => setShowLocations(true)}>{t('Locations')}</button>
          </div>
        </fieldset>}
      </div>
      <div className="project-actions">
        <button className="quiet-button" onClick={() => { setDraft({}); setShowLocations(false); }}>{t('Reset')}</button>
        <button className="btn" onClick={() => {
          apply({ ...draft, Search: filters.Search || '' }, showLocations);
          dialog.current?.close();
        }}>{t('Apply')}</button>
      </div>
    </dialog>
  </div>;
}

const keywords: Record<string, string> = {
  '/report/': 'roads water electricity issue feedback case',
  '/report/status/': 'reference case status issue',
  '/education/': 'school scholarships bursaries fees',
  '/appointments/': 'meeting public office',
  '/access/ussd/': 'sms basic phone feature mobile',
  '/agriculture/': 'agriculture cows dairy farming livestock',
};

const services = [
  ...[...groups.flatMap(group => [...group.links]), ...newsLinks, ...projectLinks]
    .filter((link, index, links) => links.findIndex(other => other[1] === link[1]) === index)
    .map(([title, href]) => ({ title, href, keys: keywords[href] ?? '' })),
  ...tenant.wards.map(ward => ({ title: ward.name + ' Ward', href: '/wards/' + ward.slug + '/', keys: 'ward local development' })),
];

export function SearchResults() {
  return <Suspense fallback={<div className="panel" role="status"><Translate>Loading search…</Translate></div>}><SearchContent /></Suspense>;
}
function SearchContent() {
  const {catalog} = usePublications();
  const query = (useSearchParams().get('q') || '').trim().slice(0, 100);
  const { recent, preferences } = useSimulation();
  const results = catalog.search(query);
  if (preferences.ward) results.sort((a, b) => Number(b.ward === preferences.ward) - Number(a.ward === preferences.ward));
  const matchedServices = query ? services.filter(service => matches([service.title, translate('sw', service.title), service.keys].join(' '), query)) : [];
  const kinds = new Set(results.map(result => result.kind));
  const suggestions = recent.length ? recent : ['Bursary', 'Teacher jobs', 'Mautuma transformer', 'Dairy cow', 'Lumakanda school', 'Road project'];
  return <div className="flow">
    <SearchBar compact initial={query} key={query} />
    {!query ? <div className="panel flow-tight"><h3><Translate>{recent.length ? 'Recent searches' : 'Try a search'}</Translate></h3><div className="chip-row">{suggestions.map(suggestion => <Link key={suggestion} className="chip" href={'/search/?q=' + encodeURIComponent(suggestion)}>{suggestion}</Link>)}</div></div> : <>
      <p role="status"><strong>{results.length + matchedServices.length}</strong> <Translate>results for</Translate> “{query}”</p>
      {matchedServices.length > 0 && <div className="panel flow-tight"><h3><Translate>Services and wards</Translate></h3><div className="chip-row">{matchedServices.map(service => <Link className="chip" key={service.href} href={service.href}><Translate>{service.title}</Translate></Link>)}</div></div>}
      {[...kinds].map(kind => <section className="cards-section flow-tight" key={kind}><h2><Translate>{directories[kind].title}</Translate></h2><ResourceGrid items={results.filter(result => result.kind === kind)} /></section>)}
      {results.length + matchedServices.length === 0 && <Empty title="No results found"><p className="muted"><Translate>Try a ward name or a shorter term, such as “water” or “bursary”.</Translate></p></Empty>}
    </>}
  </div>;
}
