import { robotsTxt } from '#domains/seo/index.ts';
import { site } from '#lib/config/site.ts';
export const prerender = true;
// /admin/ stays crawlable: it says noindex itself, and a blocked page's noindex can't be read.
export const GET = () =>
  new Response(
    robotsTxt({
      origin: site.origin,
      llmsUrl: new URL('/llms.txt', site.origin).href
    }),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
  );
