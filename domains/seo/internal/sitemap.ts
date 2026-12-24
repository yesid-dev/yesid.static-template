import { escapeXml } from './escape.ts';
import type { SeoPage, SeoSettings } from './types.ts';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;

/** Every indexable page with its languages. A page without a date of its own states none, because a wrong one is worse. */
export function sitemapXml(pages: readonly SeoPage[], { defaultLanguage }: SeoSettings): string {
  const link = (language: string, url: string) => `<xhtml:link rel="alternate" hreflang="${escapeXml(language)}" href="${escapeXml(url)}"/>`;
  const entries = pages.filter(({ noindex }) => !noindex).map(({ url, published, alternates }) => {
    const date = published?.trim();
    const fallback = alternates.find(({ language }) => language === defaultLanguage);
    return [
      `<url><loc>${escapeXml(url)}</loc>`,
      date && ISO_DATE.test(date) ? `<lastmod>${date}</lastmod>` : '',
      ...alternates.map((alternate) => link(alternate.language, alternate.url)),
      fallback ? link('x-default', fallback.url) : '',
      '</url>'
    ].join('');
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
    entries.join('') +
    '</urlset>'
  );
}
