export type SiteTarget = 'production' | 'staging';

/** Single source of truth for the live domain. Change this hostname (e.g. 'client.ca') and run `bun run domain:sync`. */
export const SITE_DOMAIN = 'example.invalid';
/** Optional override if production DNS lives outside Cloudflare while staging stays on yesid.dev. */
const STAGING_HOST_OVERRIDE: string | undefined = undefined;
export const STAGING_HOST = STAGING_HOST_OVERRIDE ?? `staging.${SITE_DOMAIN}`;
/** Deterministic fallback ISO date for sitemap <lastmod> when git metadata is unavailable. */
export const SITE_UPDATED_DATE = '2026-12-15';

function assertBareHost(host: string, label: string): string {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(host)) {
    throw new Error(`Invalid ${label} "${host}": expected bare hostname without scheme, port, or slash`);
  }
  return host;
}

export const PRODUCTION_ORIGIN = `https://${assertBareHost(SITE_DOMAIN, 'SITE_DOMAIN')}`;
export const STAGING_ORIGIN = `https://${assertBareHost(STAGING_HOST, 'STAGING_HOST')}`;

function readPublicEnv(key: string): string | undefined {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const raw =
      (typeof process !== 'undefined' ? process.env?.[key] : undefined) ??
      metaEnv?.[key];
    return raw?.trim() || undefined;
  } catch {
    return undefined;
  }
}

function readSiteEnv(): string | undefined {
  return readPublicEnv('SITE_ENV') ?? readPublicEnv('PUBLIC_SITE_ENV');
}

const CF_ANALYTICS_TOKEN_RE = /^[a-f0-9]{16,64}$/i;

/** Accepts only a clean Cloudflare Web Analytics hex token; ignores blank or malformed values. */
export function resolveCfAnalyticsToken(raw: string | null | undefined): string | undefined {
  const clean = raw?.trim();
  if (!clean || !CF_ANALYTICS_TOKEN_RE.test(clean)) return undefined;
  return clean.toLowerCase();
}

export function resolveSiteTarget(rawEnv: string | undefined = readSiteEnv()): {
  readonly target: SiteTarget;
  readonly origin: string;
  readonly workerEnv: 'staging' | undefined;
} {
  const clean = rawEnv?.trim();
  if (!clean || clean === 'production') {
    return { target: 'production', origin: PRODUCTION_ORIGIN, workerEnv: undefined };
  }
  if (clean === 'staging') {
    return { target: 'staging', origin: STAGING_ORIGIN, workerEnv: 'staging' };
  }
  throw new Error(`Unsupported SITE_ENV "${rawEnv}": expected "production" or "staging"`);
}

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
  /** This site's name on Login. */
  readonly slug: string;
  /** `owner/name` of this site's GitHub repository. */
  readonly repository: string;
  readonly origin: string;
  readonly languages: readonly SiteLanguage[];
  readonly defaultLanguage: string;
  readonly business: BusinessFacts;
  /** Icon files in static/, part of each client's Custom Design. */
  readonly icons?: readonly SiteIcon[];
}

export const siteTarget = resolveSiteTarget();
/** Optional client-owned Cloudflare Web Analytics beacon token (set via PUBLIC_CF_ANALYTICS_TOKEN on production builds). */
export const cfAnalyticsToken =
  siteTarget.target === 'production' ? resolveCfAnalyticsToken(readPublicEnv('PUBLIC_CF_ANALYTICS_TOKEN')) : undefined;

export const site: SiteSettings = {
  slug: 'yesid.static-template',
  repository: 'yesid-dev/yesid.static-template',
  origin: siteTarget.origin,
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

export const loginUrl = `https://login.yesid.dev/${site.slug}/`;
export const workerName = (slug: string, target: SiteTarget = 'production') => {
  const base = slug.replaceAll('.', '-');
  return target === 'staging' ? `${base}-staging` : base;
};
/** The sample address must never reach a real host. */
export function assertPublishable({ origin }: Pick<SiteSettings, 'origin'>): void {
  if (new URL(origin).hostname.endsWith('.invalid')) throw new Error(`Set a real origin in site.ts before publishing, not ${origin}`);
}
export const languageFromPath = (path: string, settings = site) =>
  settings.languages.find(({ code }) => code === path.split('/')[1])?.code ?? settings.defaultLanguage;
