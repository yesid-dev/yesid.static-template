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

export interface SeoSettings {
  readonly origin: string;
  readonly defaultLanguage: string;
  readonly languages: readonly {
    readonly code: string;
    readonly label: string;
    readonly ogLocale?: string;
    readonly shareImage?: string;
  }[];
  readonly business: SeoBusinessFacts;
}

/** One page in one language, as the site describes it. */
export interface SeoPage {
  readonly language: string;
  readonly url: string;
  readonly title: string;
  readonly description: string;
  readonly body?: string;
  /** Replaces the language's share card. */
  readonly image?: string;
  readonly imageAlt?: string;
  /** Marks the page as an article. */
  readonly published?: string;
  readonly noindex: boolean;
  readonly inFooter: boolean;
  /** From the language's home page down to this one. */
  readonly trail: readonly { readonly name: string; readonly url: string }[];
  /** This page in every language it exists in, itself included. */
  readonly alternates: readonly { readonly language: string; readonly url: string }[];
}

/** A page kept out of search, which has nothing to say beyond its own words. */
export interface HiddenPage {
  readonly title: string;
  readonly description: string;
  readonly noindex: true;
}

/** Everything a page's `<head>` says, ready to render. `jsonLd` is already safe inside a script tag. */
export interface PageHead {
  readonly title: string;
  readonly meta: readonly { readonly name?: string; readonly property?: string; readonly content: string }[];
  readonly links: readonly { readonly rel: string; readonly hreflang?: string; readonly href: string }[];
  readonly jsonLd?: string;
}
