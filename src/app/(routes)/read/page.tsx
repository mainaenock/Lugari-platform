import { Suspense } from 'react';
import { PublishedPage } from '@/components/detail';

export default function ReadPage() {
  return <Suspense fallback={<p role="status">Loading…</p>}><PublishedPage /></Suspense>;
}
