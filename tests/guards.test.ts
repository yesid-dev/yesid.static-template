import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { publish } from '../scripts/deploy.ts';
import { faviconIco } from '../scripts/build-icons.ts';
import { derivedFiles } from '../scripts/sync.ts';
import { site } from '../src/lib/config/site.ts';
import { resolveAnalyticsToken, resolveTarget, target } from '../src/lib/config/target.ts';
import { handleMissingFile, prerenderPolicy } from '../src/lib/prerender.ts';
import { read } from './helpers.ts';

const placeholderArtwork = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#6b7280"/><rect x="18" y="18" width="28" height="28" rx="6" fill="#f9fafb"/></svg>';
const clientSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#0a7"/></svg>';
const clientIco = faviconIco(clientSvg);

interface Step {
  readonly name?: string;
  readonly if?: string;
  readonly uses?: string;
  readonly run?: string;
  readonly with?: Readonly<Record<string, unknown>>;
  readonly env?: Readonly<Record<string, string>>;
  readonly 'continue-on-error'?: unknown;
}
interface Job {
  readonly if?: string;
  readonly needs?: string | readonly string[];
  readonly env?: unknown;
  readonly permissions?: unknown;
  readonly uses?: string;
  readonly steps: readonly Step[];
  readonly 'continue-on-error'?: unknown;
}
interface Workflow {
  readonly on: Readonly<Record<string, unknown>>;
  readonly env?: unknown;
  readonly permissions?: unknown;
  readonly jobs: Readonly<Record<string, Job>>;
}

const workflowFiles = readdirSync('.github/workflows').filter((file) => /\.ya?ml$/.test(file));
const workflow = (file: string) => parse(read(`.github/workflows/${file}`)) as Workflow;
// A job that calls a reusable workflow has `uses` and no steps.
const stepsOf = (file: string) => Object.values(workflow(file).jobs).flatMap(({ steps }) => steps ?? []);
const runIndex = (steps: readonly Step[], command: string) => steps.findIndex(({ run }) => run === command);
const usesIndex = (steps: readonly Step[], action: string) => steps.findIndex(({ uses }) => uses?.startsWith(`actions/${action}@`));

test('every workflow reads the repository only, pins its actions and keeps no credentials', () => {
  expect(workflowFiles.length).toBeGreaterThan(0);
  for (const file of workflowFiles) {
    expect({ file, permissions: workflow(file).permissions }).toEqual({ file, permissions: { contents: 'read' } });
    for (const [name, job] of Object.entries(workflow(file).jobs)) {
      if (job.uses) expect(job.uses).toMatch(/@[0-9a-f]{40}$/);
      // The failure alert is the one job allowed more, and its own test holds it to issues alone.
      if (`${file}/${name}` !== 'deploy.yml/alert') expect({ file, name, permissions: job.permissions }).toEqual({ file, name, permissions: undefined });
    }
    for (const { uses, with: inputs } of stepsOf(file)) {
      if (!uses) continue;
      expect(uses).toMatch(/@[0-9a-f]{40}$/);
      if (uses.startsWith('actions/checkout@')) expect(inputs?.['persist-credentials']).toBe(false);
    }
  }
});

test('a failed check or test stops its workflow', () => {
  for (const file of ['ci.yml', 'deploy.yml', 'staging.yml']) {
    for (const job of Object.values(workflow(file).jobs)) {
      expect(job['continue-on-error']).toBeUndefined();
      expect(job.steps.filter((step) => step['continue-on-error'] !== undefined)).toEqual([]);
      const checks = job.steps.filter(({ run }) => run === 'bun run check' || run === 'bun run test');
      expect(checks.filter((step) => step.if !== undefined)).toEqual([]);
    }
  }
});

test('pull requests and main run the check and the tests', () => {
  const ci = workflow('ci.yml');
  expect(Object.keys(ci.on)).toEqual(expect.arrayContaining(['push', 'pull_request']));
  const steps = stepsOf('ci.yml');
  expect(runIndex(steps, 'bun run check')).toBeGreaterThan(-1);
  expect(runIndex(steps, 'bun run test')).toBeGreaterThan(-1);
});

test('publishing stays off unless enabled, and only ever publishes its own branch', () => {
  const prod = workflow('deploy.yml').jobs;
  expect(prod.build.if).toContain("vars.DEPLOY_ENABLED == 'true'");
  expect(prod.build.if).toContain("github.ref == 'refs/heads/main'");
  expect(prod.build.if).not.toContain('||');
  expect(prod.deploy.needs).toBe('build');
  expect(prod.deploy.if).toBeUndefined();

  const staging = workflow('staging.yml').jobs;
  expect(staging.build.if).toContain("vars.STAGING_DEPLOY_ENABLED == 'true'");
  expect(staging.build.if).toContain("github.ref == 'refs/heads/staging'");
  expect(staging.build.if).not.toContain('||');
  expect(staging.deploy.needs).toBe('build');
  expect(staging.deploy.if).toBeUndefined();
});

