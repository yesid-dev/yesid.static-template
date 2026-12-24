import { readFileSync, writeFileSync } from 'node:fs';
import { site } from '../src/lib/config/site.ts';
import { resolveTarget, type Target } from '../src/lib/config/target.ts';
import { createCmsConfig } from '../src/lib/content/cms.ts';

function wranglerConfig(production: Target, staging: Target, compatibilityDate: string): string {
  const host = ({ origin }: Target) => JSON.stringify(new URL(origin).hostname);
  const hasRealDomain = !new URL(production.origin).hostname.endsWith('.invalid');
  const prodRoutes = hasRealDomain
    ? ['  "routes": [', `    { "pattern": ${host(production)}, "custom_domain": true }`, '  ],']
    : [];
  const stagingRoutes = hasRealDomain
    ? [
        '      "assets": { "directory": "./build", "not_found_handling": "404-page" },',
        '      "routes": [',
        `        { "pattern": ${host(staging)}, "custom_domain": true }`,
        '      ]'
      ]
    : ['      "assets": { "directory": "./build", "not_found_handling": "404-page" }'];

  return [
    '{',
    '  "$schema": "node_modules/wrangler/config-schema.json",',
    `  "name": ${JSON.stringify(production.workerName)},`,
    `  "compatibility_date": ${JSON.stringify(compatibilityDate)},`,
    '  "workers_dev": false,',
    '  "assets": { "directory": "./build", "not_found_handling": "404-page" },',
    ...prodRoutes,
    '  "env": {',
    '    "staging": {',
    `      "name": ${JSON.stringify(staging.workerName)},`,
    '      "workers_dev": false,',
    ...stagingRoutes,
    '    }',
    '  }',
    '}',
    ''
  ].join('\n');
}

/** Cloudflare joins the values of every matching rule, so a narrower rule first drops the general Cache-Control. */
function headers(staging: Target): string {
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
    '  ! Cache-Control',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/images/uploads/*',
    '  ! Cache-Control',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    '/favicon.ico',
    '  ! Cache-Control',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    '/favicon.svg',
    '  ! Cache-Control',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    '/apple-touch-icon.png',
    '  ! Cache-Control',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    '/manifest.webmanifest',
    '  ! Cache-Control',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '',
    `${staging.origin}/*`,
    '  X-Robots-Tag: noindex, nofollow, noarchive',
    '',
    'https://:version.:subdomain.workers.dev/*',
    '  X-Robots-Tag: noindex, nofollow, noarchive',
    ''
  ].join('\n');
}

/** Files derived from settings alone. An Owner's text must never reach one: their save would leave it out of date. */
export function derivedFiles(): readonly { readonly path: string; readonly content: string }[] {
  const production = resolveTarget(site, 'production');
  const staging = resolveTarget(site, 'staging');
  const { compatibility_date } = Bun.JSONC.parse(readFileSync('wrangler.jsonc', 'utf8')) as { compatibility_date: string };
  return [
    { path: 'wrangler.jsonc', content: wranglerConfig(production, staging, compatibility_date) },
    { path: 'static/_headers', content: headers(staging) },
    { path: 'cms/config.yml', content: Bun.YAML.stringify(createCmsConfig(), null, 2) + '\n' }
  ];
}

if (import.meta.main) {
  const files = derivedFiles();
  if (process.argv.includes('--check')) {
    const stale = files.filter(({ path, content }) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== content);
    if (stale.length) throw new Error(`Out of date: ${stale.map(({ path }) => path).join(', ')}. Run bun run sync`);
  } else {
    for (const { path, content } of files) writeFileSync(path, content);
  }
  console.log(files.map(({ path }) => path).join('\n'));
}
