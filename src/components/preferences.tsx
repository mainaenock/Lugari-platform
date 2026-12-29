'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowUpRight, Check, MapPin } from 'lucide-react';
import Link from '@/components/link';
import { usePathname, useRouter } from 'next/navigation';
import { primaryLinks, sectionFor } from '@/lib/navigation';
import { tenant } from '@/lib/tenant';
import { formatDate } from '@/lib/format';
import { translate } from '@/lib/strings';
import { setPreference, useSimulation } from '@/services/local';
import type { MediaAsset } from '@/lib/types';

export function Translate({ children }: { children: string }) {
  return translate(useSimulation().preferences.language, children);
}

export function LocalDate({ value }: { value?: string }) {
  const { language } = useSimulation().preferences;
  return <time dateTime={value}>{formatDate(value, language)}</time>;
}

export function PreferenceBridge({ edition }: { edition: string }) {
  const { preferences } = useSimulation();
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.size = preferences.largeText ? 'large' : 'standard';
    root.dataset.theme = preferences.theme;
    root.dataset.saver = preferences.saver ? 'on' : 'off';
    root.lang = preferences.language;
  }, [preferences]);
  return process.env.NODE_ENV === 'production' ? <OfflineStatus saver={preferences.saver} edition={edition} /> : null;
}

function OfflineStatus({ saver, edition }: { saver: boolean; edition: string }) {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const workers = navigator.serviceWorker;
    let cancelled = false;

    function prepare() {
      if (cancelled) return;
      setOffline(!navigator.onLine && !!workers.controller);
      if (navigator.onLine && !saver) workers.controller?.postMessage('save-photos');
    }

    async function register() {
      if (navigator.onLine) {
        setOffline(false);
        try { await workers.register('/sw.js'); }
        catch { /* Retry when connectivity returns or the site reopens. */ }
      }
      prepare();
    }

    workers.addEventListener('controllerchange', prepare);
    window.addEventListener('offline', prepare);
    window.addEventListener('online', register);
    void register();
    return () => {
      cancelled = true;
      workers.removeEventListener('controllerchange', prepare);
      window.removeEventListener('offline', prepare);
      window.removeEventListener('online', register);
    };
  }, [saver]);

  return offline ? <div className="offline-edition" role="status">
    <Translate>Offline · Browsing saved pages</Translate> · <Translate>Site updated</Translate> <LocalDate value={edition} />
  </div> : null;
}

export function WardPicker({ button = 'Go', action = 'view', initial = '' }: { button?: string; action?: 'view' | 'save'; initial?: string }) {
  const router = useRouter();
  const { preferences } = useSimulation();
  const [selection, setSelection] = useState('');
  const value = selection || initial || preferences.ward;
  return <form className="ward-picker" onSubmit={event => {
    event.preventDefault();
    if (!value) return;
    setPreference('ward', value);
    if (action === 'view') router.push('/wards/' + value + '/');
  }}>
    <MapPin aria-hidden="true" size={19} />
    <label className="sr-only" htmlFor={action + '-ward'}><Translate>Select your ward</Translate></label>
    <select id={action + '-ward'} value={value} onChange={event => setSelection(event.target.value)} required>
      <option value="">{translate(preferences.language, 'Choose ward')}</option>
      {tenant.wards.map(ward => <option key={ward.slug} value={ward.slug}>{ward.name}</option>)}
    </select>
    <button className="quiet-button" disabled={!value}><Translate>{button}</Translate></button>
    {action === 'save' && preferences.ward && <Check size={17} aria-label="Ward saved" />}
  </form>;
}

const useDay = () => useSyncExternalStore(
  subscribeDay, () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Nairobi' }), () => '',
);
function subscribeDay(listener: () => void) {
  const timer = window.setInterval(listener, 30_000);
  return () => window.clearInterval(timer);
}
export function DeadlineTag({ date }: { date: string }) {
  const today = useDay();
  if (!today) return null;
  const days = (Date.parse(date) - Date.parse(today)) / 86_400_000;
  if (days < 0) return <span className="status" data-tone="neutral"><Translate>Closed</Translate></span>;
  if (days <= 7) return <span className="status" data-tone="warm"><Translate>Closing soon</Translate></span>;
  return null;
}

export function LocalImage({ media, mode = 'card' }: { media: MediaAsset; mode?: 'card' | 'gallery' | 'lead' }) {
  const { preferences } = useSimulation();
  if (preferences.saver) return null;
  return <div className={'picture picture-' + mode}>
    {/* Both card and gallery sizes can select the smaller derivative on mobile. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="resource-image" src={media.src + '-960.webp'}
        srcSet={media.src + '-480.webp 480w, ' + media.src + '-960.webp 960w'}
        sizes={mode === 'card' ? '(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 375px' : '(max-width: 750px) calc(100vw - 3rem), 860px'}
      alt={translate(preferences.language, media.alt)} loading={mode === 'lead' ? 'eager' : 'lazy'} decoding="async" />
  </div>;
}

export function BackLink({ parent }: { parent?: { label: string; href: string } }) {
  const path = usePathname();
  const section = sectionFor(path);
  const [label, href] = primaryLinks.find(link => link[1] === section && path !== section) ?? primaryLinks[0];
  return <Link className="back-link" href={parent?.href ?? href}>
    <ArrowLeft size={20} /><Translate>Back to</Translate> <Translate>{parent?.label ?? label}</Translate>
  </Link>;
}

export function WardChoice({ slug, name }: { slug: string; name: string }) {
  const selected = useSimulation().preferences.ward === slug;
  return <Link className="ward-choice" href={'/wards/' + slug + '/'} onClick={() => setPreference('ward', slug)}>
    {name}{selected && <Check size={22} aria-label="My ward" />}<ArrowUpRight size={20} />
  </Link>;
}

export function SaveWard({ slug }: { slug: string }) {
  const saved = useSimulation().preferences.ward === slug;
  return saved
    ? <span className="success"><Check size={20} className="inline" /> <Translate>My ward</Translate></span>
    : <button className="btn" onClick={() => setPreference('ward', slug)}><Translate>Save my ward</Translate></button>;
}

export function CookieConsent() {
  const { preferences } = useSimulation();
  if (preferences.consent) return null;
  return <aside className="cookie-banner" aria-label="Privacy preferences"><div className="wrap">
    <p><Translate>This device stores your site preferences.</Translate></p>
    <div className="button-row">
      <Link className="quiet-button" href="/privacy/"><Translate>Manage settings</Translate> <ArrowUpRight size={14}/></Link>
      <button className="btn btn-small" onClick={() => setPreference('consent', { analytics: false, personalization: false, marketing: false })}><Translate>Use essential only</Translate></button>
    </div>
  </div></aside>;
}