test('only what passed the check and the tests is uploaded', () => {
  for (const [file, uploadCommand] of [
    ['deploy.yml', 'bun scripts/deploy.ts'],
    ['staging.yml', 'bun scripts/deploy.ts --staging']
  ] as const) {
    const { build, deploy } = workflow(file).jobs;
    const check = runIndex(build.steps, 'bun run check');
    const tests = runIndex(build.steps, 'bun run test');
    expect(check).toBeGreaterThan(-1);
    expect(tests).toBeGreaterThan(check);
    expect(usesIndex(build.steps, 'upload-artifact')).toBeGreaterThan(tests);
    const download = usesIndex(deploy.steps, 'download-artifact');
    expect(download).toBeGreaterThan(-1);
    expect(runIndex(deploy.steps, uploadCommand)).toBeGreaterThan(download);
    expect(runIndex(deploy.steps, 'bun run build')).toBe(-1);
  }
});

test('the deploy credentials reach the upload step alone, with no dependency scripts beside them', () => {
  for (const [fileName, uploadCommand] of [
    ['deploy.yml', 'bun scripts/deploy.ts'],
    ['staging.yml', 'bun scripts/deploy.ts --staging']
  ] as const) {
    const file = workflow(fileName);
    expect(file.env).toBeUndefined();
    const seeing = Object.values(file.jobs).flatMap(({ env, steps }) => {
      expect(env).toBeUndefined();
      return steps.filter((step) => JSON.stringify(step).includes('secrets.'));
    });
    expect(seeing.map(({ run }) => run)).toEqual([uploadCommand]);
    expect(file.jobs.deploy.steps.some(({ run }) => run === 'bun install --frozen-lockfile --ignore-scripts')).toBe(true);
    expect(file.jobs.deploy.steps.some(({ run }) => run === 'bun install --frozen-lockfile')).toBe(false);
  }
});

test('a failed publish opens an issue, from a job that runs no repository code', () => {
  const { alert, build, deploy } = workflow('deploy.yml').jobs;
  expect(alert.if).toBe('failure()');
  expect(alert.needs).toEqual(['build', 'deploy']);
  expect(alert.permissions).toEqual({ issues: 'write' });
  expect(alert.steps.filter(({ uses }) => uses)).toEqual([]);
  expect(alert.steps.map(({ run }) => run).join()).toContain('gh issue create');
  for (const job of [build, deploy]) expect(job.permissions).toBeUndefined();
});

test('the failure message is written before anything that may be refused, which can only warn', () => {
  const script = workflow('deploy.yml').jobs.alert.steps.map(({ run }) => run ?? '').join('\n');
  const lines = script.split('\n').map((line) => line.trim()).filter((line) => line.startsWith('gh ') || line.includes('$(gh '));
  const writes = lines.findIndex((line) => /gh issue (comment|create)/.test(line));
  const assigns = lines.map((line, index) => [line, index] as const).filter(([line]) => /--(add-)?assignee/.test(line));
  expect(writes).toBeGreaterThan(-1);
  for (const [line, index] of assigns) {
    expect(index).toBeGreaterThan(writes);
    expect(line).toMatch(/\|\|/);
    expect(line).not.toMatch(/gh issue (comment|create)/);
  }
});

const client = { domain: 'client.example.test', slug: 'client.site' };
const live = resolveTarget(client);
const staging = resolveTarget(client, 'staging');
const madeFor = (origin: string, ico: Uint8Array = clientIco) => ({ robots: `User-agent: *\nSitemap: ${origin}/sitemap.xml\n`, ico });
/** Publishes with a stand-in for Wrangler and returns the commands it was given. */
function upload(target: Parameters<typeof publish>[0], build: Parameters<typeof publish>[1], exitCode = 0): string[][] {
  const calls: string[][] = [];
  publish(target, build, (command) => { calls.push(command); return { exitCode }; });
  return calls;
}

test('the upload names its own Worker and reports a failure', () => {
  const [command, ...more] = upload(live, madeFor(live.origin));
  expect(more).toEqual([]);
  expect(command.slice(-2)).toEqual(['--name', 'client-site']);
  expect(command).not.toContain('--env');
  expect(upload(staging, madeFor(staging.origin))[0].slice(-4)).toEqual(['--env', 'staging', '--name', 'client-site-staging']);
  expect(() => upload(live, madeFor(live.origin), 1)).toThrow('upload failed');
});

