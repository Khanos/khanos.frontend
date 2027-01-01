import { defineMiddleware } from 'astro:middleware';
import { ownerBoundary } from './server/ownerAuth';

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await ownerBoundary(context.request, next);
  const headers = response.headers;
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', headers.get('X-Frame-Options') === 'DENY' ? 'no-referrer' : 'same-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Keep owner pages unframeable and preserve existing restrictions.
  headers.append('Content-Security-Policy', "base-uri 'none'; object-src 'none'; frame-ancestors 'self'");
  return response;
});
