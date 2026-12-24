import { safeJson } from './escape.ts';
import { jsonLdGraph } from './jsonld.ts';
import type { HiddenPage, PageHead, SeoPage, SeoSettings } from './types.ts';

/** Adds the business name unless the title already says it. */
function documentTitle(title: string, brand: string): string {
  const own = title.trim();
  return own.toLowerCase().includes(brand.trim().toLowerCase()) ? own : `${own} | ${brand.trim()}`;
}

/** The page's own picture, or the language's share card, whose size is known. */
function shareImage(page: SeoPage, settings: SeoSettings) {
  const own = page.image?.trim();
  const card = settings.languages.find(({ code }) => code === page.language)?.shareImage;
  if (own) return { url: new URL(own, settings.origin).href, alt: page.imageAlt?.trim() || page.description, size: [] };
  if (card) return { url: new URL(card, settings.origin).href, alt: page.description, size: [['og:image:width', '1200'], ['og:image:height', '630']] };
  return undefined;
}

export function pageHead(page: SeoPage | HiddenPage, settings: SeoSettings, businessDescription?: string): PageHead {
  const title = documentTitle(page.title, settings.business.name);
  const named = (name: string, content: string) => ({ name, content });
  const property = (key: string, content: string) => ({ property: key, content });
  const description = named('description', page.description);
  if (!('url' in page) || page.noindex) return { title, meta: [description, named('robots', 'noindex, nofollow')], links: [] };

  const image = shareImage(page, settings);
  const fallback = page.alternates.find(({ language }) => language === settings.defaultLanguage);
  const localeOf = (language: string) => settings.languages.find(({ code }) => code === language)?.ogLocale;
  const locale = localeOf(page.language);
  const otherLocales = page.alternates.filter(({ language }) => language !== page.language).flatMap(({ language }) => localeOf(language) ?? []);
  return {
    title,
    meta: [
      description,
      property('og:title', title),
      property('og:description', page.description),
      property('og:url', page.url),
      property('og:type', page.published ? 'article' : 'website'),
      ...(page.published ? [property('article:published_time', page.published)] : []),
      property('og:site_name', settings.business.name),
      ...(locale ? [property('og:locale', locale)] : []),
      ...otherLocales.map((other) => property('og:locale:alternate', other)),
      ...(image
        ? [
            property('og:image', image.url),
            ...image.size.map(([key, pixels]) => property(key, pixels)),
            property('og:image:alt', image.alt),
            named('twitter:image', image.url),
            named('twitter:image:alt', image.alt)
          ]
        : []),
      named('twitter:card', image ? 'summary_large_image' : 'summary'),
      named('twitter:title', title),
      named('twitter:description', page.description)
    ],
    links: [
      { rel: 'canonical', href: page.url },
      ...page.alternates.map(({ language, url }) => ({ rel: 'alternate', hreflang: language, href: url })),
      ...(fallback ? [{ rel: 'alternate', hreflang: 'x-default', href: fallback.url }] : [])
    ],
    jsonLd: safeJson(jsonLdGraph(page, settings, { title, image: image?.url, businessDescription }))
  };
}
