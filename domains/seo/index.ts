import { pageHead } from './internal/head.ts';
import { llmsFullText, llmsText } from './internal/llms.ts';
import { webManifest } from './internal/manifest.ts';
import { robotsTxt } from './internal/robots.ts';
import { sitemapXml } from './internal/sitemap.ts';
import type { HiddenPage, SeoPage, SeoSettings } from './internal/types.ts';

export type { PageHead, SeoPage, SeoSettings } from './internal/types.ts';

/** Everything a site tells search engines, link previews and AI readers, from its settings and its pages. */
export function createSeo(settings: SeoSettings, pages: readonly SeoPage[]) {
  const descriptionAt = (url: string | undefined) => pages.find((page) => page.url === url)?.description;
  const summary = descriptionAt(new URL('/', settings.origin).href);
  return {
    head: (page: SeoPage | HiddenPage) => pageHead(page, settings, 'trail' in page ? descriptionAt(page.trail[0]?.url) : undefined),
    sitemap: () => sitemapXml(pages, settings),
    robots: () => robotsTxt(settings),
    llms: () => llmsText(pages, settings, summary),
    llmsFull: () => llmsFullText(pages, settings, summary),
    manifest: () => webManifest(settings, summary)
  };
}
