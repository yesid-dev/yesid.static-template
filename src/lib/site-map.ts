import { site, type SiteSettings } from './config/site.ts';

export interface PageDefinition {
  readonly id: string;
  readonly kind: 'fixed' | 'entry';
  readonly slugs: Readonly<Record<string, string>>;
  /** Fixed Pages reached from the footer rather than the menu, such as legal pages. */
  readonly inFooter?: boolean;
  /** Utility routes excluded from sitemap, llms.txt, canonical tags, and JSON-LD. */
  readonly noindex?: boolean;
}
export interface FixedPage extends PageDefinition {
  readonly kind: 'fixed';
  /** Its name in the editor, where pages follow this order and footer pages have a group of their own. */
  readonly label: string;
}
/** The whole list: routes, navigation, editor entries and the `<id>.<language>.json` files all follow it. */
const definitions = [
  { id: 'home', kind: 'fixed', label: 'Accueil', slugs: { fr: '', en: '', es: '' } },
  { id: 'about', kind: 'fixed', label: 'À propos', slugs: { fr: 'a-propos', en: 'about', es: 'acerca-de' } },
  { id: 'projects', kind: 'fixed', label: 'Page des projets', slugs: { fr: 'projets', en: 'projects', es: 'proyectos' } },
  { id: 'blog', kind: 'fixed', label: 'Page du blog', slugs: { fr: 'blog', en: 'blog', es: 'blog' } },
  { id: 'privacy', kind: 'fixed', label: 'Confidentialité', inFooter: true, slugs: { fr: 'confidentialite', en: 'privacy', es: 'privacidad' } },
  { id: 'terms', kind: 'fixed', label: 'Conditions d’utilisation', inFooter: true, slugs: { fr: 'conditions', en: 'terms', es: 'terminos' } }
] as const satisfies readonly FixedPage[];
export type FixedPageId = (typeof definitions)[number]['id'];
export const fixedPages: readonly (FixedPage & { readonly id: FixedPageId })[] = definitions;

export const languageFromPath = (path: string) =>
  site.languages.find(({ code }) => code === path.split('/')[1])?.code ?? site.defaultLanguage;

/** What addresses are made from. */
export type AddressSettings = Pick<SiteSettings, 'languages' | 'defaultLanguage'> & { readonly origin: string };
export function createSiteMap(settings: AddressSettings, definitions: readonly PageDefinition[]) {
  const languages = settings.languages.map(({ code }) => code);
  if (!languages.includes(settings.defaultLanguage) || new Set(languages).size !== languages.length) {
    throw new Error('Languages must be unique and include the default');
  }
  const rows = definitions.flatMap((page) => languages.flatMap((language) => {
    const slug = page.slugs[language];
    if (slug === undefined) {
      if (page.kind === 'fixed') throw new Error(`Missing fixed slug: ${page.id}/${language}`);
      return [];
    }
    if (slug && !/^[\p{L}\p{N}-]+(?:\/[\p{L}\p{N}-]+)*$/u.test(slug)) throw new Error(`Invalid slug: ${slug}`);
    // Each segment becomes a folder name in the build, and file systems refuse long ones.
    if (slug.split('/').some((segment) => new TextEncoder().encode(segment).length > 80)) throw new Error(`Slug segment over 80 bytes: ${slug}`);
    const prefix = language === settings.defaultLanguage ? '' : `${language}/`;
    const path = `/${prefix}${slug ? `${slug.split('/').map(encodeURIComponent).join('/')}/` : ''}`;
    return [{ id: page.id, kind: page.kind, inFooter: page.inFooter ?? false, noindex: page.noindex ?? false, language, path, url: new URL(path, settings.origin).href }];
  }));
  if (new Set(rows.map(({ path }) => path)).size !== rows.length) throw new Error('Duplicate page path');
  if (new Set(definitions.map(({ id }) => id)).size !== definitions.length) throw new Error('Duplicate page identity');
  const find = (id: string, language: string) => rows.find((row) => row.id === id && row.language === language);
  return {
    rows,
    find,
    path: (id: string, language: string) => find(id, language)?.path,
    resolve: (path: string) => rows.find((row) => row.path === path),
    alternates: (id: string) => rows.filter((row) => row.id === id),
    switchTarget: (path: string, language: string) => {
      const current = rows.find((row) => row.path === path);
      return current ? find(current.id, language)?.path : undefined;
    },
    navigation: (language: string) => rows.filter((row) => row.language === language && row.kind === 'fixed' && !row.inFooter),
    footerLinks: (language: string) => rows.filter((row) => row.language === language && row.inFooter)
  };
}
export type SiteMap = ReturnType<typeof createSiteMap>;
