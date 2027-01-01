import assert from 'node:assert/strict';
import { blogPosts } from './blog-fixture.mjs';
import { owner, token } from './api-fixture.mjs';
import { readdir, readFile } from 'node:fs/promises';

process.env.URL_ADMIN_USERNAME = owner.username;
process.env.URL_ADMIN_PASSWORD = owner.password;
process.env.OWNER_API_TOKEN = token;
const blobSecret = 'vercel_blob_rw_fixturestore_synthetic-test-blob-secret-0000000000';
process.env.BLOB_READ_WRITE_TOKEN = blobSecret;
process.env.PUBLIC_BACKEND_API_URL = 'https://example.com/api/';
process.env.NODE_ENV = 'production';
process.env.VERCEL = '1';
process.env.VERCEL_ENV = 'production';
process.env.VERCEL_URL = 'fixture.vercel.app';
const rateLimitSecret = 'synthetic-firewall-counter-secret-000000000000';
process.env.RATE_LIMIT_SECRET = rateLimitSecret;
let adminPost = structuredClone(blogPosts[0]);
let adminCalls = 0;
let urlMode = 'normal', admissionMode = 'normal', urlCalls = 0;
const urlRecord = { _id: '012345678901234567890abc', original_url: 'https://example.com/runtime-link', short_url: 42, creation_date: '2026-01-01T00:00:00Z' };

// Exercise Vercel's built handler with Node's require(ESM) bridge disabled,
// matching the runtime loader that rejected sanitize-html's parser dependency.
// Intercept every fetch so this check never reaches a production API.
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.pathname === '/api/admission') {
    assert.equal(url.origin, 'https://example.com');
    const headers = new Headers(init.headers);
    assert.equal(headers.get('authorization'), `Bearer ${rateLimitSecret}`);
    assert.equal(headers.get('cookie'), null);
    assert.equal(headers.get('x-forwarded-for'), null);
    assert.equal(headers.get('x-real-ip'), null);
    const body = JSON.parse(init.body);
    assert.equal(body.clientIp, '192.0.2.1');
    assert.equal(body.environment, 'production');
    assert.ok(['aggregate', 'owner', 'failure', 'resolver', 'upload'].includes(body.kind));
    assert.equal(init.redirect, 'error');
    return new Response(null, { status: admissionMode === 'limited' ? 429 : admissionMode === 'missing' ? 404 : admissionMode === 'unavailable' ? 503 : 204 });
  }
  if (new Headers(init.headers).get('authorization')) {
    adminCalls++;
    assert.equal(new Headers(init.headers).get('authorization'), `Bearer ${token}`);
    assert.equal(new Headers(init.headers).get('cookie'), null);
    if (url.pathname.startsWith('/api/url')) {
      urlCalls++;
      assert.equal(new Headers(init.headers).get('x-forwarded-for'), null);
      if (urlMode === 'limited') return Response.json({ error: 'private-provider-detail' }, { status: 429, headers: { 'Retry-After': '45' } });
      if (urlMode === 'failure') return Response.json({ error: 'private-provider-detail' }, { status: 503 });
      if (urlMode === 'mismatch') return Response.json({ ...urlRecord, short_url: 43, original_url: 'https://other.example/' });
      if (url.pathname === '/api/url') return Response.json({ error: false, data: [urlRecord], pagination: { limit: 25, next: null } });
      if (url.pathname === '/api/url/create') return Response.json({ ...urlRecord, original_url: JSON.parse(init.body).original_url });
      if (url.pathname === '/api/url/delete/42' || url.pathname === '/api/url/42') return Response.json(urlRecord);
      if (url.pathname === '/api/url/0') return Response.json({ ...urlRecord, short_url: 0 });
      if (url.pathname === '/api/url/200000000000001') return Response.json({ ...urlRecord, short_url: 200000000000001 });
      return Response.json({ error: 'not-found' }, { status: 404 });
    }
    if (url.pathname === '/api/blog/admin') {
      const { content, ...summary } = adminPost;
      return Response.json({ data: [summary], pagination: { page: 1, limit: 25, total: 1, pages: 1 } });
    }
    if (url.pathname === `/api/blog/admin/${adminPost.id}`) return Response.json(adminPost);
    if (init.method === 'DELETE') return new Response(null, { status: 204 });
    if (init.method === 'POST' || init.method === 'PATCH') {
      adminPost = { ...adminPost, ...JSON.parse(init.body), updatedAt: new Date().toISOString() };
      return Response.json(adminPost);
    }
    throw new Error('Unexpected admin path');
  }
  if (url.pathname === '/api/blog') {
    const language = url.searchParams.get('language');
    const posts = blogPosts.filter(post => !language || post.language === language);
    const summaries = posts.map(({ content, ...summary }) => summary);
    const page = Number(url.searchParams.get('page') || 1);
    const limit = Number(url.searchParams.get('limit') || 25);
    return Response.json({ data: summaries.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total: posts.length, pages: Math.ceil(posts.length / limit) } });
  }
  if (url.pathname.startsWith('/api/blog/')) {
    const slug = decodeURIComponent(url.pathname.slice('/api/blog/'.length));
    const post = blogPosts.find(post => post.slug === slug);
    return Response.json(post || { error: 'Not found' }, { status: post ? 200 : 404 });
  }
  throw new Error('Unexpected external request in built runtime check');
};

