import { site, type SiteSettings } from './site.ts';

/** Where a build goes: the live site, or its staging copy on its own Worker. */
export interface Target {
  readonly name: 'production' | 'staging';
  readonly origin: string;
  readonly workerName: string;
}

function bareHost(host: string): string {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(host)) {
    throw new Error(`Invalid host "${host}" in site.ts: expected a lowercase hostname without scheme, port or slash`);
  }
  return host;
}

export function resolveTarget({ domain, stagingHost, slug }: Pick<SiteSettings, 'domain' | 'stagingHost' | 'slug'>, name = 'production'): Target {
  const live = bareHost(domain);
  const staging = bareHost(stagingHost ?? `staging.${domain}`);
  // The upload tells the two builds apart by their address.
  if (staging === live) throw new Error(`Staging needs its own host in site.ts, not ${live}`);
  const worker = slug.replaceAll('.', '-');
  if (name === 'production') return { name, origin: `https://${live}`, workerName: worker };
  if (name === 'staging') return { name, origin: `https://${staging}`, workerName: `${worker}-staging` };
  throw new Error(`Unsupported SITE_ENV "${name}": expected "production" or "staging"`);
}

/** The sample domain, which nothing may be published to. */
export const isSample = ({ origin }: Target): boolean => new URL(origin).hostname.endsWith('.invalid');

/** Accepts only a clean Cloudflare Web Analytics token; ignores blank or malformed values. */
export function resolveAnalyticsToken(raw: string | undefined): string | undefined {
  const clean = raw?.trim();
  return clean && /^[a-f0-9]{16,64}$/i.test(clean) ? clean.toLowerCase() : undefined;
}

function readEnv(key: string): string | undefined {
  const raw = (typeof process === 'undefined' ? undefined : process.env[key]) ??
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[key];
  return raw?.trim() || undefined;
}

/** Chosen by SITE_ENV when the site is built. */
export const target = resolveTarget(site, readEnv('SITE_ENV') ?? readEnv('PUBLIC_SITE_ENV'));
/** The settings at the address this build is for. */
export const builtSite = { ...site, origin: target.origin };
/** The client's own Cloudflare Web Analytics, on the live site only. */
export const analyticsToken = target.name === 'production' ? resolveAnalyticsToken(readEnv('PUBLIC_CF_ANALYTICS_TOKEN')) : undefined;

export const loginOrigin = 'https://login.yesid.dev';
export const loginUrl = `${loginOrigin}/${site.slug}/`;
