import { llmsFullText, type LlmsLanguageCorpus, type LlmsSection } from '#domains/seo/index.ts';
import { site } from '#lib/config/site.ts';
import type { FixedPageId } from '#lib/content/contract.ts';
import { catalog, content, siteMap } from '#lib/content/index.ts';
export const prerender = true;

const corpus: LlmsLanguageCorpus[] = site.languages.map(({ code, label }) => {
  const sections: LlmsSection[] = [];
  for (const row of siteMap.rows) {
    if (row.language !== code || row.noindex) continue;
    const entry = catalog.find(row.id, code);
    if (entry) {
      sections.push({
        heading: entry.metadata.title,
        body: `${entry.metadata.description}\n\nURL: ${row.url}`
      });
    } else {
      const page = content[code].pages[row.id as FixedPageId];
      sections.push({
        heading: page.title,
        body: `${page.description}\n\n${page.body}\n\nURL: ${row.url}`
      });
    }
  }
  return { code, label, sections };
});

const defaultSummary = content[site.defaultLanguage]?.pages.home.description;

export const GET = () =>
  new Response(llmsFullText(site, corpus, { summary: defaultSummary }), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
