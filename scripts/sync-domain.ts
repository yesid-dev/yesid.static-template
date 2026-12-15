import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildWebManifest } from '../domains/seo/index.ts';
import {
  site,
  SITE_DOMAIN,
  STAGING_HOST,
  STAGING_ORIGIN,
  workerName
} from '../src/lib/config/site.ts';
import { createCmsConfig } from '../src/lib/content/cms.ts';

export interface WebWranglerOptions {
  readonly slug: string;
  readonly siteDomain: string;
  readonly stagingHost: string;
  readonly compatibilityDate?: string;
}

export function renderWebWranglerJsonc({
  slug,
  siteDomain,
  stagingHost,
  compatibilityDate = '2026-11-06'
}: WebWranglerOptions): string {
  const prodName = workerName(slug, 'production');
  const stagingName = workerName(slug, 'staging');
  const hasRealDomain = !siteDomain.endsWith('.invalid');
  const prodRoutes = hasRealDomain
    ? ['  "routes": [', `    { "pattern": ${JSON.stringify(siteDomain)}, "custom_domain": true }`, '  ],']
    : [];
  const stagingRoutes = hasRealDomain
    ? [
        '      "assets": { "directory": "./build", "not_found_handling": "404-page" },',
        '      "routes": [',
        `        { "pattern": ${JSON.stringify(stagingHost)}, "custom_domain": true }`,
        '      ]'
      ]
    : ['      "assets": { "directory": "./build", "not_found_handling": "404-page" }'];

  return [
    '{',
    '  "$schema": "node_modules/wrangler/config-schema.json",',
    `  "name": ${JSON.stringify(prodName)},`,
    `  "compatibility_date": ${JSON.stringify(compatibilityDate)},`,
    '  "workers_dev": false,',
    '  "assets": { "directory": "./build", "not_found_handling": "404-page" },',
    ...prodRoutes,
    '  "env": {',
    '    "staging": {',
    `      "name": ${JSON.stringify(stagingName)},`,
    '      "workers_dev": false,',
    ...stagingRoutes,
    '    }',
    '  }',
    '}',
    ''
  ].join('\n');
}

export function renderStaticHeaders({ stagingOrigin }: { readonly stagingOrigin: string }): string {
  return [
    '/*',
    '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  X-Frame-Options: DENY',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    "  Content-Security-Policy: frame-ancestors 'none'; connect-src 'self' https://cloudflareinsights.com; object-src 'none'; base-uri 'self'; form-action 'self'",
    '  Cache-Control: public, max-age=0, must-revalidate',
    '',
    '/_app/immutable/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/images/uploads/*',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    '/favicon.ico',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    '/favicon.svg',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    '/apple-touch-icon.png',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    '/manifest.webmanifest',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    `${stagingOrigin}/*`,
    '  X-Robots-Tag: noindex, nofollow, noarchive',
    '',
    'https://:version.:subdomain.workers.dev/*',
    '  X-Robots-Tag: noindex, nofollow, noarchive',
    ''
  ].join('\n');
}

export function renderManifestJson(): string {
  const defaultHomePath = `src/lib/content/home.${site.defaultLanguage}.json`;
  const home = JSON.parse(readFileSync(defaultHomePath, 'utf8')) as { description?: string };
  return buildWebManifest({
    name: site.business.name,
    description: home.description ?? site.business.name,
    language: site.defaultLanguage
  });
}

export function expectedDomainFiles(): readonly { readonly path: string; readonly content: string }[] {
  const currentWeb = Bun.JSONC.parse(readFileSync('wrangler.jsonc', 'utf8')) as { compatibility_date?: string };
  return [
    {
      path: 'wrangler.jsonc',
      content: renderWebWranglerJsonc({
        slug: site.slug,
        siteDomain: SITE_DOMAIN,
        stagingHost: STAGING_HOST,
        compatibilityDate: currentWeb.compatibility_date
      })
    },
    {
      path: 'static/_headers',
      content: renderStaticHeaders({ stagingOrigin: STAGING_ORIGIN })
    },
    {
      path: 'static/manifest.webmanifest',
      content: renderManifestJson()
    },
    {
      path: 'cms/config.yml',
      content: Bun.YAML.stringify(createCmsConfig(), null, 2) + '\n'
    }
  ];
}

export function formatDomainCutoverChecklist(siteDomain: string): readonly string[] {
  return [
    `Domain cutover checklist for ${siteDomain}:`,
    `  1. DNS & HTTPS: point apex ${siteDomain} to Worker and add Cloudflare 301 redirect www.${siteDomain} -> https://${siteDomain}/`,
    `  2. Branded email (optional): enable Cloudflare Email Routing (bonjour@${siteDomain} -> owner inbox) and set email in src/lib/config/site.ts`,
    `  3. Analytics & uptime: set GitHub repo variable PUBLIC_CF_ANALYTICS_TOKEN (owner Cloudflare account) and add a free uptime monitor on https://${siteDomain}/`
  ];
}

if (import.meta.main) {
  const checkOnly = process.argv.includes('--check');
  const files = expectedDomainFiles();
  if (checkOnly) {
    for (const file of files) {
      const actual = readFileSync(file.path, 'utf8').replaceAll('\r\n', '\n');
      if (actual !== file.content) {
        throw new Error(`${file.path} is out of sync with SITE_DOMAIN="${SITE_DOMAIN}". Run bun run domain:sync`);
      }
    }
    console.log(`Domain sync check OK (${SITE_DOMAIN} / ${STAGING_HOST}).`);
  } else {
    mkdirSync(resolve('cms'), { recursive: true });
    for (const file of files) {
      writeFileSync(file.path, file.content);
    }
    console.log(`Synced ${files.length} files for ${SITE_DOMAIN}.`);
    console.log(formatDomainCutoverChecklist(SITE_DOMAIN).join('\n'));
  }
}
