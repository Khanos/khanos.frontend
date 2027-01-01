import { afterEach, expect, it, vi } from 'vitest';
import { getBlogPage, getBlogPost, isBlogPage, isBlogPost, blogAsset } from '../../src/services/blog';
import { renderBlog } from '../../src/utils/blog-render';
import { blogPosts } from '../blog-fixture.mjs';
const post = blogPosts[0];
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it('fetches summaries with language and pagination, and URL-encodes the complete language-prefixed slug', async () => {
  const { content, ...summary } = post;
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: [summary], pagination: { page: 1, limit: 3, total: 1, pages: 1 } })).mockResolvedValueOnce(Response.json(post));
  vi.stubGlobal('fetch', fetch);
  await getBlogPage('en', 1, 3, 'publishedAt');
  expect(fetch.mock.calls[0][0].searchParams.get('language')).toBe('en');
  expect(fetch.mock.calls[0][0].searchParams.get('limit')).toBe('3');
  await getBlogPost(post.slug);
  expect(fetch.mock.calls[1][0].pathname).toBe('/api/blog/en%2F1-reality-of-job-seeking');
  for (const [, options] of fetch.mock.calls) {
    expect(options.credentials).toBe('omit');
    expect(new Headers(options.headers).has('authorization')).toBe(false);
  }
});
it.each([404, 503])('preserves HTTP %s errors for truthful page responses', async status => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status })));
  await expect(getBlogPost(post.slug)).rejects.toMatchObject({ status });
});
it('rejects malformed contracts, drafts, invalid dates and mixed-language slugs', async () => {
  for (const value of [{}, null, { ...post, status: 'draft' }, { ...post, publishedAt: 'invalid' }, { ...post, language: 'es' }, { ...post, content: 1 }]) expect(isBlogPost(value)).toBe(false);
  expect(isBlogPage({ data: [post], pagination: { page: 0, limit: 3, total: 1, pages: 1 } })).toBe(false);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ data: [] })));
  await expect(getBlogPage('en')).rejects.toMatchObject({ status: 502 });
});
it('renders Markdown, tables and details while preventing HTML, URL and CSS injection', () => {
  const html = renderBlog('# Heading\n\n**Bold** [Bad](javascript:alert(1))\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n<details><summary>Sources</summary>Safe</details>\n\n<script>alert(1)</script><iframe src="https://evil.example"></iframe><svg onload="alert(1)"></svg><img src="javascript:alert(1)" onerror="alert(1)"><span style="background:url(javascript:alert(1));position:fixed;width:50%">safe</span>');
  expect(html).toContain('<h1>Heading</h1>');
  expect(html).toContain('<strong>Bold</strong>');
  expect(html).toContain('<table tabindex="0">');
  expect(html).toContain('<details><summary>Sources</summary>Safe</details>');
  expect(html).not.toMatch(/<script|<iframe|<svg|onerror|(?:href|src)="javascript:|position:|background:/);
});
it('retains chart markup, percentage bars, keyboard access and escaped labels', () => {
  const html = renderBlog(blogPosts[5].content);
  expect(html).toContain('data-chart="code"');
  expect(html).toContain('id="survey-code-title"');
  expect(html).toContain('width:50%');
  expect(html).toContain('tabindex="0"');
  expect(html).not.toContain('<script');
  expect(renderBlog('<h3 id="location">Title</h3>')).not.toContain('id=');
});
it('resolves backend asset URLs and blocks unsafe image sources', () => {
  expect(blogAsset('/blog-assets/images/test.jpg')).toBe('https://khanos-backend.vercel.app/blog-assets/images/test.jpg');
  expect(blogAsset('https://example.com/cover.jpg')).toBe('https://example.com/cover.jpg');
  expect(blogAsset('javascript:alert(1)')).toBe('');
  expect(renderBlog('![Cover](/blog-assets/images/test.jpg)')).toContain('https://khanos-backend.vercel.app/blog-assets/images/test.jpg');
  expect(renderBlog('<img src="http://external.example/a.jpg">')).not.toContain('external.example');
});

it('keeps the article title as the only H1 and renders safe, highlighted code with keyboard scrolling', () => {
  const content = '# Intro\n\n## Section\n\n### Detail\n\n<h1>HTML heading</h1>\n\n```javascript\nconst value = "<script>bad()</script>";\n```\n\n```unknown-language\n<img onerror=alert(1)>\n```';
  const html = renderBlog(content, { article: true });
  expect(html).not.toContain('<h1');
  expect(html).toContain('<h2>Intro</h2>');
  expect(html).toContain('<h2>HTML heading</h2>');
  expect(html).toContain('hljs-keyword');
  expect(html).toContain('tabindex="0"');
  expect(html).toContain('&lt;script&gt;');
  expect(html).not.toMatch(/<script|<img|style=/);
  expect(renderBlog('# Preview')).toContain('<h1>Preview</h1>');
});
it.each(['es', 'en'])('renders a single trusted %s fire lab outside code', lang => {
  const marker = '[[fire-lab:' + lang + ']]';
  const html = renderBlog(['`' + marker + '`', marker, marker, '<fire-lab onclick="bad()"></fire-lab>'].join('\n\n'));
  expect(html).toContain('<code>' + marker + '</code>');
  expect(html.match(/<fire-lab[^>]*>/g)).toEqual(['<fire-lab lang="' + lang + '">']);
  expect(html).not.toContain('onclick');
});

it('coalesces overlapping public reads only and releases failed requests', async () => {
  const fetch = vi.fn().mockImplementation(async () => Response.json(post));
  vi.stubGlobal('fetch', fetch);
  await Promise.all(Array.from({ length: 10 }, () => getBlogPost(post.slug)));
  expect(fetch).toHaveBeenCalledTimes(1);
  fetch.mockResolvedValueOnce(Response.json({}, { status: 503 }));
  await expect(getBlogPost(post.slug)).rejects.toMatchObject({ status: 503 });
  await expect(getBlogPost(post.slug)).resolves.toEqual(post);
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('separates language, page and sort, and rejects foreign or scheduled posts', async () => {
  const fetch = vi.fn().mockImplementation(async (url: URL) => Response.json({
    data: [], pagination: { page: Number(url.searchParams.get('page')), limit: 25, total: 0, pages: 0 },
  }));
  vi.stubGlobal('fetch', fetch);
  await Promise.all([getBlogPage('es'), getBlogPage('en'), getBlogPage('en', 2), getBlogPage('en', 1, 25, 'publishedAt')]);
  expect(fetch).toHaveBeenCalledTimes(4);
  for (const invalid of [blogPosts[1], { ...post, publishedAt: '2999-01-01T00:00:00Z' }, { ...post, content: 'a'.repeat(524288) }]) {
    fetch.mockResolvedValueOnce(Response.json(invalid));
    await expect(getBlogPost(post.slug)).rejects.toMatchObject({ status: 502 });
  }
  await expect(getBlogPost('en/' + 'a'.repeat(198))).rejects.toMatchObject({ status: 404 });
  expect(fetch).toHaveBeenCalledTimes(7);
});

it('stops sitemap fan-out before returning a partial index', async () => {
  const { GET } = await import('../../src/pages/blog-sitemap.xml');
  const fetch = vi.fn().mockResolvedValue(Response.json({
    data: [], pagination: { page: 1, limit: 100, total: 1001, pages: 11 },
  }));
  vi.stubGlobal('fetch', fetch);
  const response = await GET({ url: new URL('https://example.com/blog-sitemap.xml') } as Parameters<typeof GET>[0]);
  expect(response.status).toBe(503);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('bounds concurrent distinct articles without charging duplicate reads', async () => {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const fetch = vi.fn(async (url: URL) => {
    await wait;
    return Response.json({ ...post, slug: decodeURIComponent(url.pathname.split('/').pop()!) });
  });
  vi.stubGlobal('fetch', fetch);
  const pending = Array.from({ length: 16 }, (_, i) => getBlogPost('en/test-' + i));
  pending.push(getBlogPost('en/test-0'));
  await expect(getBlogPost('en/excess')).rejects.toMatchObject({ status: 503 });
  expect(fetch).toHaveBeenCalledTimes(16);
  release();
  await Promise.all(pending);
  await expect(getBlogPost('en/recovered')).resolves.toMatchObject({ slug: 'en/recovered' });
});
