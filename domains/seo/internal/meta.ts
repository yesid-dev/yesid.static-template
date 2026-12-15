import type { PageSeo, PageSeoInput, SeoSiteSettings } from './types.ts';

export const SHARE_CARD_SIZE = { width: 1200, height: 630 } as const;

/** Avoids doubling the brand name when a custom title already includes it. */
export function formatDocumentTitle(title: string, brandName: string): string {
  const cleanTitle = title.trim();
  const cleanBrand = brandName.trim();
  if (!cleanBrand) return cleanTitle;
  if (cleanTitle.toLowerCase().includes(cleanBrand.toLowerCase())) return cleanTitle;
  return `${cleanTitle} | ${cleanBrand}`;
}

/** Resolves hreflang x-default, Open Graph locales, and share image metadata for a page. */
export function pageSeo({ language, alternates, image, imageSize }: PageSeoInput, settings: SeoSiteSettings): PageSeo {
  const current = settings.languages.find(({ code }) => code === language);
  const absolute = (path: string) => new URL(path, settings.origin).href;
  const fallbackCard = current?.shareImage ? { url: absolute(current.shareImage), ...SHARE_CARD_SIZE } : undefined;
  const customImage = image?.trim() ? { url: absolute(image.trim()), ...(imageSize ?? {}) } : undefined;
  return {
    xDefault: alternates.find((alternate) => alternate.language === settings.defaultLanguage)?.url,
    ogLocale: current?.ogLocale,
    ogLocaleAlternates: settings.languages
      .filter(({ code }) => code !== language && alternates.some((alternate) => alternate.language === code))
      .flatMap(({ ogLocale }) => ogLocale ?? []),
    image: customImage ?? fallbackCard
  };
}
