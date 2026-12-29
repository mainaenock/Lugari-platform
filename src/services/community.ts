'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSimulation } from '@/services/local';
import { translate } from '@/lib/strings';

export type Member = { id: number; name: string; staff: number; groups: string[] };
export type Entry = {
  id: number; quote?:string; name: string; staff: number; kind: 'welcome' | 'post' | 'reply' | 'notice';
  title: string; body: string; ward: string; created: number; likes: number; replies: number;
  mine: number; liked: number; reported: number; reasons?: string;
};
export type View = 'chat' | 'feed' | 'groups' | 'announcements' | 'replies' | 'reports';
type Page = { entries: Entry[]; me: Member | null; groups: { ward: string; total: number }[]; more: boolean };
export type Fields = Record<string, string | number>;
export type Change = (data: Fields) => Promise<boolean>;

export function useText() {
  const { language } = useSimulation().preferences;
  return (text: string) => translate(language, text);
}

export async function send(fields: Fields): Promise<object> {
  const response = await fetch('/api/community', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

// Save public text only. Account details, interactions and reports stay out of storage.
function save(key: string, page: Page) {
  const entries = page.entries.map(entry => ({ ...entry, liked: 0, mine: 0, reported: 0 }));
  try {
    localStorage.setItem(key, JSON.stringify({ ...page, entries, more: false, me: null, saved: Date.now() }));
  } catch { /* Storage can be full or disabled. */ }
}

export function useBoard(view: View, ward = '', id = 0) {
  const [page, setPage] = useState<Page | null>(null);
  const [failure, setFailure] = useState('');
  const [saved, setSaved] = useState(0);
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  const reload = useCallback(async (before = 0) => {
    const ticket = ++sequence.current;
    const params = new URLSearchParams({ view, ward, id: String(id) });
    const key = 'lugari-board:v1:' + params;
    if (before) params.set('before', String(before));
    setLoading(true);
    try {
      const response = await fetch('/api/community?' + params, { cache: 'no-store' });
      if (ticket !== sequence.current) return;
      if (response.status === 403) {
        setPage(null);
        setFailure('Staff sign-in required.');
        return;
      }
      if (!response.ok) throw new Error();
      const next: Page = await response.json();
      if (ticket !== sequence.current) return;
      setPage(previous => before && previous ? { ...next, entries: [...previous.entries, ...next.entries] } : next);
      if (!before && view !== 'reports') save(key, next);
      setSaved(0);
      setFailure('');
    } catch {
      if (ticket !== sequence.current) return;
      let copy: (Page & { saved: number }) | null = null;
      try { if (view !== 'reports') copy = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
      setPage(previous => copy ? { ...copy, me: previous?.me?.staff ? null : previous?.me ?? null } : null);
      setSaved(copy?.saved ?? 0);
      setFailure(copy ? 'Showing saved messages' : 'Could not load messages. Check your connection.');
    } finally {
      if (ticket === sequence.current) setLoading(false);
    }
  }, [view, ward, id]);
  useEffect(() => {
    const refresh = () => { void reload(); };
    refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, [reload]);
  return { page, loading, failure, saved, reload };
}
