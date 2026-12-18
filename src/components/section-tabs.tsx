'use client';

import { useId, useRef, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import Link from './link';
import { translate } from '@/lib/strings';
import { useSimulation } from '@/services/local';

export type Topic = { id: string; label: string; short?: string; content: ReactNode };

function subscribe(listener: () => void) {
  const events = ['hashchange', 'popstate', 'lugari-topic-change'];
  events.forEach(event => window.addEventListener(event, listener));
  return () => events.forEach(event => window.removeEventListener(event, listener));
}

function Label({ label, short }: { label: string; short?: string }) {
  const { language } = useSimulation().preferences;
  if (!short) return translate(language, label);
  return <>
    <span className="topic-full">{translate(language, label)}</span>
    <span className="topic-short">{translate(language, short)}</span>
  </>;
}

// The same static page serves every topic, including links opened offline.
export function SectionTabs({ name, topics, aside }: { name: string; topics: Topic[]; aside?: ReactNode }) {
  const prefix = useId();
  const bar = useRef<HTMLDivElement>(null);
  const { language } = useSimulation().preferences;
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1), () => '');
  const current = topics.find(topic => topic.id === hash) ?? topics[0];

  function select(topic: Topic) {
    if (current !== topic) {
      // Use the router's patched history API so Back also restores the page
      // when returning from a different directory.
      window.history.pushState(null, '', '#' + topic.id);
      window.dispatchEvent(new Event('lugari-topic-change'));
    }
    // Keep the controls and the start of the new section together on short screens.
    const band = bar.current;
    if (band && band.getBoundingClientRect().bottom > window.innerHeight * 0.55) {
      band.scrollIntoView({ block: 'start' });
    }
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = topics.length - 1;
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = index === last ? 0 : index + 1; break;
      case 'ArrowLeft': next = index === 0 ? last : index - 1; break;
      case 'Home': next = 0; break;
      case 'End': next = last; break;
      default: return;
    }
    event.preventDefault();
    const topic = topics[next];
    document.getElementById(prefix + '-tab-' + topic.id)?.focus();
    select(topic);
  }

  return <>
    <div className="topic-band" ref={bar}>
      <div className="wrap topic-list" role="tablist" aria-label={translate(language, name)}>
        {topics.map((topic, index) => <button key={topic.id} type="button" role="tab"
          id={prefix + '-tab-' + topic.id} aria-controls={prefix + '-panel-' + topic.id}
          aria-selected={current === topic} tabIndex={current === topic ? 0 : -1}
          onClick={() => select(topic)} onKeyDown={event => navigate(event, index)}>
          <Label label={topic.label} short={topic.short} />
        </button>)}
      </div>
    </div>
    <div className={'wrap topic-body' + (aside ? ' with-aside' : '')}>
      <div>
        {topics.map(topic => <section key={topic.id} id={prefix + '-panel-' + topic.id}
          role="tabpanel" aria-labelledby={prefix + '-tab-' + topic.id} tabIndex={0}
          hidden={current !== topic} className="flow">
          {current === topic && topic.content}
        </section>)}
      </div>
      {aside}
    </div>
  </>;
}

// Related pages keep their own addresses, filters and sharing metadata.
export function SectionLinks({ name, links, path }: {
  name: string; links: readonly (readonly [string, string])[]; path: string;
}) {
  const { language } = useSimulation().preferences;
  return <nav className="topic-band page-links" aria-label={translate(language, name)}>
    <div className="wrap topic-list">
      {links.map(([label, href]) => <Link key={href} href={href}
        aria-current={href === path ? 'page' : undefined}>{translate(language, label)}</Link>)}
    </div>
  </nav>;
}
