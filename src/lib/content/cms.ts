import { cmsConfig, type ContentFile, type ContentFileGroup } from '@yesid/content-contract';
import { collections } from './registry.ts';
import { site } from '../config/site.ts';
import { loginOrigin } from '../config/target.ts';
import { fixedPages } from '../site-map.ts';
import { errorContract, footerContract, menuContract, pageContract } from './contract.ts';

const contentFile = (name: string, label: string, contract: ContentFile['contract']): ContentFile => ({
  name,
  label,
  file: `src/lib/content/${name}.{{locale}}.json`,
  contract
});

const pageFiles = (inFooter: boolean) =>
  fixedPages.filter((page) => (page.inFooter ?? false) === inFooter).map(({ id, label }) => contentFile(id, label, pageContract));

/** Laid out like the site, so people find text where they see it. Every content file is listed here. */
export const contentGroups: readonly ContentFileGroup[] = [
  { name: 'pages', label: 'Pages', icon: 'web', files: pageFiles(false) },
  {
    name: 'everywhere',
    label: 'Partout sur le site',
    icon: 'public',
    files: [
      contentFile('menu', 'Menu', menuContract),
      contentFile('footer', 'Pied de page', footerContract),
      contentFile('error', 'Page d’erreur', errorContract)
    ]
  },
  { name: 'legal', label: 'Textes légaux', icon: 'gavel', files: pageFiles(true) }
].filter(({ files }) => files.length > 0);

// Each collection's folder carries its `identifierField`, which the package writes out as `identifier_field`.
export const createCmsConfig = () => cmsConfig({
  repo: site.repository,
  loginOrigin,
  siteSlug: site.slug,
  locales: site.languages.map(({ code }) => code),
  defaultLocale: site.defaultLanguage,
  fileGroups: contentGroups,
  collections: collections.map(({ cms }) => cms)
});
