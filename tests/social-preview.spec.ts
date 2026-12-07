import { expect, test } from '@playwright/test';
import sharp from 'sharp';

const origin = new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://lugari.ke');

for (const { path, title, image, type } of [
  { path: '/news/football-tournament-launch-2022/', title: 'From the archive: Lugari football tournament launch', image: 'football.jpg', type: 'article' },
  { path: '/projects/manyonyi-solar-water-project/', title: 'Manyonyi Solar Water Project', image: 'manyonyi-water.jpg', type: 'website' },
  { path: '/marketplace/dairy-cow-mautuma/', title: 'Dairy Cow · Mautuma', image: 'lugari-default.jpg', type: 'website' },
]) {
  test(`serves a share preview for ${path}`, async ({ request }) => {
    const response = await request.get(path + '?ref=share', { headers: { 'User-Agent': 'WhatsApp/2.22.20.72 A' } });
    expect(response.ok()).toBe(true);
    const head = (await response.text()).match(/<head>[\s\S]*?<\/head>/)?.[0] ?? '';
    const imagePath = '/share-images/' + image;
    const imageUrl = new URL(imagePath, origin).href;
    expect(head).toContain(`<meta property="og:title" content="${title}"`);
    expect(head).toMatch(/<meta property="og:description" content="[^"]+"/);
    expect(head).toContain(`<meta property="og:type" content="${type}"`);
    expect(head).toContain(`<meta property="og:url" content="${new URL(path, origin).href}"`);
    expect(head).toContain(`<meta property="og:image" content="${imageUrl}"`);
    expect(head).toContain(`<meta name="twitter:image" content="${imageUrl}"`);

    const preview = await request.get(imagePath);
    expect(preview.ok()).toBe(true);
    expect(preview.headers()['content-type']).toBe('image/jpeg');
    const bytes = await preview.body();
    expect(bytes.length).toBeLessThan(600_000);
    expect(await sharp(bytes).metadata()).toMatchObject({ format: 'jpeg', width: 1200, height: 630 });
  });
}
