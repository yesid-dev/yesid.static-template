import type { WebManifestInput } from './types.ts';

/** Builds a neutral, standards-compliant manifest.webmanifest with zero visual design assumptions. */
export function buildWebManifest(input: WebManifestInput): string {
  const manifest = {
    name: input.name,
    short_name: input.shortName ?? input.name,
    description: input.description,
    lang: input.language,
    start_url: input.startUrl ?? '/',
    scope: '/',
    display: 'browser',
    icons: [
      {
        src: '/favicon.svg',
        sizes: 'any',
        type: 'image/svg+xml'
      },
      {
        src: '/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png'
      }
    ]
  };
  return JSON.stringify(manifest, null, 2) + '\n';
}
