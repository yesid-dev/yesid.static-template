import { readFileSync } from 'node:fs';
import { site } from '../src/lib/config/site.ts';
import { resolveTarget, type Target } from '../src/lib/config/target.ts';
import { assertOwnMark, ICO } from './mark.ts';

type Run = (command: string[]) => { readonly exitCode: number | null };

/**
 * Uploads `build/` to the target's own Worker. `robots` is the build's robots.txt, which names the address the
 * build was made for, and `ico` its favicon.ico, so neither a wrong build nor the starter's artwork can go out.
 */
export function publish(target: Target, { robots, ico }: { readonly robots: string; readonly ico: Uint8Array }, run: Run): void {
  if (new URL(target.origin).hostname.endsWith('.invalid')) throw new Error(`Set a real domain in site.ts before publishing, not ${target.origin}`);
  if (!robots.split(/\r?\n/).includes(`Sitemap: ${target.origin}/sitemap.xml`)) {
    throw new Error(`Refused ${target.name} upload: build/ was not made for ${target.origin}. Build it with SITE_ENV=${target.name}`);
  }
  assertOwnMark(ico);
  // Explicit --env and --name prevent config or ambient CLOUDFLARE_ENV drift from targeting another Worker.
  const { exitCode } = run([
    'node', 'node_modules/wrangler/bin/wrangler.js', 'deploy', '--config', 'wrangler.jsonc',
    ...(target.name === 'staging' ? ['--env', 'staging'] : []),
    '--name', target.workerName
  ]);
  if (exitCode !== 0) throw new Error(`Worker upload failed (${exitCode})`);
}

if (import.meta.main) {
  const env: Record<string, string | undefined> = { ...process.env, CLOUDFLARE_ENV: undefined };
  // A pasted secret can carry a byte order mark or a line break.
  for (const key of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']) env[key] = env[key]?.replace(/^\uFEFF/, '').trim();
  publish(
    resolveTarget(site, Bun.argv.includes('--staging') ? 'staging' : 'production'),
    { robots: readFileSync('build/robots.txt', 'utf8'), ico: readFileSync(ICO) },
    (command) => Bun.spawnSync(command, { stdout: 'inherit', stderr: 'inherit', env })
  );
}
