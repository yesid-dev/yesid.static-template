// Everything a client site sets about itself. After any change here, run `bun run sync`.

/** The live hostname in lowercase, such as client.ca. */
const SITE_DOMAIN = 'example.invalid';

export interface BusinessHours {
  /** Full English day names, as schema.org reads them. */
  readonly days: readonly string[];
  readonly opens: string;
  readonly closes: string;
}
export interface BusinessFacts {
  readonly name: string;
  /** Optional individual practitioner or primary author name for BlogPosting and Person JSON-LD. */
  readonly practitionerName?: string;
  /** A schema.org business type, such as Plumber. Defaults to Organization. */
  readonly type?: string;
  readonly phone?: string;
  readonly email?: string;
  readonly serviceArea?: string;
  readonly instagramUrl?: string;
  readonly facebookUrl?: string;
  readonly googleProfileUrl?: string;
  readonly hours?: readonly BusinessHours[];
}
export interface SiteLanguage {
  readonly code: string;
  readonly label: string;
  /** Open Graph locale, such as fr_CA. */
  readonly ogLocale?: string;
  /** A 1200 x 630 image in static/, with no text an Owner could later change. */
  readonly shareImage?: string;
}
export interface SiteIcon {
  readonly rel: string;
  readonly href: string;
  readonly type?: string;
  readonly sizes?: string;
}
export interface SiteSettings {
  readonly domain: string;
  /** Only when staging doesn't live at `staging.<domain>`, for example while the domain's DNS is elsewhere. */
  readonly stagingHost?: string;
  /** This site's name on Login. */
  readonly slug: string;
  /** `owner/name` of this site's GitHub repository. */
  readonly repository: string;
  readonly languages: readonly SiteLanguage[];
  readonly defaultLanguage: string;
  readonly business: BusinessFacts;
  /** Icon files in static/, part of each client's Custom Design. */
  readonly icons?: readonly SiteIcon[];
}

export const site: SiteSettings = {
  domain: SITE_DOMAIN,
  slug: 'yesid.static-template',
  repository: 'yesid-dev/yesid.static-template',
  languages: [
    { code: 'fr', label: 'Français', ogLocale: 'fr_CA' },
    { code: 'en', label: 'English', ogLocale: 'en_CA' },
    { code: 'es', label: 'Español', ogLocale: 'es_LA' }
  ],
  defaultLanguage: 'fr',
  business: {
    name: 'Example Business',
    phone: '+1-202-555-0100',
    email: `hello@${SITE_DOMAIN}`,
    serviceArea: 'Example Area',
    hours: [{ days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '17:00' }]
  },
  // favicon.ico and apple-touch-icon.png are generated from favicon.svg by `bun run icons`; keep all three.
  icons: [
    { rel: 'icon', href: '/favicon.ico', sizes: '16x16 32x32 48x48' },
    { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', type: 'image/png', sizes: '180x180' }
  ]
};
