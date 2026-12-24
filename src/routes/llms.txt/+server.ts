import { llmsText } from '#domains/seo/index.ts';
import { site } from '#lib/config/site.ts';
import { content, pages } from '#lib/content/index.ts';
export const prerender = true;

const listed = pages.filter(({ noindex }) => !noindex);

export const GET = () =>
  new Response(
    llmsText(site, listed.filter(({ inFooter }) => !inFooter), {
      summary: content[site.defaultLanguage].pages.home.description,
      fullTextUrl: new URL('/llms-full.txt', site.origin).href,
      optionalPages: listed.filter(({ inFooter }) => inFooter)
    }),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
  );