const { default: handler } = await import('../.vercel/output/functions/_render.func/dist/server/entry.mjs');
const staticAsset = name => readFile(new URL(`../.vercel/output/static/${name}`, import.meta.url), 'utf8');
const site = 'https://www.epilef.app';
const locations = xml => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
const robots = await staticAsset('robots.txt');
assert.match(robots, /Sitemap: https:\/\/www\.epilef\.app\/sitemap-index\.xml/);
assert.match(robots, /Disallow: \/admin\//);
assert.match(robots, /Disallow: \/api\//);
assert.deepEqual(new Set(locations(await staticAsset('sitemap-index.xml'))),
  new Set([`${site}/sitemap-0.xml`, `${site}/blog-sitemap.xml`]));
const publicPages = locations(await staticAsset('sitemap-0.xml'));
assert.ok(publicPages.includes(`${site}/?lang=es`));
assert.ok(publicPages.includes(`${site}/blog?lang=es`));
for (const location of publicPages) {
  const url = new URL(location);
  assert.equal(url.origin, site);
  assert.ok(url.pathname === '/' || !url.pathname.endsWith('/'));
  assert.doesNotMatch(url.pathname, /^\/(?:admin\/blog|url|mercadoEpi)(?:\/|$)/);
}
const archive = await handler.fetch(new Request(`${site}/blog/?lang=es`));
assert.equal(archive.status, 200);
assert.match(archive.headers.get('content-security-policy'), /object-src 'none'/);
assert.equal(archive.headers.get('x-content-type-options'), 'nosniff');
assert.equal(archive.headers.get('referrer-policy'), 'same-origin');
assert.match(archive.headers.get('permissions-policy'), /camera=\(\)/);
assert.ok((await archive.text()).includes(`<link rel="canonical" href="${site}/blog?lang=es">`));
for (const language of ['en', 'es']) {
  const slug = `${language}/6-state-of-devs-2026-ai-workflow`;
  const response = await handler.fetch(new Request(`https://epilef.app/blog/${slug}`));
  assert.equal(response.status, 200, 'Built article must render without a fallback redirect');
  const html = await response.text();
  assert.ok(html.includes('<vercel-analytics'));
  assert.ok(html.includes(`<title>${language === 'es' ? 'Artículo' : 'Article'} 6 | khanos_</title>`));
  assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(!html.includes('Your App Name'));
  assert.ok(html.includes('data-chart="code"'));
  assert.ok(html.includes('width:50%') || html.includes('width: 50%'));
  assert.ok(!html.includes('window.__blogAttack'));
  assert.ok(!html.includes('javascript:alert'));
}
const sitemap = await handler.fetch(new Request('https://epilef.app/blog-sitemap.xml'));
assert.equal(sitemap.status, 200);
const articles = locations(await sitemap.text());
assert.equal(articles.length, 12);
assert.ok(articles.every(url => url.startsWith(`${site}/blog/`)));
const rss = await handler.fetch(new Request('https://www.epilef.app/rss.xml'));
assert.equal(rss.status, 200);
assert.match(rss.headers.get('content-type') || '', /application\/rss\+xml/);
const rssBody = await rss.text();
assert.ok(rssBody.includes('<rss version="2.0"'));
assert.ok(rssBody.includes(`${site}/blog/en/6-state-of-devs-2026-ai-workflow`));
const spanishFeed = await handler.fetch(new Request('https://www.epilef.app/rss.xml?lang=es'));
assert.equal(spanishFeed.status, 200);
const spanishXml = await spanishFeed.text();
assert.ok(spanishXml.includes(`${site}/blog/es/6-state-of-devs-2026-ai-workflow`));
assert.ok(!spanishXml.includes(`${site}/blog/en/`));
const svgPage = await handler.fetch(new Request('https://www.epilef.app/svgToComponent'));
assert.equal(svgPage.status, 200);
const svgHtml = await svgPage.text();
assert.ok(svgHtml.includes('<title>SVG to Component Converter | khanos_</title>'));
const mercadoPage = await handler.fetch(new Request('https://www.epilef.app/mercadoEpi'));
assert.equal(mercadoPage.status, 200);
assert.ok((await mercadoPage.text()).includes('name="robots" content="noindex, nofollow"'));
const outsideArchive = await handler.fetch(new Request('https://www.epilef.app/blog?page=999'));
assert.equal(outsideArchive.status, 404);
const missing = await handler.fetch(new Request('https://epilef.app/blog/en/missing'));
assert.equal(missing.status, 404);
console.log('Built Vercel runtime: bilingual articles, sanitizer, charts, sitemap and 404 passed.');

const authorization = `Basic ${Buffer.from(`${owner.username}:${owner.password}`).toString('base64')}`;
const adminRequest = (path, method = 'GET', body) => new Request(`https://epilef.app${path}`, {
  method, headers: { authorization, Origin: 'https://epilef.app', 'Content-Type': 'application/json', 'x-real-ip': '192.0.2.1' },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
const callsBefore = adminCalls;
for (const path of ['/admin/blog', '/admin/blog/new', `/admin/blog/${adminPost.id}`, '/api/blog-admin', '/api/blog-admin/preview', '/api/blog-admin/upload']) {
  const denied = await handler.fetch(new Request(`https://epilef.app${path}`, { headers: { 'x-real-ip': '192.0.2.1' } }));
  assert.equal(denied.status, 401);
  assert.equal(denied.headers.get('cache-control'), 'no-store');
}
assert.equal(adminCalls, callsBefore);
for (const path of ['/admin/blog', '/admin/blog/new', `/admin/blog/${adminPost.id}`, '/api/blog-admin', `/api/blog-admin/${adminPost.id}`]) {
  const response = await handler.fetch(adminRequest(path));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.text();
  assert.ok(!body.includes(token));
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.doesNotMatch(body, /<vercel-analytics|_vercel\/insights\/script\.js/);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
}
const codePreview = await handler.fetch(adminRequest('/api/blog-admin/preview', 'POST', { content: '```javascript\nconst value = "<script>";\n```' }));
assert.equal(codePreview.status, 200);
const codeHtml = (await codePreview.json()).html;
assert.ok(codeHtml.includes('hljs-keyword'));
assert.ok(codeHtml.includes('&lt;script&gt;'));
assert.ok(!codeHtml.includes('<script>'));
const input = { title: 'Runtime post', slug: 'en/runtime-post', language: 'en', coverImage: 'https://example.com/cover.jpg', content: '# Runtime preview', categories: [], author: 'Fixture', anonymous: false, excerpt: '', status: 'draft' };
for (const [method, path, body] of [
  ['POST', '/api/blog-admin', input],
  ['PATCH', `/api/blog-admin/${adminPost.id}`, { ...input, status: 'published' }],
  ['PATCH', `/api/blog-admin/${adminPost.id}`, { ...input, status: 'published', publishedAt: '2099-01-01T00:00:00.000Z' }],
]) {
  const response = await handler.fetch(adminRequest(path, method, body));
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.status, body.status);
  if (body.publishedAt) assert.equal(saved.publishedAt, body.publishedAt);
}
const preview = await handler.fetch(adminRequest('/api/blog-admin/preview', 'POST', { content: '# Preview\n\n<script>window.attack=1</script>' }));
assert.equal(preview.status, 200);
assert.equal((await preview.json()).html, '<h1>Preview</h1>\n');
const uploadPath = 'blog/2026/10/01234567-89ab-4cde-8012-3456789abcde-diagram.webp';
const uploadBody = { type: 'blob.generate-client-token', payload: { pathname: uploadPath, multipart: false, clientPayload: JSON.stringify({ type: 'image/webp', size: 1024 }) } };
const uploadAuthorization = await handler.fetch(adminRequest('/api/blog-admin/upload', 'POST', uploadBody));
assert.equal(uploadAuthorization.status, 200);
const clientAuthorization = await uploadAuthorization.json();
assert.ok(!JSON.stringify(clientAuthorization).includes(blobSecret));
const payload = JSON.parse(Buffer.from(Buffer.from(clientAuthorization.clientToken.split('_')[4], 'base64').toString().split('.')[1], 'base64').toString());
assert.equal(payload.pathname, uploadPath);
assert.deepEqual(payload.allowedContentTypes, ['image/webp']);
assert.equal(payload.maximumSizeInBytes, 1024);
assert.equal(payload.addRandomSuffix, true);
assert.equal(payload.allowOverwrite, false);
assert.equal(payload.onUploadCompleted, undefined);
const imagePreview = await handler.fetch(adminRequest('/api/blog-admin/preview', 'POST', { content: `![Diagram](https://fixturestore.public.blob.vercel-storage.com/${uploadPath})` }));
assert.ok((await imagePreview.json()).html.includes(`src="https://fixturestore.public.blob.vercel-storage.com/${uploadPath}"`));
assert.equal((await handler.fetch(adminRequest(`/api/blog-admin/${adminPost.id}`, 'DELETE'))).status, 200);
const publicUrlRequest = path => new Request(`https://epilef.app${path}`, { headers: { 'x-real-ip': '192.0.2.1', 'x-forwarded-for': '198.51.100.99', host: 'attacker.example', cookie: 'synthetic-private=fixture' } });
for (const path of ['/0042', '/0000', '/200000000000001']) {
  const response = await handler.fetch(publicUrlRequest(path));
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), urlRecord.original_url);
  assert.equal(response.headers.get('cache-control'), 'no-store');
}
for (const path of ['/9999', '/missing-page']) {
  const response = await handler.fetch(publicUrlRequest(path));
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('location'), null);
}
for (const path of ['/url', '/url/', '/%75rl', '/api/url-admin', '/api/url-admin/create', '/api/url-admin/delete/0042']) {
  const before = urlCalls;
  const response = await handler.fetch(publicUrlRequest(path));
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(urlCalls, before);
}
for (const path of ['/url', '/api/url-admin']) assert.equal((await handler.fetch(adminRequest(path))).status, 200);
const exactOriginal = 'https://example.com/é?q=Raw%2f#A';
const created = await handler.fetch(adminRequest('/api/url-admin/create', 'POST', { original_url: exactOriginal }));
assert.equal(created.status, 200);
assert.equal((await created.json()).original_url, exactOriginal);
assert.equal((await handler.fetch(adminRequest('/api/url-admin/delete/0042', 'DELETE'))).status, 200);
urlMode = 'mismatch';
for (const request of [publicUrlRequest('/0042'), adminRequest('/api/url-admin/create', 'POST', { original_url: exactOriginal }), adminRequest('/api/url-admin/delete/0042', 'DELETE')]) {
  const response = await handler.fetch(request);
  assert.equal(response.status, 502);
  assert.equal(response.headers.get('location'), null);
}
for (const [mode, status, retry] of [['limited', 429, '45'], ['failure', 503, null]]) {
  urlMode = mode;
  for (const request of [publicUrlRequest('/0042'), adminRequest('/api/url-admin')]) {
    const response = await handler.fetch(request);
    assert.equal(response.status, status);
    assert.equal(response.headers.get('retry-after'), retry);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.ok(!(await response.text()).includes('private-provider-detail'));
  }
}
urlMode = 'normal';
for (const [mode, status] of [['limited', 429], ['missing', 503], ['unavailable', 503]]) {
  admissionMode = mode;
  const before = urlCalls;
  for (const request of [publicUrlRequest('/0042'), adminRequest('/api/url-admin')]) {
    const response = await handler.fetch(request);
    assert.equal(response.status, status);
    assert.equal(response.headers.get('retry-after'), null);
  }
  assert.equal(urlCalls, before, 'Admission denial must not call URL operations');
}
admissionMode = 'normal';
const savedToken = process.env.OWNER_API_TOKEN;
delete process.env.OWNER_API_TOKEN;
assert.equal((await handler.fetch(publicUrlRequest('/0042'))).status, 503);
process.env.OWNER_API_TOKEN = savedToken;
delete process.env.RATE_LIMIT_SECRET;
const beforeMissingRateSecret = urlCalls;
assert.equal((await handler.fetch(publicUrlRequest('/0042'))).status, 503);
assert.equal((await handler.fetch(adminRequest('/api/url-admin'))).status, 503);
assert.equal(urlCalls, beforeMissingRateSecret);
process.env.RATE_LIMIT_SECRET = rateLimitSecret;
console.log('Built Vercel runtime: numeric public bearer relay, URL owner routes, identity binding, 429/503, Redis admission fail-closed and no upstream calls on denial passed.');
async function scanClient(directory) {
  let files = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) files += await scanClient(path);
    else if (/\.(?:js|mjs|html|map)$/.test(entry.name)) {
      const text = await readFile(path, 'utf8');
      // The official client SDK contains the generic BLOB_READ_WRITE_TOKEN name
      // in shared fallback/error code. Test actual secret sentinels and server
      // signing/auth modules, rather than misclassifying SDK reference text.
      for (const secret of [token, owner.password, blobSecret, rateLimitSecret, 'RATE_LIMIT_SECRET', 'OWNER_API_TOKEN', 'URL_ADMIN_PASSWORD', 'generateClientTokenFromReadWriteToken', 'node:crypto', 'node:net', 'vercel/rate-limit-api', 'OWNER_AGGREGATE_RATE_LIMIT_ID', 'SHORT_URL_RATE_LIMIT_ID']) assert.ok(!text.includes(secret), `Private server value/module leaked into ${path}`);
      files++;
    }
  }
  return files;
}
const files = await scanClient('.vercel/output/static');
assert.ok(files > 0);
console.log(`Built Vercel runtime: protected admin pages, CRUD, schedule, sanitized preview and ${files} client assets checked for secret leaks.`);
