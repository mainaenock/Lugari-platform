import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { defaultPreviewFile, previewHeight, previewWidth } from '@/lib/social-preview';

export const dynamic = 'force-static';
export const dynamicParams = false;

const mediaDirectory = join(process.cwd(), 'public', 'media');
const mediaFile = /^([a-z0-9]+(?:-[a-z0-9]+)*)-960\.webp$/;
const previewFile = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.jpg$/;

export async function generateStaticParams() {
  const filenames = await readdir(mediaDirectory);
  return [defaultPreviewFile, ...filenames.filter(name => mediaFile.test(name)).map(name => name.replace(/-960\.webp$/, '.jpg'))]
    .map(file => ({ file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const match = previewFile.exec(file);
  if (!match) return new Response(null, { status: 404 });

  let preview;
  if (file === defaultPreviewFile) {
    const logo = await sharp(join(process.cwd(), 'brand', 'lugari-logo.png')).resize({ width: 680 }).toBuffer();
    preview = sharp({ create: { width: previewWidth, height: previewHeight, channels: 3, background: '#fff9e8' } })
      .composite([{ input: logo }]);
  } else {
    preview = sharp(join(mediaDirectory, match[1] + '-960.webp')).resize(previewWidth, previewHeight);
  }

  const image = await preview.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
}
