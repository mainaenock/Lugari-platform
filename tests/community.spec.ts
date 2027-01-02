import { expect, test, type Page } from '@playwright/test';

async function register(page: Page, name: string) {
  const dialog = page.getByRole('dialog');
  const next=dialog.getByRole('button',{name:'Next'});
  await dialog.getByRole('textbox',{name:'What is your name?'}).fill(name);
  await next.click();
  await expect(dialog.getByRole('radio',{name:'Mautuma'})).toBeChecked();
  await next.click();
  await dialog.getByLabel('Phone number',{exact:true}).fill(name==='Test Reader'?'0711000003':'0711000002');
  await next.click();
  await dialog.locator('input[name=password]').fill('test-only-password');
  await dialog.getByRole('button',{name:'Create account'}).click();
  await expect(dialog).toBeHidden();
  if(name==='Test Reader')await expect(page.getByRole('button',{name:'Sign out'})).toBeVisible();
  else await expect(page.getByRole('button',{name:'Send message'})).toBeVisible();
}

test('two residents share a discussion, like, reply and report from separate browsers', async ({ page, browser }) => {
  test.slow();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/community/?ward=mautuma');
  await page.getByRole('button', { name: 'New post' }).click();
  await register(page, 'Test Neighbour');
  const composer = page.getByLabel('Your post');
  await composer.click();
  await expect(composer).toHaveCSS('outline-style', 'none');
  await expect(composer).toHaveCSS('caret-color', 'rgb(16, 83, 64)');
  await page.getByLabel('Your post').fill('Which day is market day in Mautuma?');
  await page.getByRole('button', { name: 'Send message' }).click();
  const message = page.locator('.message-copy').filter({hasText:'Which day is market day in Mautuma?'});
  await expect(message).toBeVisible();
  const reader = await browser.newPage();
  await reader.goto('/community/groups/');
  const group = reader.locator('section').filter({ has: reader.getByRole('heading', { name: 'Mautuma' }) });
  await group.getByRole('button', { name: 'Join group' }).click();
  await register(reader, 'Test Reader');
  await group.getByRole('link').click();
  const post = reader.getByRole('article').filter({has:reader.locator('.message-copy').filter({hasText:'Which day is market day'})});
  await post.getByRole('button',{name:'Message options'}).click();
  await post.getByRole('button', { name: 'Like' }).click();
  await expect(post.getByRole('button', { name: 'Liked 1' })).toBeVisible();
  await post.getByRole('button', { name: 'Reply' }).click();
  await reader.getByLabel('Your reply').fill('I will check with a neighbour.');
  await reader.getByRole('button', { name: 'Post reply' }).click();
  await expect(reader.getByRole('blockquote')).toHaveText('Which day is market day in Mautuma?');
  await expect(page.getByText('I will check with a neighbour.',{exact:true})).toBeVisible({timeout:18000});
  if(process.env.CHAT_PREVIEW){
    await page.getByRole('button',{name:'Use essential only'}).click();
    await reader.getByRole('button',{name:'Use essential only'}).click();
    await reader.screenshot({path:'.wrangler/chat-desktop.png'});
    await page.screenshot({path:'.wrangler/chat-phone.png'});
  }
  await post.getByRole('button',{name:'Message options'}).click();
  await post.getByRole('button', { name: 'Report' }).click();
  await reader.getByRole('button', { name: 'Send report' }).click();
  await expect(post.getByRole('button', { name: 'Reported' })).toBeVisible();
  await reader.goto('/');
  await expect(reader.getByRole('link',{name:'Open chats'})).toBeVisible();

  await page.reload();
  await expect(page.getByText('I will check with a neighbour.',{exact:true})).toBeVisible();
  await page.context().setOffline(true);
  await expect(page.getByText(/Showing saved messages/).first()).toBeVisible();
  await expect(message).toBeVisible();

  await page.getByLabel('Your post').fill('Saved until connected');
  await expect(page.getByText('Draft saved on this device')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();
  await page.context().setOffline(false);
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Saved until connected',{exact:true})).toBeVisible();
  await reader.evaluate(()=>window.dispatchEvent(new Event('focus')));
  const notification=reader.getByRole('link',{name:/Open chats.*New messages/});
  await expect(notification).toBeVisible();
  await notification.click();
  await expect(reader).toHaveURL(/community\/groups\/$/);
  await group.getByRole('link').click();
  await expect(reader.getByText('Saved until connected',{exact:true})).toBeVisible();
  const box=page.getByLabel('Your post');
  await box.fill('Asante sana');
  await box.evaluate((node:HTMLTextAreaElement)=>node.setSelectionRange(6,6));
  await page.getByRole('button',{name:'Choose emoji'}).click();
  await page.getByRole('button',{name:'🙏',exact:true}).click();
  await expect(box).toHaveValue('Asante🙏 sana');
  await page.getByRole('button',{name:'Choose GIF'}).click();
  if(process.env.CHAT_PREVIEW)await page.screenshot({path:'.wrangler/gif-picker.png'});
  await page.getByRole('button',{name:'Laughing GIF'}).click();
  await page.getByRole('button',{name:'Remove GIF'}).click();
  await expect(box).toHaveValue('Asante🙏 sana');
  await page.getByRole('button',{name:'Choose GIF'}).click();
  await page.getByRole('button',{name:'Love GIF'}).click();
  await page.getByRole('button',{name:'Send message'}).click();
  await expect(reader.getByText('Asante🙏 sana',{exact:true})).toBeVisible({timeout:20000});
  const received=reader.getByRole('img',{name:'Love GIF'});
  await expect(received).toBeVisible();
  await expect.poll(()=>received.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  await reader.emulateMedia({reducedMotion:'reduce'});
  await expect.poll(()=>received.evaluate((img:HTMLImageElement)=>img.currentSrc)).toContain('/chat/love.webp');
  await box.fill('');
  await page.getByRole('button',{name:'Choose GIF'}).click();
  await page.getByRole('button',{name:'Celebrating GIF'}).click();
  await page.getByRole('button',{name:'Send message'}).click();
  await expect(page.locator('.chat-log').getByRole('img',{name:'Celebrating GIF'})).toBeVisible();
  if(process.env.CHAT_PREVIEW){
    await page.getByRole('button',{name:'Choose emoji'}).click();
    await expect(page.locator('.chat-log').getByRole('img',{name:'Celebrating GIF'})).toBeInViewport();
    await page.screenshot({path:'.wrangler/emoji-picker.png'});
  }
  await reader.close();
});

test('only staff publish read-only announcements to the selected ward', async ({ page, browser }) => {
  test.slow();
  await page.goto('/community/groups/');
  await page.locator('.chat-tabs').getByRole('link', { name: 'Announcements' }).click();
  await expect(page.locator('.chat-tabs [aria-current="page"]')).toHaveText('Announcements');
  await expect(page.getByRole('log', { name: 'Announcements' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New announcement' })).toHaveCount(0);
  await page.request.post('/api/community',{headers:{origin:new URL(page.url()).origin},data:{action:'owner-login',email:'mainaenock10@gmail.com',password:process.env.TEST_STAFF_CODE}});
  await page.reload();
  await page.getByRole('button', { name: 'New announcement' }).click();
  await page.getByLabel('Send to').selectOption('chekalini');
  await page.getByLabel('Announcement title').fill('Test meeting');
  await page.getByRole('textbox', { name: 'Message', exact: true }).fill('Local test notice only');
  await page.getByRole('button', { name: 'Publish announcement' }).click();
  await expect(page.getByRole('heading', { name: 'Test meeting' })).toBeVisible();
  const guest = await browser.newPage();
  await guest.goto('/announcements/?ward=chekalini');
  await expect(guest.getByRole('log').getByText('Local test notice only')).toBeVisible();
  await expect(guest.locator('.chat-input')).toHaveCount(0);
  await expect(guest.getByRole('button', { name: 'Reply' })).toHaveCount(0);
  await guest.getByLabel('Filter by ward').selectOption('lugari');
  await expect(guest.getByText('No announcements yet')).toBeVisible();
  await guest.close();
});

test('community pages fit a narrow phone with large Kiswahili text', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/community/');
  await page.goto('/');
  await page.getByRole('button', { name: 'Larger text' }).click();
  await page.getByRole('button', { name: 'Switch to Kiswahili' }).click();
  for (const path of ['/community/', '/community/groups/', '/announcements/']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', 'sw');
    await expect(page.getByRole('navigation', { name: 'Sehemu za jamii' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
});
