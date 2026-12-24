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
  expect(businessJsonLd({ name: 'Client', practitionerName: 'Jane Doe' })).not.toHaveProperty('founder');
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
test('opening days never claim a closed day', () => {
  const hoursLine = (days: string[]) => llmsText({ ...settings, business: { name: 'Client', hours: [{ days, opens: '09:00', closes: '17:00' }] } }, [])
    .split('\n').find((line) => line.startsWith('- Hours'));
  expect(hoursLine(['Monday', 'Tuesday', 'Wednesday'])).toBe('- Hours: Monday to Wednesday, 09:00 to 17:00');
  expect(hoursLine(['Monday', 'Wednesday', 'Friday'])).toBe('- Hours: Monday, Wednesday, Friday, 09:00 to 17:00');
  expect(hoursLine(['Saturday'])).toBe('- Hours: Saturday, 09:00 to 17:00');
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
    imageUrl: 'https://client.example.test/images/uploads/cover.webp',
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

  // A page's own picture belongs to the page and its article, never to the business.
  const business = graph['@graph'].find((node) => node['@id'] === 'https://client.example.test/#business');
  expect(business).not.toHaveProperty('image');
  expect(business).not.toHaveProperty('founder');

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
  // A post's own headings sit below its title, and a comment in a code sample is left alone.
  const nested = llmsFullText(settings, [{ code: 'fr', label: 'Français', sections: [{ heading: 'Note', body: '# Un\n\n## Deux\n\n```sh\n# commentaire\n```\n\n#hashtag' }] }]);
  expect(nested).toContain('### Note\n\n#### Un\n\n#### Deux\n\n```sh\n# commentaire\n```\n\n#hashtag');

  const robots = robotsTxt({ origin: 'https://client.example.test', llmsUrl: 'https://client.example.test/llms.txt' });
  expect(robots).toContain('Sitemap: https://client.example.test/sitemap.xml');
  expect(robots).toContain('# LLMs: https://client.example.test/llms.txt');

  const manifest = JSON.parse(buildWebManifest({ name: 'Client', description: 'Desc', language: 'fr' }));
  expect(manifest.icons.map((i: { src: string }) => i.src)).toEqual(['/favicon.svg', '/apple-touch-icon.png']);
});
test('built discovery endpoints include llms-full.txt, manifest.webmanifest, and @graph JSON-LD', () => {
  expect(read('build/llms.txt')).toContain(`${site.origin}/llms-full.txt`);
  expect(read('build/llms-full.txt')).toContain(site.business.name);
  // Every page's own words, line by line. Headings move down a level or more, so they are left out here.
  const full = read('build/llms-full.txt');
  for (const { metadata } of sampleCatalog().entries) {
    for (const text of (metadata.body ?? '').split('\n').filter((row) => !/^ {0,3}#/.test(row))) expect(full).toContain(text);
  }
  expect(read('build/robots.txt')).toContain(`# LLMs: ${site.origin}/llms.txt`);
  const home = JSON.parse(read(`src/lib/content/home.${site.defaultLanguage}.json`));
  expect(JSON.parse(read('build/manifest.webmanifest'))).toMatchObject({ name: site.business.name, description: home.description });
  // A committed copy would go out of date with an Owner's next save, and block it.
  expect(existsSync('static/manifest.webmanifest')).toBe(false);
  const homeHtml = read('build/index.html');
  expect(homeHtml).toContain('"@graph"');
  expect(homeHtml).toContain('rel="manifest" href="/manifest.webmanifest"');
});
