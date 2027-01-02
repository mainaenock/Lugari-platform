import { test, expect, type Page } from '@playwright/test';

async function dismissConsent(page: Page) {
  const button = page.getByRole('button', { name: 'Use essential only', exact: true });
  await button.click({ timeout: 8_000 });
}
async function enterRole(page: Page, role: 'resident' | 'institution' | 'platform admin') {
  const response = await page.request.post('/api/community', {
    headers:{origin:new URL(page.url()).origin},
    data:role==='resident' ? {action:'register',name:'Jane',phone:'0711000001',password:'test-only-password',ward:'lugari'} :
      {action:'owner-login',email:'mainaenock10@gmail.com',password:process.env.TEST_STAFF_CODE},
  });
  expect(response.ok()).toBeTruthy();
  if(role==='resident') await page.request.post('/api/community',{headers:{origin:new URL(page.url()).origin},data:{action:'profile',kind:'resident',sms:0,ward:'lugari'}});
  await page.goto(role==='resident'?'/account/':role==='institution'?'/portal/dashboard/':'/admin/dashboard/');
  await expect(page.getByRole('button',{name:'Sign out'})).toBeVisible();
}

test('homepage, search and keyboard navigation', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The Lugarian', level: 1, exact: true })).toBeVisible();
  await dismissConsent(page);
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('searchbox').fill('Mautuma transformer');
  await dialog.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Search The Lugarian' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Lukusi Electricity Project' })).toBeVisible();
  await page.getByRole('link', { name: 'Lukusi Electricity Project' }).click();
  await expect(page.getByRole('heading', { name: 'Project photos' })).toBeVisible();
  await expect(page.getByAltText(/wooden power poles loaded/i)).toBeVisible();
  await expect(page.getByText('Approved budget')).toBeVisible();
});

