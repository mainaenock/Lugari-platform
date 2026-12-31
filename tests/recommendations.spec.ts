import { expect, test } from '@playwright/test';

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
