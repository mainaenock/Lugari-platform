import { expect, test } from '@playwright/test';

test('news reads as one article with mobile actions and share fallbacks', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (value: string) => { document.body.dataset.copied = value; },
    } });
  });
  const path = '/news/lugari-classrooms-december/';
  await page.goto(path);
  const article = page.locator('article.news-article');
  await expect(article.locator('figure')).toHaveCount(2);
  await expect(article.locator('.rsrc-meta a')).toBeVisible();
  await expect(page.getByRole('heading', { name: /^(Details|Photos|Source and attribution)$/ })).toHaveCount(0);
  const row = article.locator('.article-actions');
  expect(await row.locator('button').evaluateAll(buttons => new Set(buttons.map(b => b.offsetTop)).size)).toBe(1);
  await row.getByRole('button', { name: 'Like' }).click();
  await page.reload();
  await expect(row.getByRole('button', { name: 'Liked' })).toHaveAttribute('aria-pressed', 'true');
  await row.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', new RegExp(path + '$'));
  const share = row.getByRole('button', { name: 'Share' });
  await share.click();
  for (const name of ['WhatsApp', 'Facebook', 'Email']) {
    await expect(article.getByRole('link', { name })).toHaveAttribute('href', new RegExp(encodeURIComponent(path)));
  }
  await share.click();
  await page.evaluate(() => Object.defineProperty(navigator, 'share', {
    value: async ({ url }: ShareData) => { document.body.dataset.shared = url; },
  }) && undefined);
  await share.click();
  await expect(page.locator('body')).toHaveAttribute('data-shared', new RegExp(path + '$'));
});

for (const path of ['/news/lugari-classrooms-december/', '/projects/chekalini-market/']) {
  test('mobile recommendations scroll independently on ' + path, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    const row = page.locator('.recommendation-row');
    const cards = row.getByRole('link');
    await row.scrollIntoViewIfNeeded();
    await expect(cards.nth(1)).toBeInViewport({ ratio: 1 });
    await expect(cards.nth(2)).toBeInViewport();
    await expect(cards.last()).not.toBeInViewport();
    await expect(row.locator('a[href="' + path + '"]')).toHaveCount(0);
    await row.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    // Scroll offsets can round to a whole pixel for percentage-based card widths.
    await expect(cards.last()).toBeInViewport({ ratio: 0.995 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  });
}
