import { z } from 'zod';

const short = z.string().trim().min(1).max(300);
const money = z.number().nonnegative().max(Number.MAX_SAFE_INTEGER).optional();
export const projectFactsSchema = z.array(z.object({
  label:z.string().trim().min(1).max(80),
  value:z.string().trim().min(1).max(400),
})).max(20);

// Retain the structured fields used by project directory filters and allocation reports.
export function projectFields(rows:z.infer<typeof projectFactsSchema>) {
  const find = (labels:string[]) => rows.find(row=>labels.includes(row.label.toLowerCase()))?.value;
  function amount(...labels:string[]) {
    const value = find(labels)?.replace(/^(ksh|kes)\.?\s*/i,'');
    if (!value || !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(value)) return;
    const parsed = Number(value.replaceAll(',',''));
    if (parsed <= Number.MAX_SAFE_INTEGER) return parsed;
  }
  return {
    organization:find(['implementing institution']), funding:find(['funding source']),
    financialYear:find(['financial year']), price:amount('published allocation','approved budget','budget'),
    estimatedCost:amount('published estimated cost','estimated cost'), spent:amount('recorded spending','spent'),
  };
}
const photo = z.object({
  src: z.string().regex(/^\/media\/[a-z0-9-]{1,150}$/),
  alt: short, caption: z.string().max(600).optional(),
});
export const publication = z.object({
  kind: z.enum(['news', 'projects']),
  facts: projectFactsSchema.optional(),
  slug: z.string().regex(/^[a-z0-9-]{1,120}$/),
  title: short, summary: z.string().trim().min(1).max(3000), category: short,
  date: z.string().regex(/^\d{4}(-(?:0[1-9]|1[0-2])(-(?:0[1-9]|[12]\d|3[01]))?)?$/).optional(),
  trust: z.enum(['Official source','Source reported','Community report','Editorial','Demo data','Under review','Sponsored','Corrected','Archived']),
  source: z.object({name: short, url: z.url({protocol:/^https?$/}).max(2000).optional()}),
  ward: short.optional(), organization: short.optional(), location: short.optional(),
  funding: short.optional(), financialYear: short.optional(), price: money, spent: money, estimatedCost: money,
  progress: z.number().int().min(0).max(100).optional(), status: short.optional(),
  keywords: z.array(short).max(50).optional(),
  blocks: z.array(z.union([z.object({photo}), z.object({
    heading: z.string().max(300), text: z.string().trim().min(1).max(10000),
  })])).max(100),
});

type StorePhoto = (key: string, bytes: Uint8Array) => Promise<unknown>;

export async function uploadPhoto(request: Request, store: StorePhoto) {
  const invalid = () => Response.json({error:'Choose a smaller JPEG, PNG or WebP photo.'}, {status:400});
  if (Number(request.headers.get('content-length') || Infinity) > 4_000_000) return invalid();
  const form = await request.formData().catch(() => null);
  const src = '/media/post-' + crypto.randomUUID();
  const files = [];
  for (const width of ['480','960']) {
    const file = form?.get(width);
    if (!file || typeof file === 'string' || file.size > 2_000_000) return invalid();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const signature = new TextDecoder().decode(bytes.slice(0,16));
    if (!signature.startsWith('RIFF') || !signature.startsWith('WEBPVP8',8)) return invalid();
    files.push({key: src.slice(1) + '-' + width + '.webp', bytes});
  }
  await Promise.all(files.map(file => store(file.key, file.bytes)));
  return Response.json({src});
}
