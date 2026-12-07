import type { Metadata } from 'next';
import { baseUrl, tenant } from './tenant';
import type { MediaAsset } from './types';

export const previewWidth = 1200;
export const previewHeight = 630;
export const defaultPreviewFile = 'lugari-default.jpg';

export function socialPreview(path: string, title: string, description: string, photo?: MediaAsset, article = false): Pick<Metadata, 'openGraph' | 'twitter'> {
  const file = photo ? photo.src.slice('/media/'.length) + '.jpg' : defaultPreviewFile;
  const image = {
    url: new URL('/share-images/' + file, baseUrl),
    type: 'image/jpeg',
    width: previewWidth,
    height: previewHeight,
    alt: photo?.alt ?? tenant.domain,
  };
  return {
    openGraph: {
      title, description, url: new URL(path, baseUrl), siteName: tenant.domain, locale: 'en_KE',
      type: article ? 'article' : 'website', images: [image],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}
