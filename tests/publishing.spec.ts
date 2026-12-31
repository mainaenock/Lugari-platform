import { test, expect } from '@playwright/test';

test('owner publishes ordered photos and edits both live and original records', async ({page,browser}) => {
  test.slow();
  const visitor = await browser.newPage({viewport:{width:375,height:812}});
  const origin = new URL(test.info().project.use.baseURL!).origin;
  const denied = await visitor.request.post(origin + '/api/community?publish=1',{
    headers:{origin},data:{action:'publish-record',item:{}},
  });
  expect(denied.status()).toBe(401);
  const blocked = await visitor.request.post(origin + '/api/community?photo=1',{
    headers:{origin},multipart:{name:'photo'},
  });
  expect(blocked.status()).toBe(403);
  await page.goto('/superadmin/');
  const button = (name:string) => page.getByRole('button',{name,exact:true});
  await button('Use essential only').click();
  await page.getByLabel('Email',{exact:true}).fill('mainaenock10@gmail.com');
  await page.getByLabel('Password',{exact:true}).fill(process.env.TEST_STAFF_CODE!);
  await button('Sign in').click();
  await button('News').click();
  await button('New story').click();
  await page.getByLabel('Title',{exact:true}).fill('Ward newsletter test');
  await page.getByLabel('Summary').fill('Opening summary.');
  await page.getByLabel('Category').fill('Education');
  await page.locator('.publisher select[name=ward]').selectOption('mautuma');
  for (const text of ['First paragraph.','Second paragraph.']) {
    await button('Add text').click();
    await page.getByLabel('Paragraph').last().fill(text);
  }
  await page.locator('.publisher input[type=file]').setInputFiles('public/icon-192.png');
  await page.getByLabel('Photo description').fill('Newsletter illustration');
  await button('Move up').last().click();
  await button('Publish now').click();
  const published = page.getByText('View published story');
  await expect(published).toBeVisible();
  const path = await published.getAttribute('href');
  const catalog = await (await page.request.get('/api/community?view=publications&editor=1')).json();
  const stale = catalog.items.find((item:{title:string})=>item.title === 'Ward newsletter test');
  const conflict = await page.request.post('/api/community?publish=1',{
    headers:{origin},data:{action:'publish-record',item:stale,revision:0},
  });
  expect(conflict.status()).toBe(409);
  await visitor.goto(origin + '/news/');
  await visitor.getByRole('button',{name:'Use essential only'}).click();
  await visitor.getByRole('link',{name:'Ward newsletter test'}).click();
  await expect(visitor).toHaveURL(origin + path);
  const article = visitor.locator('.news-article');
  await expect(article.locator('.publication-text + figure + .publication-text')).toHaveText('Second paragraph.');
  const photo = article.getByRole('img',{name:'Newsletter illustration'});
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(()=>photo.evaluate((el:HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0);
  await button('Edit Ward newsletter test').click();
  await page.getByLabel('Title',{exact:true}).fill('Updated newsletter');
  await button('Publish changes').click();
  await expect(published).toHaveAttribute('href',path!);
  await visitor.reload();
  await expect(visitor.locator('h1')).toHaveText('Updated newsletter');
  await visitor.goto(origin + '/wards/mautuma/');
  await expect(visitor.getByRole('link',{name:'Updated newsletter'})).toHaveAttribute('href',path!);
  await button('Edit Lugari roadworks in pictures').click();
  await page.getByLabel('Summary').fill('New roadworks summary.');
  await button('Publish changes').click();
  await expect(published).toHaveAttribute('href','/news/lugari-road-photos/');
  await visitor.goto(origin + '/news/lugari-road-photos/');
  await expect(visitor.locator('article .lead')).toHaveText('New roadworks summary.');
  await button('Projects').click();
  await button('New project').click();
  await page.setViewportSize({width:375,height:812});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(375);
  await page.getByLabel('Title',{exact:true}).fill('Test water point');
  await page.getByLabel('Category').fill('Water');
  await page.getByLabel('Summary').fill('Water point construction.');
  await page.getByLabel('Progress (%)').fill('35');
  await button('Add detail').click();
  await page.getByLabel('Detail title').fill('Funding source');
  await page.getByLabel('Value',{exact:true}).fill('Ward development fund');
  await button('Add detail').click();
  await page.getByLabel('Detail title').last().fill('Site lead');
  await page.getByLabel('Value',{exact:true}).last().fill('Local water committee');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(375);
  await button('Publish now').click();
  await expect(page.getByText('View published project')).toBeVisible();
  await visitor.goto(origin + '/projects/');
  await visitor.getByRole('link',{name:'Test water point'}).click();
  await expect(visitor.getByText('35% complete')).toBeVisible();
  const table=visitor.getByRole('table',{name:'Project details and funding'});
  await expect(table.getByRole('row')).toHaveCount(2);
  await expect(table.getByRole('row',{name:'Site lead Local water committee'})).toBeVisible();
  await expect(table.getByRole('row',{name:'Funding source Ward development fund'})).toBeVisible();
  expect(await visitor.evaluate(()=>document.documentElement.scrollWidth)).toBe(375);
  await button('Edit Chekalini Market').click();
  await page.getByLabel('Title',{exact:true}).fill('Chekalini Market update');
  await button('Publish changes').click();
  await expect(page.getByText('View published project')).toHaveAttribute('href','/projects/chekalini-market/');
  await visitor.goto(origin + '/projects/chekalini-market/');
  await expect(visitor.locator('h1')).toHaveText('Chekalini Market update');
  await expect(visitor.locator('.project-facts')).toHaveCount(0);
  await visitor.goto(origin + '/projects/kwambu-classroom-2022/');
  await expect(table.getByRole('row',{name:'Published allocation KSh 900,000'})).toBeVisible();
  await expect(table).not.toContainText('Unavailable');
  await visitor.close();
});
