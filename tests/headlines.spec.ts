import { expect, test } from '@playwright/test';

test('phone finder fits one row and headlines wrap naturally', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const finder = page.locator('.finder');
  const search = finder.getByRole('button', { name: 'Search', exact: true });
  const ward = finder.getByRole('combobox');
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(search).toBeVisible();
    const button = (await search.boundingBox())!;
    const dropdown = (await ward.boundingBox())!;
    expect(button.x + button.width).toBeLessThan(dropdown.x);
    expect(Math.abs(button.y - dropdown.y)).toBeLessThan(3);
    for (const [name, lines] of [['Muyugi', 1], ['Chevaywa', 2]] as const) {
      const title = page.locator('.lead-story h3').filter({ hasText: name });
      const actual = await title.evaluate(el => Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)));
      expect.soft(actual, name + ' at ' + width).toBe(lines);
    }
  }
  await search.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('searchbox')).toBeFocused();
  await dialog.getByRole('searchbox').fill('Mautuma');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/search\/\?q=Mautuma/);
});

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
