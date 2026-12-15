import { readFileSync } from 'node:fs';
import {
  assertPublishable,
  site,
  workerName,
  type SiteSettings,
  type SiteTarget
} from '../src/lib/config/site.ts';
import { assertOwnMark, ICO } from './mark.ts';

type Run = (command: string[]) => { readonly exitCode: number | null };

function assertTargetOrigin(origin: string, target: SiteTarget): void {
  const host = new URL(origin).hostname;
  const isStagingHost = host.startsWith('staging.');
  if (target === 'staging' && !isStagingHost) {
    throw new Error(`Refused staging upload with non-staging origin ${origin}; set SITE_ENV=staging`);
  }
  if (target === 'production' && isStagingHost) {
    throw new Error(`Refused production upload with staging origin ${origin}`);
  }
}

/** `ico` is the site's favicon.ico; the starter's placeholder one is refused, so no client publishes it. */
export function publish(
  settings: Pick<SiteSettings, 'origin' | 'slug'>,
  run: Run,
  ico: Uint8Array,
  target: SiteTarget = 'production'
): void {
  assertPublishable(settings);
  assertTargetOrigin(settings.origin, target);
  assertOwnMark(ico);
  const envFlags = target === 'staging' ? ['--env', 'staging'] : [];
  // Explicit --env and --name prevent config or ambient CLOUDFLARE_ENV drift from targeting another Worker.
  const { exitCode } = run([
    'node',
    'node_modules/wrangler/bin/wrangler.js',
    'deploy',
    '--config',
    'wrangler.jsonc',
    ...envFlags,
    '--name',
    workerName(settings.slug, target)
  ]);
  if (exitCode !== 0) throw new Error(`Worker upload failed (${exitCode})`);
}

if (import.meta.main) {
  const target: SiteTarget = Bun.argv.includes('--staging') ? 'staging' : 'production';
  const cleanEnv: Record<string, string | undefined> = { ...process.env };
  delete cleanEnv.CLOUDFLARE_ENV;
  for (const key of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'] as const) {
    const val = cleanEnv[key];
    if (typeof val === 'string') {
      cleanEnv[key] = val.replace(/^\uFEFF/, '').trim();
    }
  }
  publish(
    site,
    (command) => Bun.spawnSync(command, { stdout: 'inherit', stderr: 'inherit', env: cleanEnv }),
    readFileSync(ICO),
    target
  );
}
