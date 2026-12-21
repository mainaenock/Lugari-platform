'use client';

import { Megaphone, ArrowRight } from 'lucide-react';
import { useBoard } from '@/services/community';
import Link from './link';
import { LocalDate, Translate } from './preferences';

export function LatestAnnouncement({ ward }: { ward: string }) {
  const { page, saved } = useBoard('announcements', ward);
  const latest = page?.entries[0];
  if (!latest) return null;
  return <Link className="notice announcement-preview" href={'/announcements/' + (ward ? '?ward=' + ward : '')}>
    <Megaphone size={24} /><div>
      <span className="small"><Translate>{saved ? 'Saved announcement' : 'Announcement'}</Translate> · <LocalDate value={new Date(latest.created).toISOString()} /></span>
      <strong>{latest.title}</strong>
    </div><ArrowRight size={20} />
  </Link>;
}
