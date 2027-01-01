import { expect, test } from '@playwright/test';

const fixtureOrigin = 'http://127.0.0.1:4337';
const owner = { username: 'fixture-owner', password: 'synthetic-browser-owner-password-00000' };
test.beforeEach(async ({ request }) => { await request.get(`${fixtureOrigin}/__reset`); });

test('anonymous callers cannot reach the owner page or relay backend administration', async ({ request }) => {
  for (const path of ['/url', '/url/', '/api/url-admin', '/api/url-admin/delete/0042']) {
    const response = await request.get(path);
    expect(response.status()).toBe(401);
    expect(response.headers()['www-authenticate']).toMatch(/^Basic/);
    expect(response.headers()['cache-control']).toBe('no-store');
  }
  const before = await (await request.get(`${fixtureOrigin}/__stats`)).json();
  expect((await request.post('/api/url-admin/create', { data: { original_url: 'https://example.com/anonymous' } })).status()).toBe(401);
  expect((await (await request.get(`${fixtureOrigin}/__stats`)).json()).calls).toBe(before.calls);
});

test('owner mutations require a same-origin request and validate bodies', async ({ playwright }) => {
  const request = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:4335', httpCredentials: { ...owner, send: 'always' } });
  expect((await request.post('/api/url-admin/create', { data: { original_url: 'https://example.com' } })).status()).toBe(403);
  expect((await request.delete('/api/url-admin/delete/42', { headers: { Origin: 'https://other.example' } })).status()).toBe(403);
  expect((await request.post('/api/url-admin/create', { headers: { Origin: 'http://127.0.0.1:4335', 'Content-Type': 'application/json' }, data: '{' })).status()).toBe(400);
  await request.dispose();
});

test('direct owner administration remains a fresh private document without tracking', async ({ browser }) => {
  const context = await browser.newContext({ httpCredentials: owner });
  const page = await context.newPage();
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto('/?lang=en');
  await page.evaluate(() => { (window as any).__publicPageMarker = true; });
  // Public portfolio cards now showcase the app; owners use the private URL directly.
  await expect(page.locator('#lab a[href="/url?lang=en"]')).toHaveCount(0);
  await page.goto('/url?lang=en');
  await expect(page.locator('tbody tr')).toHaveCount(25);
  expect(await page.evaluate(() => (window as any).__publicPageMarker)).toBeUndefined();
  await expect(page.locator('html')).toHaveAttribute('data-owner-page', 'true');
  expect(await page.content()).not.toContain('googletagmanager.com/ns.html');
  await context.close();
});

