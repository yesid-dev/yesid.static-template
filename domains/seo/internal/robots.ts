import type { SeoSettings } from './types.ts';

/** Nothing is disallowed: `/admin/` says noindex itself, and a blocked page's noindex can't be read. */
export const robotsTxt = ({ origin }: SeoSettings): string => [
  'User-agent: *',
  'Allow: /',
  `Sitemap: ${new URL('/sitemap.xml', origin).href}`,
  `# LLMs: ${new URL('/llms.txt', origin).href}`,
  ''
].join('\n');
