import { resources } from '@/data/resources';
import { translate } from '@/lib/strings';
import { matches } from '@/lib/format';
import { enabledPath, tenant, wardName } from '@/lib/tenant';
import type { Resource, ResourceKind } from '@/lib/types';

export const resourceUrl = (resource: Resource) => resource.revision && !catalog.find(resource.kind, resource.slug)
  ? '/read/?kind=' + resource.kind + '&id=' + resource.slug
  : '/' + resource.kind + '/' + resource.slug + '/';
export const resourceSearchText = (resource: Resource) => [
  resource.title, resource.summary, resource.category, resource.location, wardName(resource.ward), resource.organization,
  translate('sw', resource.title), translate('sw', resource.summary), translate('sw', resource.category),
  resource.status, resource.source.name, ...(resource.keywords ?? []),
].filter(Boolean).join(' ');

export interface Catalog {
  list(kind?: ResourceKind, ward?: string): Resource[];
  find(kind: string, slug: string): Resource | undefined;
  search(query: string): Resource[];
}

export function createCatalog(resources: Resource[]): Catalog {
  return {
  list: (kind, ward) => resources.filter(resource => enabledPath(resource.kind) && (!kind || resource.kind === kind) && (!ward || resource.ward === ward)),
  find: (kind, slug) => resources.find(resource => enabledPath(kind) && resource.kind === kind && resource.slug === slug),
  search: query => query.trim() ? resources.filter(resource => enabledPath(resource.kind) && matches(resourceSearchText(resource), query)) : [],
  };
}
export const catalog = createCatalog(resources);
export const wardLinks = () => tenant.wards.map(ward => ({ ...ward, href: '/wards/' + ward.slug + '/' }));