for (const lang of ['en', 'es']) {
  test(`owner lists all pages, creates, copies and deletes mappings (${lang})`, async ({ browser }) => {
    const context = await browser.newContext({ httpCredentials: owner, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await context.newPage();
    const errors: string[] = [];
    const trackerRequests: string[] = [];
    page.on('pageerror', () => errors.push('pageerror'));
    page.on('request', request => { if (new URL(request.url()).hostname.includes('googletagmanager')) trackerRequests.push('tracker'); });
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto(`/url?lang=${lang}`);
    await expect(page.locator('tbody tr')).toHaveCount(25);
    expect(trackerRequests).toEqual([]);
    await expect(page.locator('html')).toHaveAttribute('data-owner-page', 'true');
    await page.getByRole('button', { name: lang === 'en' ? 'Load more' : 'Cargar más', exact: true }).click();
    await expect(page.locator('tbody tr')).toHaveCount(32);
    await expect(page.getByRole('button', { name: lang === 'en' ? 'Load more' : 'Cargar más' })).toHaveCount(0);
    await page.locator('#search').fill('https://example.com/created-in-browser');
    await page.getByRole('button', { name: lang === 'en' ? 'Shorten' : 'Acortar', exact: true }).click();
    const row = page.locator('tbody tr').filter({ hasText: 'https://example.com/created-in-browser' });
    await expect(row).toHaveCount(1);
    await row.getByRole('button', { name: lang === 'en' ? 'Copy' : 'Copiar', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^https:\/\/epilef.app\/\d{15}$/);
    await row.getByRole('button', { name: lang === 'en' ? 'Delete' : 'Eliminar', exact: true }).click();
    await expect(row).toHaveCount(0);
    expect(errors).toEqual([]);
    await context.close();
  });

  test(`backend errors leave the owner UI usable (${lang})`, async ({ browser, request }) => {
    await request.get(`${fixtureOrigin}/__mode?value=db-failure`);
    const context = await browser.newContext({ httpCredentials: owner });
    const page = await context.newPage();
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto(`/url?lang=${lang}`);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.locator('#search')).toBeEnabled();
    await request.get(`${fixtureOrigin}/__mode?value=normal`);
    await page.getByRole('button', { name: lang === 'en' ? 'Retry' : 'Reintentar' }).click();
    await expect(page.locator('tbody tr')).toHaveCount(25);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await context.close();
  });

  test(`owner throttling preserves input, disables manual retries briefly and never polls (${lang})`, async ({ browser, request }) => {
    const context = await browser.newContext({ httpCredentials: owner });
    const page = await context.newPage();
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto(`/url?lang=${lang}`);
    await expect(page.locator('tbody tr')).toHaveCount(25);
    await page.clock.install();
    const input = 'https://example.com/throttled-owner-create';
    await page.locator('#search').fill(input);
    let ownerCalls = 0;
    page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api/url-admin')) ownerCalls++; });
    await request.get(`${fixtureOrigin}/__mode?value=url-rate-limit`);
    await page.getByRole('button', { name: lang === 'en' ? 'Shorten' : 'Acortar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText(lang === 'en' ? 'Try again in 2 seconds.' : 'Inténtalo de nuevo en 2 segundos.');
    await expect(page.locator('#search')).toHaveValue(input);
    await expect(page.locator('#search')).toBeDisabled();
    await expect(page.getByRole('button', { name: lang === 'en' ? 'Retry' : 'Reintentar', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: lang === 'en' ? 'Delete' : 'Eliminar', exact: true }).first()).toBeDisabled();
    await request.get(`${fixtureOrigin}/__mode?value=normal`);
    await page.clock.runFor(2001);
    await expect(page.locator('#search')).toBeEnabled();
    expect(ownerCalls).toBe(1);
    await page.getByRole('button', { name: lang === 'en' ? 'Shorten' : 'Acortar', exact: true }).click();
    await expect(page.locator('tbody tr').filter({ hasText: input })).toHaveCount(1);
    expect(ownerCalls).toBe(2);
    await context.close();
  });

  test(`uncertain delete reconciles once without deleting an unrelated row (${lang})`, async ({ browser, request }) => {
    const context = await browser.newContext({ httpCredentials: owner });
    const page = await context.newPage();
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto(`/url?lang=${lang}`);
    await expect(page.locator('tbody tr')).toHaveCount(25);
    let deletes = 0, refreshes = 0;
    page.on('request', request => {
      if (request.method() === 'DELETE') deletes++;
      if (new URL(request.url()).pathname === '/api/url-admin') refreshes++;
    });
    await request.get(`${fixtureOrigin}/__mode?value=url-mismatch`);
    await page.locator('tbody tr').filter({ hasText: 'https://example.com/fixture-0' }).getByRole('button', { name: lang === 'en' ? 'Delete' : 'Eliminar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText(lang === 'en' ? 'could not be confirmed' : 'No se pudo confirmar');
    await expect(page.locator('tbody tr').filter({ hasText: 'https://example.com/fixture-0' })).toHaveCount(0);
    await expect(page.locator('tbody tr').filter({ hasText: 'https://example.com/fixture-1' }).first()).toBeVisible();
    expect(deletes).toBe(1);
    expect(refreshes).toBe(1);
    await context.close();
  });

  test(`GitHub clears stale results, encodes literal text and displays failures (${lang})`, async ({ page }) => {
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto(`/github?lang=${lang}`);
    await expect(page.locator('h3')).toContainText('Fixture Author');
    const search = async (word: string) => { await page.locator('#search').fill(word); await page.locator('#search').press('Enter'); };
    await search('nomatches');
    await expect(page.locator('h3')).toHaveCount(0);
    await expect(page.getByRole('status')).toContainText(lang === 'en' ? 'No commits found.' : 'No se encontraron commits.');
    await search('fix[parser]/?bug#');
    await expect(page.locator('h3')).toHaveCount(1);
    await expect(page.locator('main')).toContainText('Fixture result fix[parser]/?bug#');
    await search('limited');
    await expect(page.getByRole('alert')).toContainText(lang === 'en' ? 'GitHub rate limit' : 'límite de peticiones');
    await search('upstreamfail');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.locator('h3')).toHaveCount(0);
    await search('htmltest');
    await expect(page.locator('main')).toContainText('<img data-attack="yes" src=x onerror=alert(1)> htmltest');
    await expect(page.locator('[data-attack]')).toHaveCount(0);
  });
}

test('an uncertain write respects a throttled reconciliation read without repeating either request', async ({ browser, request }) => {
  const context = await browser.newContext({ httpCredentials: owner });
  const page = await context.newPage();
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto('/url?lang=en');
  await expect(page.locator('tbody tr')).toHaveCount(25);
  await page.clock.install();
  let ownerCalls = 0;
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api/url-admin')) ownerCalls++; });
  await request.get(`${fixtureOrigin}/__mode?value=url-mismatch-list-rate-limit`);
  await page.locator('tbody tr').filter({ hasText: 'https://example.com/fixture-0' }).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('could not be confirmed');
  await expect(page.getByRole('alert')).toContainText('Try again in 2 seconds.');
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeDisabled();
  await page.clock.runFor(2001);
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeEnabled();
  expect(ownerCalls).toBe(2);
  await context.close();
});

test('public short links support padded legacy and large codes with truthful missing/dependency outcomes', async ({ request }) => {
  for (const [code, destination] of [['0042', 'fixture-0'], ['9376', 'fixture-1'], ['200000000000001', 'fixture-2']]) {
    const response = await request.get(`/${code}`, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toBe(`https://example.com/${destination}`);
    expect(response.headers()['cache-control']).toBe('no-store');
  }
  for (const path of ['/9999', '/9007199254740992', '/missing-page']) {
    const missing = await request.get(path, { maxRedirects: 0 });
    expect(missing.status()).toBe(404);
    expect(missing.headers().location).toBeUndefined();
  }
  await request.get(`${fixtureOrigin}/__mode?value=db-failure`);
  const unavailable = await request.get('/9376', { maxRedirects: 0 });
  expect(unavailable.status()).toBe(503);
  expect(unavailable.headers()['cache-control']).toBe('no-store');
  expect(unavailable.headers()['retry-after']).toBeUndefined();
  await request.get(`${fixtureOrigin}/__mode?value=url-rate-limit`);
  const limited = await request.get('/0042', { maxRedirects: 0 });
  expect(limited.status()).toBe(429);
  expect(limited.headers()['retry-after']).toBe('2');
  expect(limited.headers()['cache-control']).toBe('no-store');
  await request.get(`${fixtureOrigin}/__mode?value=url-mismatch`);
  const mismatch = await request.get('/0042', { maxRedirects: 0 });
  expect(mismatch.status()).toBe(502);
  expect(mismatch.headers().location).toBeUndefined();
});

test('GitHub reuses results only within the client cache lifetime', async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.clock.install();
  let requests = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/github/getCommits/cheese') requests++;
  });
  await page.goto('/github?lang=en');
  await expect(page.locator('main')).toContainText('Fixture result cheese');
  for (const expected of [1, 2]) {
    const input = page.locator('#search');
    await input.fill('nomatches');
    await input.press('Enter');
    await expect(page.getByRole('status')).toContainText('No commits found.');
    if (expected === 2) await page.clock.fastForward(61_000);
    await input.fill('cheese');
    await input.press('Enter');
    await expect(page.locator('main')).toContainText('Fixture result cheese');
    expect(requests).toBe(expected);
  }
});
