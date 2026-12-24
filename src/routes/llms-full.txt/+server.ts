import { llmsFullText } from '#domains/seo/index.ts';
import { site } from '#lib/config/site.ts';
import { content, pages } from '#lib/content/index.ts';
export const prerender = true;

const corpus = site.languages.map(({ code, label }) => ({
  code, label,
  sections: pages.filter(({ language, noindex }) => language === code && !noindex).map(({ title, description, body, url }) => ({
    heading: title,
    body: [description, body, `URL: ${url}`].filter(Boolean).join('\n\n')
  }))
}));

export const GET = () =>
  new Response(llmsFullText(site, corpus, { summary: content[site.defaultLanguage].pages.home.description }), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