test('nothing is uploaded from the sample address, a build made for another address, or the starter\'s artwork', () => {
  const run = () => { throw new Error('Wrangler ran'); };
  const sample = resolveTarget({ domain: 'example.invalid', slug: 'client.site' });
  expect(() => publish(sample, madeFor(sample.origin), run)).toThrow('real domain');
  expect(() => publish(live, madeFor(staging.origin), run)).toThrow('Refused production upload');
  expect(() => publish(staging, madeFor(live.origin), run)).toThrow('Refused staging upload');
  expect(() => publish(live, madeFor(`${live.origin}.evil.test`), run)).toThrow('Refused production upload');
  // Samples, not the repository's file: a client's own mark must never fail this test.
  for (const svg of [placeholderArtwork, placeholderArtwork.replace('><rect', '>\n  <rect'), placeholderArtwork.replace('"#6b7280"', "'#6b7280'")]) {
    expect(() => publish(live, madeFor(live.origin, faviconIco(svg)), run)).toThrow('sample mark');
  }
  const ownArtworkWithAComment = clientSvg.replace('><rect', '><!-- replaced the placeholder mark --><rect');
  expect(upload(live, madeFor(live.origin, faviconIco(ownArtworkWithAComment)))).toHaveLength(1);
});

// Only in the starter: every client sets its own repository, so this can never run against a client's mark.
test.if(site.repository === 'yesid-dev/yesid.static-template')('the starter itself still carries the placeholder that publishing refuses', () => {
  expect(() => upload(live, madeFor(live.origin, readFileSync('static/favicon.ico')))).toThrow('sample mark');
});

test('the build that upload reads is the one just made, for the target it was made for', () => {
  expect(read('build/robots.txt').split('\n')).toContain(`Sitemap: ${target.origin}/sitemap.xml`);
});

test('a target has its own host and Worker, wherever staging lives', () => {
  expect(live).toEqual({ name: 'production', origin: 'https://client.example.test', workerName: 'client-site' });
  expect(staging).toEqual({ name: 'staging', origin: 'https://staging.client.example.test', workerName: 'client-site-staging' });
  const elsewhere = resolveTarget({ ...client, stagingHost: 'client-preview.example.test' }, 'staging');
  expect(elsewhere.origin).toBe('https://client-preview.example.test');
  expect(upload(elsewhere, madeFor(elsewhere.origin))).toHaveLength(1);
  expect(() => resolveTarget(client, 'preview')).toThrow('Unsupported SITE_ENV');
  for (const domain of ['https://client.ca', 'client.ca/', 'client.ca:443', 'client', 'Client.ca']) {
    expect(() => resolveTarget({ ...client, domain })).toThrow('expected a lowercase hostname');
    expect(() => resolveTarget({ ...client, stagingHost: domain })).toThrow('expected a lowercase hostname');
  }
  // One address for both would let either build go to either Worker.
  for (const name of ['production', 'staging']) expect(() => resolveTarget({ ...client, stagingHost: client.domain }, name)).toThrow('its own host');
});

test('wrangler production and staging Workers have disjoint names and disable workers.dev', () => {
  const cfg = Bun.JSONC.parse(read('wrangler.jsonc')) as {
    name: string;
    workers_dev?: boolean;
    env?: { staging?: { name: string; workers_dev?: boolean } };
  };
  expect(cfg.workers_dev).toBe(false);
  expect(cfg.env?.staging).toBeDefined();
  expect(cfg.env!.staging!.workers_dev).toBe(false);
  expect(cfg.name).not.toBe(cfg.env!.staging!.name);
});

test('a link or photo missing from Owner content warns, and any other build failure still stops', () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    expect(() => handleMissingFile({ status: 404, message: 'gone' })).not.toThrow();
  } finally {
    console.warn = warn;
  }
  expect(() => handleMissingFile({ status: 500, message: 'broken' })).toThrow('broken');
  expect(prerenderPolicy).toEqual({ handleHttpError: handleMissingFile, handleMissingId: 'warn', handleInvalidUrl: 'warn' });
  const config = read('vite.config.ts').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  expect(config).toContain('...prerenderPolicy');
  expect(config).not.toMatch(/handleHttpError|handleMissingId|handleInvalidUrl/);
});

test('the built site carries its security headers and preview noindex rule', () => {
  const headers = read('build/_headers');
  expect(headers).toContain('/*');
  expect(headers).toContain('Strict-Transport-Security: max-age=31536000; includeSubDomains');
  expect(headers).toContain('X-Content-Type-Options: nosniff');
  expect(headers).toContain('Referrer-Policy: strict-origin-when-cross-origin');
  expect(headers).toContain('X-Frame-Options: DENY');
  expect(headers).toContain("connect-src 'self' https://cloudflareinsights.com");
  expect(headers).toContain(`${resolveTarget(site, 'staging').origin}/*`);
  expect(headers).toContain('X-Robots-Tag: noindex, nofollow, noarchive');
});

test('every file derived from settings is up to date', () => {
  for (const file of derivedFiles()) expect({ path: file.path, content: read(file.path) }).toEqual(file);
});

test('only a well-formed analytics token is used', () => {
  for (const raw of [undefined, '   ', 'invalid!']) expect(resolveAnalyticsToken(raw)).toBeUndefined();
  expect(resolveAnalyticsToken(' 58CB1567d72b40d2b64ab9e9fb26eeb9 ')).toBe('58cb1567d72b40d2b64ab9e9fb26eeb9');
});
