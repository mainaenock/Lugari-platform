'use client';

import { useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import Link from '@/components/link';
import type { MediaAsset } from '@/lib/types';
import { useSimulation } from '@/services/local';

type ProjectPhoto = { image: MediaAsset; href: string; caption: string };

export function ProjectPhotos({ photos }: { photos: ProjectPhoto[] }) {
  const [index, setIndex] = useState(0);
  const { preferences } = useSimulation();
  if (preferences.saver || !photos.length) return null;
  const { image, href, caption } = photos[index];

  function step(direction: number) {
    setIndex(current => (current + direction + photos.length) % photos.length);
  }

  return <figure className="hero-media">
    <div className="landscape" role="img" aria-label={image.alt}
      style={{ '--small-photo': 'url("' + image.src + '-480.webp")', '--large-photo': 'url("' + image.src + '-960.webp")' } as CSSProperties} />
    <figcaption className="wrap">
      <Link href={href} aria-live="polite"><MapPin size={15} aria-hidden="true" />{caption}</Link>
      {photos.length > 1 && <>
        <button aria-label="Previous photo" onClick={() => step(-1)}><ArrowLeft size={19} /></button>
        <button aria-label="Next photo" onClick={() => step(1)}><ArrowRight size={19} /></button>
      </>}
    </figcaption>
  </figure>;
}
