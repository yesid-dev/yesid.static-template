import { builtSite as site } from '../config/target.ts';
import { createCatalog } from '../collection-catalog.ts';
import { fixedPages, type FixedPageId } from '../site-map.ts';
import { readContent } from './read.ts';
import { collections } from './registry.ts';
import { errorContract, footerContract, menuContract, pageContract, type FixedPageText } from './contract.ts';

const files = import.meta.glob('./*.json', { eager: true, import: 'default' });
export const content = Object.fromEntries(site.languages.map(({ code }) => [code, {
  menu: readContent(menuContract, files[`./menu.${code}.json`]),
  footer: readContent(footerContract, files[`./footer.${code}.json`]),
  error: readContent(errorContract, files[`./error.${code}.json`]),
  pages: Object.fromEntries(fixedPages.map(({ id }) => [id, readContent(pageContract, files[`./${id}.${code}.json`])])) as Record<FixedPageId, FixedPageText>
}]));
const sources = import.meta.glob<string>('./*/*.md', { eager: true, query: '?raw', import: 'default' });
export const catalog = createCatalog(site, fixedPages, collections, sources);
export const siteMap = catalog.map;
export const pages = catalog.describe((id, language) => content[language].pages[id as FixedPageId]);
