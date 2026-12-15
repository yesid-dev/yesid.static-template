import { llmsText, type LlmsPage } from '#domains/seo/index.ts';
import { site } from '#lib/config/site.ts';
import type { FixedPageId } from '#lib/content/contract.ts';
import { catalog, content, siteMap } from '#lib/content/index.ts';
export const prerender = true;

const primaryPages: LlmsPage[] = [];
const optionalPages: LlmsPage[] = [];

for (const row of siteMap.rows) {
  if (row.noindex) continue;
  const { title, description } = catalog.find(row.id, row.language)?.metadata ?? content[row.language].pages[row.id as FixedPageId];
  const item: LlmsPage = { language: row.language, title, description, url: row.url };
  if (row.inFooter) optionalPages.push(item);
  else primaryPages.push(item);
}

const defaultSummary = content[site.defaultLanguage]?.pages.home.description;

export const GET = () =>
  new Response(
    llmsText(site, primaryPages, {
      summary: defaultSummary,
      fullTextUrl: new URL('/llms-full.txt', site.origin).href,
      optionalPages
    }),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
  );
