import { escapeXml } from './escape.ts';
import type { SeoSiteSettings, SitemapInput } from './types.ts';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;

function formatLastmod(lastmod?: string): string {
  if (!lastmod) return '';
  const clean = lastmod.trim();
  if (!ISO_DATE_RE.test(clean)) return '';
  return `<lastmod>${escapeXml(clean)}</lastmod>`;
}

/** Generates a multilingual XML sitemap excluding noindex routes, with reciprocal hreflang and x-default. */
export function sitemapXml(
  map: SitemapInput,
  settings: Pick<SeoSiteSettings, 'defaultLanguage'>,
  options: { readonly lastmodById?: Readonly<Record<string, string>>; readonly defaultLastmod?: string } = {}
): string {
  const indexableRows = map.rows.filter((row) => !row.noindex);
  const entries = indexableRows.map((row) => {
    const alternates = map.alternates(row.id).filter((alt) => !alt.noindex);
    const links = alternates.map(
      (alt) => `<xhtml:link rel="alternate" hreflang="${escapeXml(alt.language)}" href="${escapeXml(alt.url)}"/>`
    );
    const fallback = alternates.find((alt) => alt.language === settings.defaultLanguage);
    const xDefault = fallback ? `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(fallback.url)}"/>` : '';
    const lastmod = formatLastmod(row.lastmod ?? options.lastmodById?.[row.id] ?? options.defaultLastmod);
    return `<url><loc>${escapeXml(row.url)}</loc>${lastmod}${links.join('')}${xDefault}</url>`;
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
    entries.join('') +
    '</urlset>'
  );
}
