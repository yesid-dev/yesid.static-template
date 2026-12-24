import type { SeoSettings } from './types.ts';

/** A neutral web manifest, with no colour or other design assumption. */
export function webManifest({ business, defaultLanguage }: SeoSettings, description: string | undefined): string {
  return JSON.stringify({
    name: business.name,
    short_name: business.name,
    description,
    lang: defaultLanguage,
    start_url: '/',
    scope: '/',
    display: 'browser',
    icons: [
      { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }
    ]
  }, null, 2) + '\n';
}
