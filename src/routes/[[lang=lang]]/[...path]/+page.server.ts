import { error } from '@sveltejs/kit';
import { catalog, content, pages, siteMap } from '#lib/content/index.ts';
import { site } from '#lib/config/site.ts';
import type { PageServerLoad } from './$types';

export const entries = () => pages.map(({ path, language }) => ({
  lang: language === site.defaultLanguage ? undefined : language,
  path: path.split('/').filter(Boolean).slice(language === site.defaultLanguage ? 0 : 1).map(decodeURIComponent).join('/')
}));
export const load: PageServerLoad = ({ url }) => {
  const page = pages.find(({ path }) => path === url.pathname);
  if (!page) error(404);
  const { id, language } = page;
  const { menu, footer } = content[language];
  const listing = catalog.listing(id, language);
  const links = (rows: typeof siteMap.rows) => rows.map(({ path }) => ({ path, title: pages.find((item) => item.path === path)!.title }));
  return {
    page, menu, footer, listing,
    entry: catalog.find(id, language),
    items: listing?.entries.map((entry) => ({ entry, path: siteMap.path(entry.id, language)! })) ?? [],
    homeDescription: content[language].pages.home.description,
    navigation: links(siteMap.navigation(language)),
    footerLinks: links(siteMap.footerLinks(language))
  };
};
