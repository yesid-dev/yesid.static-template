import { sitemapXml } from '#domains/seo/index.ts';
import { site, SITE_UPDATED_DATE } from '#lib/config/site.ts';
import { catalog, siteMap } from '#lib/content/index.ts';
export const prerender = true;

const lastmodById: Record<string, string> = {};
for (const entry of catalog.entries) {
  if (entry.collection === 'posts' && 'date' in entry.content && typeof entry.content.date === 'string') {
    const existing = lastmodById[entry.id];
    if (!existing || entry.content.date > existing) {
      lastmodById[entry.id] = entry.content.date;
    }
  }
}

export const GET = () =>
  new Response(sitemapXml(siteMap, site, { lastmodById, defaultLastmod: SITE_UPDATED_DATE }), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' }
  });
