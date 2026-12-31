'use client';

import { useEffect, useState } from 'react';
import { catalog, createCatalog, type Catalog } from './catalog';
import type { Resource, PublicationBlock } from '@/lib/types';

export function articleBlocks(item: Resource): PublicationBlock[] {
  if (item.blocks) return item.blocks;
  const blocks: PublicationBlock[] = [];
  if (item.image) blocks.push({photo:item.image});
  const gallery = item.gallery ?? [];
  const details = item.details ?? [];
  details.forEach((detail, index) => {
    blocks.push(detail);
    if (item.kind === 'news' && gallery[index]) blocks.push({photo:gallery[index]});
  });
  for (const photo of gallery.slice(item.kind === 'news' ? details.length : 0)) blocks.push({photo});
  return blocks;
}

export function hydrateRecord(item: Resource): Resource {
  const blocks = item.blocks ?? [];
  const [image, ...gallery] = blocks.flatMap(block => 'photo' in block ? [block.photo] : []);
  const details = blocks.flatMap(block => 'text' in block ? [block] : []);
  return {...item, image, gallery, details};
}

async function loadCatalog(slug:string, editor:boolean) {
  const items:Resource[] = [];
  const params = new URLSearchParams({view:'publications',slug});
  if (editor) params.set('editor','1');
  while (true) {
    const response = await fetch('/api/community?' + params, {cache:'no-store'});
    if (!response.ok) throw new Error('Cannot load publications');
    const page: {items:Resource[];next?:number} = await response.json();
    if (editor && page.items.some(item=>!item.blocks)) throw new Error('Sign in again.');
    items.push(...page.items);
    if (!page.next) break;
    params.set('before',String(page.next));
  }
  if (!items.length) return catalog;
  const replaced = new Set(items.map(item => item.kind + '/' + item.slug));
  return createCatalog([...items.map(item=>item.blocks ? hydrateRecord(item) : item), ...catalog.list().filter(item => !replaced.has(item.kind + '/' + item.slug))]);
}

export function usePublications(enabled = true, slug = '', editor = false) {
  const [state, setState] = useState<{catalog:Catalog; status:'loading'|'ready'|'error'}>({catalog,status:'loading'});
  useEffect(() => {
    if (!enabled) return;
    let version = 0;
    function refresh() {
      const current = ++version;
      loadCatalog(slug,editor).then(result => {
        if (version === current) setState({catalog:result,status:'ready'});
      }).catch(() => {
        if (version === current) setState(previous => ({...previous,status:'error'}));
      });
    }
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('published', refresh);
    return () => {
      version++;
      window.removeEventListener('focus', refresh);
      window.removeEventListener('published', refresh);
    };
  }, [enabled,slug,editor]);
  return state;
}
