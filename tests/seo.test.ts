import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { site, type SiteSettings } from '../src/lib/config/site.ts';
import {
  buildJsonLdGraph,
  buildWebManifest,
  businessJsonLd,
  formatDocumentTitle,
  llmsFullText,
  llmsText,
  pageSeo,
  robotsTxt,
  sitemapXml
} from '#domains/seo/index.ts';
import { createSiteMap, fixedPages } from '../src/lib/site-map.ts';
import { read, sampleCatalog } from './helpers.ts';

const map = sampleCatalog().map;

const settings: SiteSettings = {
  ...site,
  origin: 'https://client.example.test',
  languages: [
    { code: 'fr', label: 'Français', ogLocale: 'fr_CA', shareImage: '/images/share-fr.jpg' },
    { code: 'en', label: 'English', ogLocale: 'en_CA' }
  ]
};
const alternates = [
  { language: 'fr', url: 'https://client.example.test/' },
  { language: 'en', url: 'https://client.example.test/en/' }
];

test('a page offers its other languages to crawlers, with the default as x-default', () => {
  const seo = pageSeo({ language: 'en', alternates }, settings);
  expect(seo.xDefault).toBe('https://client.example.test/');
  expect(seo.ogLocale).toBe('en_CA');
  expect(seo.ogLocaleAlternates).toEqual(['fr_CA']);
});
test('a post in one language advertises no other language', () => {
  const seo = pageSeo({ language: 'en', alternates: [alternates[1]] }, settings);
  expect(seo.xDefault).toBeUndefined();
  expect(seo.ogLocaleAlternates).toEqual([]);
});
test('the language share card has its size stated, and a page image replaces it', () => {
  expect(pageSeo({ language: 'fr', alternates }, settings).image).toEqual({ url: 'https://client.example.test/images/share-fr.jpg', width: 1200, height: 630 });
  expect(pageSeo({ language: 'fr', alternates, image: '/images/uploads/cover.webp' }, settings).image).toEqual({ url: 'https://client.example.test/images/uploads/cover.webp' });
  expect(pageSeo({ language: 'en', alternates }, settings).image).toBeUndefined();
});
test('structured data states only the facts it was given', () => {
  const facts = { name: 'Client', type: 'Plumber', hours: [{ days: ['Monday', 'Tuesday'], opens: '09:00', closes: '17:00' }] };
  const data = businessJsonLd(facts, { url: 'https://client.example.test/', description: 'Text' });
  expect(data['@type']).toBe('Plumber');
  expect(data['@id']).toBe('https://client.example.test/#business');
  expect(data.openingHoursSpecification).toEqual([{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday'], opens: '09:00', closes: '17:00' }]);
  expect(businessJsonLd({ name: 'Client' })).toEqual({ '@context': 'https://schema.org', '@type': 'Organization', name: 'Client' });
});
test('the sitemap names x-default on every translated page', () => {
  const xml = sitemapXml(createSiteMap(site, fixedPages), site);
  expect(xml).toContain(`hreflang="x-default" href="${site.origin}/"`);
});
test('llms.txt lists pages by title and description, under each language, and states the facts', () => {
  const text = llmsText({ ...settings, business: { name: 'Client', email: 'hello@example.test' } }, [{ language: 'fr', title: 'À [propos]', description: 'Une\nligne <b>', url: 'https://client.example.test/a-propos/' }]);
  expect(text).toContain('## Français');
  expect(text).toContain('- [À \\[propos\\]](https://client.example.test/a-propos/): Une ligne \\<b\\>');
  expect(text).not.toContain('## English');
  expect(text).toContain('- Email: hello@example.test');
});
test('generated pages carry the social metadata, and crawlers may read the noindex on the admin page', () => {
  for (const { code, ogLocale } of site.languages) {
    const html = read(`build${decodeURI(map.path('home', code)!)}index.html`);
    expect(html).toContain('hreflang="x-default"');
    if (ogLocale) expect(html).toContain(`property="og:locale" content="${ogLocale}"`);
    expect(html).toContain('name="twitter:card"');
  }
  expect(read('build/robots.txt')).not.toContain('Disallow');
  expect(read('build/llms.txt')).not.toMatch(/\[home \(/);
});
test('pages kept out of search do not advertise a canonical address or business data', () => {
  const html = read('build/404.html');
  expect(html).not.toContain('rel="canonical"');
  expect(html).not.toContain('application/ld+json');
});
test('every configured icon and share card is a real file', () => {
  const files = [...(site.icons ?? []).map(({ href }) => href), ...site.languages.flatMap(({ shareImage }) => shareImage ?? [])];
  for (const path of files) expect(existsSync(`static${path}`)).toBe(true);
});
test('document title deduplicates brand, @graph closes all @id references, and sitemap excludes noindex with valid lastmod', () => {
  expect(formatDocumentTitle('Home', 'Client')).toBe('Home | Client');
  expect(formatDocumentTitle('Client | Mobile Massage', 'Client')).toBe('Client | Mobile Massage');

  const graph = buildJsonLdGraph({
    origin: 'https://client.example.test',
    canonical: 'https://client.example.test/blog/note/',
    language: 'fr',
    languages: ['fr', 'en'],
    title: 'Note | Client',
    description: 'Summary',
    business: { name: 'Client', practitionerName: 'Jane Doe', email: 'bonjour@client.example.test' },
    breadcrumbs: [
      { name: 'Home', url: 'https://client.example.test/' },
      { name: 'Note', url: 'https://client.example.test/blog/note/' }
    ],
    faq: [{ question: 'How?', answer: 'Easily.' }],
    article: { headline: 'Note', description: 'Summary', datePublished: '2026-11-06' }
  });
  const ids = new Set(graph['@graph'].map((node) => node['@id']).filter(Boolean));
  expect(ids.has('https://client.example.test/#business')).toBe(true);
  expect(ids.has('https://client.example.test/#practitioner')).toBe(true);
  expect(ids.has('https://client.example.test/#website')).toBe(true);
  expect(ids.has('https://client.example.test/blog/note/#webpage')).toBe(true);
  expect(ids.has('https://client.example.test/blog/note/#breadcrumb')).toBe(true);
  expect(ids.has('https://client.example.test/blog/note/#faq')).toBe(true);
  expect(ids.has('https://client.example.test/blog/note/#article')).toBe(true);

  const mapWithNoindex = createSiteMap(settings, [
    ...fixedPages,
    { id: 'manage', kind: 'fixed', inFooter: true, noindex: true, slugs: { fr: 'gerer', en: 'manage' } }
  ]);
  const xml = sitemapXml(mapWithNoindex, settings, { defaultLastmod: '2026-12-15' });
  expect(xml).toContain('<lastmod>2026-12-15</lastmod>');
  expect(xml).not.toContain('/gerer/');
  expect(xml).not.toContain('/manage/');

  const full = llmsFullText(settings, [{ code: 'fr', label: 'Français', sections: [{ heading: 'Accueil', body: 'Bienvenue' }] }]);
  expect(full).toContain('## Verified facts');
  expect(full).toContain('### Accueil');

  const robots = robotsTxt({ origin: 'https://client.example.test', llmsUrl: 'https://client.example.test/llms.txt' });
  expect(robots).toContain('Sitemap: https://client.example.test/sitemap.xml');
  expect(robots).toContain('# LLMs: https://client.example.test/llms.txt');

  const manifest = JSON.parse(buildWebManifest({ name: 'Client', description: 'Desc', language: 'fr' }));
  expect(manifest.icons.map((i: { src: string }) => i.src)).toEqual(['/favicon.svg', '/apple-touch-icon.png']);
});
test('built discovery endpoints include llms-full.txt, manifest.webmanifest, and @graph JSON-LD', () => {
  expect(read('build/llms.txt')).toContain(`${site.origin}/llms-full.txt`);
  expect(read('build/llms-full.txt')).toContain(site.business.name);
  expect(read('build/robots.txt')).toContain(`# LLMs: ${site.origin}/llms.txt`);
  expect(JSON.parse(read('build/manifest.webmanifest')).name).toBe(site.business.name);
  const homeHtml = read('build/index.html');
  expect(homeHtml).toContain('"@graph"');
  expect(homeHtml).toContain('rel="manifest" href="/manifest.webmanifest"');
});