test('ward, theme, language and low-bandwidth settings persist', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto('/');
  await dismissConsent(page);
  await page.getByLabel('Select your ward').selectOption('mautuma');
  await page.getByRole('button', { name: 'Go', exact: true }).click();
  await expect(page).toHaveURL(/wards\/mautuma/);
  await expect(page.getByRole('heading', { name: 'Mautuma Ward', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await page.getByRole('button', { name: 'Switch to Kiswahili' }).click();
  await page.getByRole('button', { name: /hifadhi data/i }).click();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('lang', 'sw');
  await expect(page.locator('html')).toHaveAttribute('data-saver', 'on');
  await expect(page.locator('main .picture')).toHaveCount(0);
  await expect(page.getByLabel('Chagua wadi yako')).toHaveValue('mautuma');
});

test('large text, services and ward shortcuts work on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/');
  await dismissConsent(page);
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navigation.getByRole('link')).toHaveText(['Home', 'News', 'Chat', 'My ward', 'Services']);
  await page.getByRole('button', { name: 'Larger text' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-size', 'large');
  await page.getByRole('button', { name: 'Switch to Kiswahili' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Habari mpya' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-size', 'large');
  await expect(page.getByLabel('Chagua wadi yako')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tafuta', exact: true })).toHaveCSS('white-space', 'nowrap');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('link', { name: 'Huduma', exact: true }).click();
  await page.getByRole('tab', { name: 'Elimu', exact: true }).click();
  await page.getByRole('link', { name: 'Tafuta shule' }).click();
  await expect(page.getByRole('heading', { name: 'Orodha ya shule' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await navigation.getByRole('link', { name: 'My ward' }).click();
  await page.getByRole('link', { name: 'Mautuma', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mautuma Ward' })).toBeVisible();
  await page.getByRole('tab', { name: 'Projects' }).click();
  await expect(page.getByRole('heading', { name: 'Development projects' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('link', { name: 'View all', exact: true }).click();
  await page.getByRole('button', { name: /^Filters/ }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Mautuma', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(navigation.getByRole('link', { name: 'My ward' })).toHaveAttribute('href', '/wards/mautuma/');
});

test('ward tabs switch in place, support keyboard navigation and restore the selected topic', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/wards/mautuma/');
  await dismissConsent(page);
  const news = page.getByRole('tab', { name: 'Community news' });
  const projects = page.getByRole('tab', { name: 'Development projects' });
  await expect(news).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toHaveCount(1);
  await news.press('ArrowRight');
  await expect(projects).toBeFocused();
  await expect(page).toHaveURL(/mautuma\/#projects$/);
  await expect(page.getByRole('heading', { name: 'Lukusi Electricity Project' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View all' })).toHaveAttribute('href', '/projects/?ward=mautuma');
  await expect(page.getByRole('heading', { name: 'Community news' })).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Services' }).click();
  await expect(page.getByRole('heading', { name: 'Services', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Mautuma Ward' })).toBeVisible();
  await expect(projects).toHaveAttribute('aria-selected', 'true');
  await projects.press('End');
  await expect(page.getByRole('tabpanel', { name: 'About this ward' })).toBeVisible();
  await page.goBack();
  await expect(projects).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await expect(projects).toHaveAttribute('aria-selected', 'true');
  await projects.press('Home');
  await expect(news).toBeFocused();
  await expect(page.getByRole('link', { name: 'All news' })).toBeVisible();
});

test('education, farming and related pages expose their own topics', async ({ page }) => {
  await page.goto('/education/');
  await page.getByRole('tab', { name: /Questions/ }).click();
  await expect(page.getByRole('heading', { name: 'Where do I submit documents?' })).toBeVisible();
  await page.goto('/agriculture/#training');
  await expect(page.getByRole('heading', { name: 'Farm training and attachments' })).toBeVisible();
  await page.goto('/projects/');
  const related = page.getByRole('navigation', { name: 'Project sections' });
  await related.getByRole('link', { name: 'Project records' }).click();
  await expect(related.getByRole('link', { name: 'Project records' })).toHaveAttribute('aria-current', 'page');
});

test('mobile news and projects use the Local projects photo and headline layout', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ['/', '/news/', '/projects/']) {
    await page.goto(path);
    const row = page.locator('.project-lineup > a').first();
    await expect(row).toHaveCSS('display', 'flex');
    await expect(row.locator('.story-meta time')).toBeVisible();
    const photo = await row.locator('img').boundingBox();
    const title = await row.locator('h3').boundingBox();
    expect(photo!.x + photo!.width).toBeLessThan(title!.x);
  }
});

test('news can be read aloud in the selected language and stopped', async ({ page }) => {
  await page.addInitScript(() => {
    // Simulate the speech service so CI does not need an installed voice.
    window.speechSynthesis.speak = utterance => {
      document.body.dataset.reading = utterance.lang + ' ' + utterance.text;
    };
    window.speechSynthesis.cancel = () => { delete document.body.dataset.reading; };
  });
  await page.goto('/news/');
  await page.getByRole('link', { name: 'Get to know your Lugari ward' }).click();
  await page.getByRole('button', { name: 'Read aloud' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-reading', 'en-KE Get to know your Lugari ward');
  await page.getByRole('button', { name: 'Stop reading' }).click();
  await expect(page.locator('body')).not.toHaveAttribute('data-reading');
  await page.getByRole('button', { name: 'Switch to Kiswahili' }).click();
  await page.getByRole('button', { name: 'Soma kwa sauti' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-reading', 'sw-KE Ifahamu wadi yako ya Lugari');
  await page.getByRole('link', { name: 'Rudi Habari' }).click();
  await expect(page.locator('body')).not.toHaveAttribute('data-reading');
});

test('project search and drawer on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/projects/');
  await dismissConsent(page);
  await page.getByRole('button', { name: 'Search projects' }).click();
  await page.getByRole('searchbox', { name: 'Search projects' }).fill('Manyonyi');
  await expect(page.locator('.project-lineup')).toContainText('Manyonyi');
  await page.getByRole('button', { name: 'Search projects' }).click();
  const open = page.getByRole('button', { name: /^Filters/ });
  const drawer = page.getByRole('dialog', { name: 'Filters' });
  const ward = drawer.getByRole('button', { name: 'Mautuma', exact: true });
  await open.click();
  await ward.click();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await open.click();
  await expect(ward).toHaveAttribute('aria-pressed', 'false');
  await ward.click();
  await drawer.getByRole('button', { name: 'Newest' }).click();
  await expect(drawer.getByRole('button', { name: 'Apply' })).toBeInViewport();
  expect(await drawer.locator('.project-options').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await drawer.getByRole('button', { name: 'Apply' }).click();
  await expect(open).toContainText('2');
  await open.click();
  await drawer.getByRole('button', { name: 'Reset' }).click();
  await drawer.getByRole('button', { name: 'Apply' }).click();
  await expect(open).toHaveText('Filters');
});

test('project filters, empty state and opportunity save', async ({ page }) => {
  await page.goto('/projects/');
  await dismissConsent(page);
  const open = page.getByRole('button', { name: /^Filters/ });
  const drawer = page.getByRole('dialog', { name: 'Filters' });
  const choose = (name: string) => drawer.getByRole('button', { name, exact: true }).click();
  await open.click();
  await choose('Mautuma');
  await choose('Locations');
  await choose('Apply');
  await expect(page.getByText('Explore project locations', { exact: true })).toBeVisible();
  await open.click();
  await choose('List');
  await choose('Apply');
  await expect(page.locator('.project-lineup .story-meta').first()).toContainText('Mautuma');
  await open.click();
  await choose('Water');
  await choose('Apply');
  await expect(page.getByRole('heading', { name: 'No matches for these filters' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.getByRole('link', { name: 'Mavaka Comprehensive School Classrooms' })).toBeVisible();
  await page.getByRole('button', { name: 'Show more results' }).click();
  await page.getByRole('link', { name: 'Manyonyi Solar Water Project' }).click();
  await expect(page).toHaveURL(/\/projects\/manyonyi-solar-water-project\/$/);

  await page.goto('/jobs/');
  await expect(page.getByText('No listings published yet')).toBeVisible();
  await page.goto('/opportunities/');
  await page.getByRole('link', { name: 'Lugari NG-CDF Bursary Guide' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
  await enterRole(page, 'resident');
  await page.getByRole('navigation', { name: 'Your account' }).getByRole('link', { name: 'Saved items' }).click();
  await expect(page.getByRole('link', { name: 'Lugari NG-CDF Bursary Guide' })).toBeVisible();
});

test('issue submission flows through institution and public status', async ({ page }) => {
  await page.goto('/report/');
  await dismissConsent(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Choose an issue type.' })).toBeVisible();
  await page.getByLabel('What is the issue?').selectOption('Electricity');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('combobox', { name: /^Ward\b/ }).selectOption('mautuma');
  await page.getByLabel('Village, estate or landmark').fill('Example market lane');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Describe what happened').fill('Example transformer failure blocked power service to the market.');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('checkbox', { name: /i understand/i }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Submit demo report' }).click();
  const reference = await page.locator('.font-mono').innerText();
  await expect(page.getByRole('heading', { name: 'Your demo report was recorded' })).toBeVisible();
  await enterRole(page, 'institution');
  await page.getByRole('link', { name: 'Cases', exact: true }).click();
  await page.getByRole('button', { name: reference, exact: true }).click();
  await expect(page.getByText(/Suggested priority: High/)).toBeVisible();
  await page.getByRole('button', { name: 'Accept priority' }).click();
  await page.getByLabel('Assign staff').selectOption('Field officer');
  await page.locator('select[name=status]').selectOption('Referred');
  await page.getByLabel('Internal notes').fill('This internal note is private.');
  await page.getByLabel('Public response').fill('Referred to the demo field officer.');
  await page.getByRole('button', { name: 'Save case update' }).click();
  await expect(page.getByText(/Case updated in demo mode/)).toBeVisible();
  await page.getByRole('link', { name: 'Open public tracker' }).click();
  await expect(page.getByText('Referred to the demo field officer.')).toBeVisible();
  await expect(page.getByText('This internal note is private.')).toHaveCount(0);
  await expect(page.getByText('Example market lane')).toHaveCount(0);
});

test('communication consent and admin decisions remain available after reload', async ({ page }) => {
  await page.goto('/');
  await page.request.post('/api/community',{headers:{origin:new URL(page.url()).origin},data:{action:'register',name:'Jane',phone:'0711000008',ward:'lugari',password:'test-only-password'}});
  await page.request.post('/api/community',{headers:{origin:new URL(page.url()).origin},data:{action:'profile',kind:'resident',sms:0,ward:'lugari'}});
  await page.goto('/account/subscriptions/');
  await dismissConsent(page);
  await page.getByLabel(/Send me ward updates/).check();
  await page.getByRole('button',{name:'Save changes'}).click();
  await page.waitForURL('**/account/');
  await page.goto('/account/subscriptions/');
  await page.getByRole('checkbox', { name: 'Jobs', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Allow sponsored offers' }).check();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /Send me ward updates/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Jobs', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Unsubscribe from marketing' }).click();
  await expect(page.getByRole('checkbox', { name: 'Allow sponsored offers' })).not.toBeChecked();
  await enterRole(page, 'platform admin');
  await page.getByRole('link', { name: 'Verification', exact: true }).click();
  await expect(page.getByText('No items in this queue')).toBeVisible();
  await page.evaluate(() => {
    const key = 'lugari-platform:v1';
    const state = JSON.parse(localStorage.getItem(key)!);
    state.items.correction = [{ id: 'test-correction', title: 'Correct a date', body: 'Please check the posted date.' }];
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.goto('/admin/moderation/');
  await page.getByRole('button', { name: 'Correct a date', exact: true }).click();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByRole('link', { name: 'Audit log', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Approved', exact: true })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: 'test-correction' })).toBeVisible();
});

test('campaign supports preview, approval and scheduling', async ({ page }) => {
  await page.goto('/');
  await dismissConsent(page);
  await enterRole(page, 'institution');
  await page.getByRole('link', { name: 'Campaigns', exact: true }).click();
  await page.getByLabel('Campaign name').fill('Example Mautuma water update');
  await page.getByRole('combobox', { name: /^Ward\b/ }).selectOption('mautuma');
  await page.getByRole('checkbox', { name: 'SMS' }).check();
  await page.getByRole('checkbox', { name: 'WhatsApp' }).check();
  await page.getByLabel('Message', { exact: true }).fill('Check the Mautuma ward page for the community water update.');
  await expect(page.getByRole('heading', { name: 'SMS preview' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'WhatsApp preview' })).toBeVisible();
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await expect(page.getByText('Saved status: Awaiting approval')).toBeVisible();
  await enterRole(page, 'platform admin');
  await page.getByRole('link', { name: 'Advertising', exact: true }).click();
  await page.getByRole('button', { name: 'Approve campaign' }).click();
  await expect(page.getByText('No campaigns are waiting for approval.')).toBeVisible();
  await enterRole(page, 'institution');
  await page.getByRole('link', { name: 'Campaigns', exact: true }).click();
  await page.getByRole('button', { name: 'Example Mautuma water update' }).click();
  await page.getByLabel('Schedule time (East Africa Time)').fill('2030-12-01T09:00');
  await page.getByRole('button', { name: 'Schedule demo campaign' }).click();
  await expect(page.getByText('Campaign scheduled in demo mode. No messages were sent.')).toBeVisible();
});

test('mobile layouts fit the smallest requested widths', async ({ page }) => {
  test.slow(); // Load six public pages at each of three phone widths.
  for (const width of [320, 375, 430]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/', '/news/', '/services/', '/projects/', '/wards/mautuma/', '/report/']) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});

test('publishing updates the ward while private pages stay noindex', async ({ page }) => {
  await page.goto('/portal/content/');
  await expect(page.getByRole('button', { name: 'Sign in', exact:true })).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await dismissConsent(page);
  await enterRole(page, 'institution');
  await page.getByRole('link', { name: 'Publishing', exact: true }).click();
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Example Mautuma market notice');
  await page.getByRole('combobox', { name: /^Ward\b/ }).selectOption('mautuma');
  await page.getByRole('textbox', { name: 'Details', exact: true }).fill('Review the sample market priorities at the next community meeting.');
  await page.getByRole('combobox', { name: /^Status\b/ }).selectOption('Pending review');
  await page.getByRole('button', { name: 'Save announcement' }).click();
  await expect(page.getByRole('heading', { name: 'Edit announcement' })).toBeVisible();
  await page.getByRole('combobox', { name: /^Status\b/ }).selectOption('Published');
  await page.getByRole('button', { name: 'Save announcement' }).click();
  await page.goto('/wards/mautuma/');
  await expect(page.getByRole('heading', { name: 'Example Mautuma market notice' })).toBeVisible();
  await page.goto('/wards/lwandeti/');
  await expect(page.getByRole('heading', { name: 'Example Mautuma market notice' })).toHaveCount(0);
});

test('a single visit saves the public directory and search for offline browsing', async ({ page, context, request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).display).toBe('standalone');
  await page.addInitScript(()=>{
    navigator.serviceWorker.addEventListener('message',event=>{
      if(event.data==='directory-ready')document.documentElement.dataset.cached='yes';
    });
  });
  await page.goto('/');
  await expect(page.locator('.offline-status')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-cached','yes',{timeout:45000});
  await expect(page.locator('.offline-status')).toHaveCount(0);
  await context.setOffline(true);

  // Navigate from the original tab, then reopen the site without its in-memory router.
  await page.getByRole('link', { name: 'All projects' }).click();
  await expect(page.getByRole('heading', { name: 'Development projects' })).toBeVisible();
  const reopened = await context.newPage();
  await page.close();
  await reopened.goto('/');
  await expect(reopened.getByText('Offline · Browsing saved pages')).toBeVisible();
  await reopened.getByRole('searchbox').fill('Mautuma transformer');
  await reopened.getByRole('searchbox').press('Enter');
  await reopened.getByRole('link', { name: 'Lukusi Electricity Project' }).click();
  await expect(reopened.getByRole('heading', { name: 'Project photos' })).toBeVisible();
  const photo = reopened.getByAltText(/wooden power poles loaded/i);
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => photo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

  await reopened.goto('/services/');
  await reopened.getByRole('tab', { name: 'Farming' }).click();
  await expect(reopened.getByRole('link', { name: 'Farm supplies' })).toBeVisible();
  await reopened.getByRole('tab', { name: 'Education' }).click();
  await expect(reopened.getByRole('link', { name: 'Bursary forms' })).toBeVisible();
  await reopened.goto('/wards/mautuma/');
  await expect(reopened.getByRole('heading', { name: 'Mautuma Ward', exact: true })).toBeVisible();
  await reopened.getByRole('tab', { name: /projects/i }).click();
  await expect(reopened.getByRole('heading', { name: 'Lukusi Electricity Project' })).toBeVisible();
  await reopened.goto('/opportunities/?category=Bursary');
  await expect(reopened.getByRole('combobox', { name: /^Category/ })).toHaveValue('Bursary');
  await reopened.goto('/about/');
  await expect(reopened.getByRole('heading', { name: 'About The Lugarian' })).toBeVisible();

  await reopened.goto('/account/');
  await expect(reopened.getByRole('heading', { name: 'You’re offline' })).toBeVisible();
  await reopened.getByRole('link', { name: 'Browse Lugari offline' }).click();
  await expect(reopened.getByRole('heading', { name: 'The Lugarian', exact: true })).toBeVisible();
});

test('compact footer keeps all links above mobile navigation',async({page})=>{
  await page.goto('/');
  await dismissConsent(page);
  const footer=page.locator('.site-footer');
  await expect(footer.locator('.brand-logo')).toHaveCount(1);
  await expect(footer.locator('.footer-links a')).toHaveCount(12);
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:820});
    await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    await expect(page.locator('.chat-launch')).toBeHidden();
    expect(await footer.evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(width);
    const grid=footer.locator('.footer-grid');
    const box=await grid.boundingBox();
    expect(box!.height).toBeLessThan(190);
    if(width<760)expect(box!.y+box!.height).toBeLessThanOrEqual((await page.locator('.primary-nav').boundingBox())!.y);
    if(process.env.FOOTER_PREVIEW)await footer.screenshot({path:'.wrangler/footer-'+width+'.png'});
  }
});
