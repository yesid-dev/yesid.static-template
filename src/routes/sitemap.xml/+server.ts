import { sitemapXml } from '#domains/seo/index.ts';
import { site, SITE_UPDATED_DATE } from '#lib/config/site.ts';
import { pages, siteMap } from '#lib/content/index.ts';
export const prerender = true;

const rows = pages.map((page) => ({ ...page, lastmod: page.published }));

export const GET = () =>
  new Response(sitemapXml({ rows, alternates: siteMap.alternates }, site, { defaultLastmod: SITE_UPDATED_DATE }), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' }
  });
