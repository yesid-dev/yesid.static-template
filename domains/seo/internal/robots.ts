import type { RobotsInput } from './types.ts';

/**
 * Generates robots.txt. Keeps /admin/ crawlable so search engines read its meta noindex tag.
 */
export function robotsTxt({ origin, llmsUrl, disallow = [] }: RobotsInput): string {
  const lines = ['User-agent: *', 'Allow: /'];
  for (const path of disallow) {
    lines.push(`Disallow: ${path}`);
  }
  lines.push(`Sitemap: ${new URL('/sitemap.xml', origin).href}`);
  if (llmsUrl) {
    lines.push(`# LLMs: ${llmsUrl}`);
  }
  return lines.join('\n') + '\n';
}
