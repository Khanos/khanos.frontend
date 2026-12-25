import type { APIRoute } from 'astro';
import { getBlogPage, blogCacheControl } from '../services/blog';
import { ui } from '../i18n/ui';

const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export const GET: APIRoute = async ({ site, url }) => {
  const lang = url.searchParams.get('lang') === 'es' ? 'es' : 'en';
  const base = site || new URL(url.origin);
  const feedUrl = lang === 'es' ? new URL('/rss.xml?lang=es', base).href : new URL('/rss.xml', base).href;
  const blogUrl = lang === 'es' ? new URL('/blog?lang=es', base).href : new URL('/blog', base).href;
  const meta = ui[lang].layouts.blog;

  try {
    const result = await getBlogPage(lang, 1, 25, 'publishedAt');
    const items = result.data.map((post) => {
      const link = new URL(`/blog/${post.slug}`, base).href;
      const pubDate = post.publishedAt ? new Date(post.publishedAt).toUTCString() : new Date(post.updatedAt).toUTCString();
      const categories = post.categories
        .map((category) => `<category>${escapeXml(category)}</category>`)
        .join('');
      return [
        '<item>',
        `<title>${escapeXml(post.title)}</title>`,
        `<link>${escapeXml(link)}</link>`,
        `<guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `<description>${escapeXml(post.excerpt || post.title)}</description>`,
        `<pubDate>${pubDate}</pubDate>`,
        categories,
        '</item>',
      ].join('');
    });

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
      '<channel>',
      `<title>${escapeXml(meta.title)}</title>`,
      `<link>${escapeXml(blogUrl)}</link>`,
      `<description>${escapeXml(meta.description)}</description>`,
      `<language>${lang}</language>`,
      `<atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
      items.join(''),
      '</channel>',
      '</rss>',
    ].join('');

    return new Response(xml, {
      headers: {
        'Content-Type': 'application/rss+xml; charset=utf-8',
        'Cache-Control': blogCacheControl,
      },
    });
  } catch {
    return new Response('RSS feed temporarily unavailable', {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
};
