'use client';

import { useEffect, useRef, type CSSProperties, type FormEvent } from 'react';
import Link from '@/components/link';
import { useRouter, usePathname } from 'next/navigation';
import { Bell, BriefcaseBusiness, House, Landmark, MapPin, Moon, Newspaper, Search, Signal, Sun, Users, X } from 'lucide-react';
import { footerLinks, primaryLinks, sectionFor } from '@/lib/navigation';
import { tenant } from '@/lib/tenant';
import { translate } from '@/lib/strings';
import { rememberSearch, setPreference, useSimulation } from '@/services/local';
import { Translate } from './preferences';

export function Brand() {
  const branding = tenant.branding;
  const logoStyle = branding ? {
    '--brand-image': 'url("' + branding.logo + '")',
    '--brand-dark-image': 'url("' + branding.darkLogo + '")',
  } as CSSProperties : undefined;

  return <Link className="brand" href="/" aria-label={tenant.shortName + ' homepage'} style={logoStyle}>
    {branding ? <span className="brand-logo" aria-hidden="true" /> : tenant.domain}
  </Link>;
}

export function SearchBar({ compact = false, onSearch, initial }: { compact?: boolean; onSearch?: () => void; initial?: string }) {
  const router = useRouter();
  const { preferences } = useSimulation();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    if (!query) return;
    rememberSearch(query);
    onSearch?.();
    router.push('/search/?q=' + encodeURIComponent(query));
  }
  return <form role="search" className={'searchbar' + (compact ? ' compact' : '')} action="/search/" onSubmit={submit}>
    <Search size={22} aria-hidden="true" />
    <input aria-label={translate(preferences.language, 'Search Lugari')} placeholder={translate(preferences.language, 'Search Lugari…')} name="q" type="search" defaultValue={initial} maxLength={100} required />
    <button className="btn" type="submit"><Translate>Search</Translate></button>
  </form>;
}

const navIcons = [House, Newspaper, Users, MapPin, BriefcaseBusiness, Landmark];

export function Header() {
  const { preferences, recent } = useSimulation();
  const path = usePathname();
  const current = sectionFor(path);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        dialog.current?.showModal();
      }
    }
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, []);
  const t = (text: string) => translate(preferences.language, text);
  const english = preferences.language === 'en';
  const dark = preferences.theme === 'dark';
  return <>
    <a className="skip-link" href="#main">{t('Skip to content')}</a>
    <div className="utility"><div className="wrap utility-inner">
      <span><MapPin size={16} /> {tenant.county} County, {tenant.country}</span>
      <div>
        <button className="plain" onClick={() => setPreference('language', english ? 'sw' : 'en')}
          aria-label={english ? 'Switch to Kiswahili' : 'Switch to English'} lang={english ? 'sw' : 'en'}>
          {english ? 'Kiswahili' : 'English'}
        </button>
        <button className="plain" aria-label={t('Larger text')} aria-pressed={!!preferences.largeText}
          onClick={() => setPreference('largeText', !preferences.largeText)}>
          <strong aria-hidden="true">{preferences.largeText ? 'A−' : 'A+'}</strong>
          <span>{t(preferences.largeText ? 'Standard text' : 'Larger text')}</span>
        </button>
        <button className="plain" aria-pressed={preferences.saver} onClick={() => setPreference('saver', !preferences.saver)}>
          <Signal size={17} />{t('Data saver')}
        </button>
        <button className="plain" aria-label={t('Dark theme')} aria-pressed={dark}
          onClick={() => setPreference('theme', dark ? 'light' : 'dark')}>
          {dark ? <Sun size={20} /> : <Moon size={19} />}
        </button>
      </div>
    </div></div>
    <header className="main-header"><div className="wrap navigation">
      <Brand />
      <nav aria-label={t('Main navigation')} className="primary-nav">
        {primaryLinks.map(([label, href], index) => {
          const Icon = navIcons[index];
          const target = href === '/wards/' && preferences.ward ? '/wards/' + preferences.ward + '/' : href;
          return <Link key={href} href={target} aria-current={current === href ? 'page' : undefined}>
            <Icon size={23} strokeWidth={1.8} aria-hidden="true" />{t(label)}
          </Link>;
        })}
      </nav>
      <div className="header-actions">
        {path !== '/' && <button className="icon-button" onClick={() => dialog.current?.showModal()} aria-label={t('Search')}><Search size={23} /></button>}
        <Link className="notices-link" href="/alerts/" aria-label={t('Important notices')}>
          <Bell size={21} /><span>{t('Notices')}</span>
        </Link>
      </div>
    </div></header>
    <dialog className="dialog" ref={dialog} aria-labelledby="global-search-title" onClick={event => { if (event.target === dialog.current) close(); }}>
      <div className="dialog-inner">
        <div className="split"><h2 id="global-search-title">{t('Search')} {tenant.shortName}</h2><button className="icon-button" type="button" onClick={close} aria-label={t('Close')}><X /></button></div>
        <SearchBar compact onSearch={close} />
        <p className="eyebrow">{t(recent.length ? 'Recent searches' : 'Popular searches')}</p>
        <div className="chip-row">{(recent.length ? recent : ['Bursary', 'Teacher jobs', 'Mautuma transformer', 'Road project']).map(query => <Link className="chip" href={'/search/?q=' + encodeURIComponent(query)} onClick={close} key={query}>{query}</Link>)}</div>
      </div>
    </dialog>
  </>;
}

export function Footer() {
  const { role } = useSimulation();
  const staff = role === 'institution' ? '/portal/dashboard/' : role === 'admin' ? '/admin/dashboard/' : '/sign-in/';
  return <footer className="site-footer"><div className="wrap footer-grid">
    <div><Brand /><p><Translate>An independent directory for Lugari residents in Kakamega County, Kenya.</Translate></p></div>
    <div><h2><Translate>Resident services</Translate></h2>
      <Link href="/account/"><Translate>My account</Translate></Link>
      <Link href="/report/"><Translate>Report a problem</Translate></Link>
      <Link href="/report/status/"><Translate>Track a report</Translate></Link>
      <Link href="/account/subscriptions/"><Translate>Ward alerts</Translate></Link>
    </div>
    <div><h2>Lugari.ke</h2>{footerLinks.map(([label, href]) => <Link key={href} href={href}><Translate>{label}</Translate></Link>)}</div>
  </div><div className="wrap footer-bottom"><span>© {tenant.domain}</span><Link href={staff}><Translate>Staff login</Translate></Link></div></footer>;
}
