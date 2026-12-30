import { expect, test } from '@playwright/test';

test('mobile readers can compare roads and open the featured records', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const hero = page.getByRole('region', { name: 'Featured news and projects' });
  const link = hero.getByRole('link');
  await expect(link).toHaveAttribute('href', '/news/lugari-road-photos/');
  await expect(link.locator('img')).toHaveCount(2);
  await expect(link.locator('.story-pair span')).toHaveText(['Before', 'After']);
  await expect(hero.locator('.story-pair span')).toHaveText(['Before', 'After', 'Before', 'After']);
  await expect.poll(() => link.locator('img').evaluateAll(images =>
    images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await expect(hero.getByRole('button', { name: 'Play slideshow' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await hero.getByRole('button', { name: 'Next story' }).click();
  await expect(link).toHaveAttribute('href', '/news/lugari-classrooms-december/');
  await page.keyboard.press('ArrowRight');
  await expect(link).toHaveAttribute('href', '/projects/chevaywa-tvc/');
  await link.click();
  await expect(page.getByText(/Jitume Digital Hub/).first()).toBeVisible();
});

test('the lead story rotates and can be paused', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.headlines');
  await expect(hero.getByRole('button', { name: 'Pause slideshow' })).toBeVisible();
  await expect(hero.getByRole('link')).toHaveAttribute('href', '/news/lugari-classrooms-december/', { timeout: 15000 });
  await hero.getByRole('button', { name: 'Pause slideshow' }).click();
  await expect(hero.getByRole('button', { name: 'Play slideshow' })).toBeVisible();
  await hero.getByRole('button', { name: 'Previous story' }).click();
  await hero.getByRole('link').click();
  await expect(page).toHaveURL(/news\/lugari-road-photos\/$/);
});
