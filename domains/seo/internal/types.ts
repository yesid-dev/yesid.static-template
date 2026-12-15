export interface SeoBusinessHours {
  readonly days: readonly string[];
  readonly opens: string;
  readonly closes: string;
}

export interface SeoBusinessFacts {
  readonly name: string;
  readonly practitionerName?: string;
  readonly type?: string;
  readonly phone?: string;
  readonly email?: string;
  readonly serviceArea?: string;
  readonly instagramUrl?: string;
  readonly facebookUrl?: string;
  readonly googleProfileUrl?: string;
  readonly hours?: readonly SeoBusinessHours[];
}

export interface SeoLanguage {
  readonly code: string;
  readonly label: string;
  readonly ogLocale?: string;
  readonly shareImage?: string;
}

export interface SeoSiteSettings {
  readonly origin: string;
  readonly defaultLanguage: string;
  readonly languages: readonly SeoLanguage[];
  readonly business: SeoBusinessFacts;
}

export interface SeoAlternate {
  readonly language: string;
  readonly url: string;
}

export interface PageSeoInput {
  readonly language: string;
  readonly alternates: readonly SeoAlternate[];
  /** Optional page-level image path or URL. Replaces the language share card. */
  readonly image?: string;
  /** Explicit pixel dimensions when the caller knows the image size (e.g. generated 1200x630 cards). */
  readonly imageSize?: { readonly width: number; readonly height: number };
}

export interface PageSeo {
  readonly xDefault?: string;
  readonly ogLocale?: string;
  readonly ogLocaleAlternates: readonly string[];
  readonly image?: { readonly url: string; readonly width?: number; readonly height?: number };
}

export interface SeoBreadcrumb {
  readonly name: string;
  readonly url: string;
}

export interface SeoFaqItem {
  readonly question: string;
  readonly answer: string;
}

export interface SeoArticleInput {
  readonly title: string;
  readonly description: string;
  readonly url?: string;
  readonly datePublished?: string;
  readonly image?: string;
  readonly language?: string;
  readonly section?: string;
  readonly authorName: string;
  readonly personName?: string;
}

export interface SeoGraphInput {
  readonly origin: string;
  readonly canonical: string;
  readonly language: string;
  readonly languages: readonly string[];
  readonly title: string;
  readonly description: string;
  readonly businessDescription?: string;
  readonly imageUrl?: string;
  readonly logoUrl?: string;
  readonly business: SeoBusinessFacts;
  readonly breadcrumbs: readonly SeoBreadcrumb[];
  readonly faq?: readonly SeoFaqItem[];
  readonly article?: {
    readonly headline: string;
    readonly description: string;
    readonly datePublished: string;
    readonly section?: string;
    readonly image?: string;
  };
}

export interface SitemapRow {
  readonly id: string;
  readonly language: string;
  readonly url: string;
  readonly noindex?: boolean;
  readonly lastmod?: string;
}

export interface SitemapInput {
  readonly rows: readonly SitemapRow[];
  alternates(id: string): readonly SitemapRow[];
  find(id: string, language: string): SitemapRow | undefined;
}

export interface LlmsPage {
  readonly language: string;
  readonly title: string;
  readonly description: string;
  readonly url: string;
}

export interface LlmsSection {
  readonly heading: string;
  readonly body: string;
}

export interface LlmsLanguageCorpus {
  readonly code: string;
  readonly label: string;
  readonly sections: readonly LlmsSection[];
}

export interface LlmsOptions {
  readonly summary?: string;
  readonly fullTextUrl?: string;
  readonly optionalPages?: readonly LlmsPage[];
}

export interface RobotsInput {
  readonly origin: string;
  readonly llmsUrl?: string;
  readonly disallow?: readonly string[];
}

export interface WebManifestInput {
  readonly name: string;
  readonly shortName?: string;
  readonly description: string;
  readonly language: string;
  readonly startUrl?: string;
}
