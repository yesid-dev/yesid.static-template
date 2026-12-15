import { error } from '@sveltejs/kit';
import { catalog, content, siteMap } from '#lib/content/index.ts';
import { site } from '#lib/config/site.ts';
import type { FixedPageId } from '#lib/content/contract.ts';
import type { PageServerLoad } from './$types';

export const entries = () => siteMap.rows.map(({ path, language }) => ({
  lang: language === site.defaultLanguage ? undefined : language,
  path: path.split('/').filter(Boolean).slice(language === site.defaultLanguage ? 0 : 1).map(decodeURIComponent).join('/')
}));
export const load: PageServerLoad = ({ url }) => {
  const row = siteMap.resolve(url.pathname);
  if (!row) error(404);
  const localized = content[row.language];
  const entry = catalog.find(row.id, row.language);
  const listing = catalog.listing(row.id, row.language);
  const page = entry ? { ...entry.metadata, body: undefined } : localized.pages[row.id as FixedPageId];
  const titled = (rows: typeof siteMap.rows) => rows.map((item) => ({ ...item, title: localized.pages[item.id as FixedPageId].title }));
  const items = listing?.entries.map((item) => ({ entry: item, path: siteMap.path(item.id, item.language)! })) ?? [];
  const homeRow = siteMap.find('home', row.language);
  const breadcrumbs: { readonly name: string; readonly url: string }[] = [];
  if (homeRow) {
    breadcrumbs.push({ name: localized.pages.home.title, url: homeRow.url });
  }
  if (entry) {
    const listingId = entry.collection === 'posts' ? 'blog' : entry.collection;
    const listingRow = siteMap.find(listingId, row.language);
    if (listingRow && listingId in localized.pages) {
      breadcrumbs.push({ name: localized.pages[listingId as FixedPageId].title, url: listingRow.url });
    }
    breadcrumbs.push({ name: page.title, url: row.url });
  } else if (row.id !== 'home') {
    breadcrumbs.push({ name: page.title, url: row.url });
  }
  return { row, page, homeDescription: localized.pages.home.description, entry, listing, items, breadcrumbs, menu: localized.menu, footer: localized.footer,
    alternates: siteMap.alternates(row.id),
    navigation: titled(siteMap.navigation(row.language)), footerLinks: titled(siteMap.footerLinks(row.language)) };
};
