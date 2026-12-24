import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { createSeo, type SeoPage, type SeoSettings } from '#domains/seo/index.ts';
import { builtSite as site } from '../src/lib/config/target.ts';
import { read, sampleCatalog } from './helpers.ts';

const map = sampleCatalog().map;

const origin = 'https://client.example.test';
const settings: SeoSettings = {
  origin,
  defaultLanguage: 'fr',
  languages: [
    { code: 'fr', label: 'Français', ogLocale: 'fr_CA', shareImage: '/images/share-fr.jpg' },
    { code: 'en', label: 'English', ogLocale: 'en_CA' }
  ],
  business: { name: 'Client' }
};
const home = { name: 'Accueil', url: `${origin}/` };
const page = (more: Partial<SeoPage> = {}): SeoPage => ({
  language: 'fr', url: home.url, title: 'Accueil', description: 'Résumé', noindex: false, inFooter: false, trail: [home],
  alternates: [{ language: 'fr', url: `${origin}/` }, { language: 'en', url: `${origin}/en/` }], ...more
});
const english = page({ language: 'en', url: `${origin}/en/`, title: 'Home', trail: [{ name: 'Home', url: `${origin}/en/` }] });
const post = page({
  url: `${origin}/blog/note/`, title: 'Note', description: 'Une note', published: '2026-11-06',
  trail: [home, { name: 'Note', url: `${origin}/blog/note/` }], alternates: [{ language: 'fr', url: `${origin}/blog/note/` }]
});
const seoFor = (more: Partial<SeoSettings> = {}, pages: readonly SeoPage[] = [page(), english, post]) => createSeo({ ...settings, ...more }, pages);
const headOf = (item: SeoPage, more: Partial<SeoSettings> = {}) => {
  const head = seoFor(more).head(item);
  return {
    ...head,
    all: (key: string) => head.meta.filter(({ name, property }) => (name ?? property) === key).map(({ content }) => content),
    link: (hreflang: string) => head.links.find((link) => link.hreflang === hreflang)?.href,
    graph: head.jsonLd ? JSON.parse(head.jsonLd)['@graph'] as Record<string, unknown>[] : []
  };
};

test('a page offers its other languages to crawlers, with the default as x-default', () => {
  const head = headOf(english);
  expect(head.links[0]).toEqual({ rel: 'canonical', href: `${origin}/en/` });
  expect(head.link('fr')).toBe(`${origin}/`);
  expect(head.link('x-default')).toBe(`${origin}/`);
  expect(head.all('og:locale')).toEqual(['en_CA']);
  expect(head.all('og:locale:alternate')).toEqual(['fr_CA']);
});
test('a post in one language advertises no other language', () => {
  const head = headOf({ ...post, language: 'en', alternates: [{ language: 'en', url: post.url }] });
  expect(head.link('x-default')).toBeUndefined();
  expect(head.all('og:locale:alternate')).toEqual([]);
});
test('the language share card has its size stated, and a page picture with its own description replaces it', () => {
  const card = headOf(page());
  expect(card.all('og:image')).toEqual([`${origin}/images/share-fr.jpg`]);
  expect([...card.all('og:image:width'), ...card.all('og:image:height')]).toEqual(['1200', '630']);
  expect(card.all('og:image:alt')).toEqual(['Résumé']);
  const cover = headOf({ ...post, image: '/images/uploads/cover.webp', imageAlt: 'Une table au soleil' });
  expect(cover.all('og:image')).toEqual([`${origin}/images/uploads/cover.webp`]);
  expect(cover.all('og:image:width')).toEqual([]);
  expect([...cover.all('og:image:alt'), ...cover.all('twitter:image:alt')]).toEqual(['Une table au soleil', 'Une table au soleil']);
  expect(headOf({ ...post, image: '/images/uploads/cover.webp' }).all('og:image:alt')).toEqual(['Une note']);
  // Whatever an Owner saves as a photo, the build goes on and a link preview only ever names a web address.
  for (const image of ['http://[', 'javascript:alert(1)', 'data:text/html,x', '   ']) {
    expect(headOf({ ...post, image }).all('og:image')).toEqual([`${origin}/images/share-fr.jpg`]);
    expect(JSON.stringify(headOf({ ...post, image }).graph)).not.toMatch(/javascript:|data:/);
  }
  const none = headOf(english);
  expect(none.all('og:image')).toEqual([]);
  expect(none.all('twitter:card')).toEqual(['summary']);
});
test('a title names the business once', () => {
  expect(headOf(page()).title).toBe('Accueil | Client');
  expect(headOf(page({ title: 'Client, plombier' })).title).toBe('Client, plombier');
});
test('only a page with a published date is an article', () => {
  expect(headOf(post).all('og:type')).toEqual(['article']);
  expect(headOf(post).all('article:published_time')).toEqual(['2026-11-06']);
  expect(headOf(post).graph.find((node) => node['@type'] === 'BlogPosting')).toMatchObject({ headline: 'Note', datePublished: '2026-11-06' });
  expect(headOf(page()).all('og:type')).toEqual(['website']);
  expect(headOf({ ...post, published: 'bientôt' }).all('og:type')).toEqual(['website']);
  expect(headOf(page()).graph.some((node) => node['@type'] === 'BlogPosting')).toBe(false);
});
test('structured data states only the facts it was given', () => {
  const business = (facts: SeoSettings['business'], item = page()) => headOf(item, { business: facts }).graph[0];
  const id = { '@id': `${origin}/#business`, url: `${origin}/`, description: 'Résumé', logo: `${origin}/apple-touch-icon.png` };
  expect(business({ name: 'Client' })).toEqual({ '@type': 'Organization', name: 'Client', ...id });
  expect(business({ name: 'Client', type: 'Plumber', hours: [{ days: ['Monday', 'Tuesday'], opens: '09:00', closes: '17:00' }] })).toEqual({
    '@type': 'Plumber', name: 'Client', ...id,
    openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday'], opens: '09:00', closes: '17:00' }]
  });
  // The business is described by its home page, and a post's picture belongs to the post. No fact names a founder.
  const onAPost = business({ name: 'Client', practitionerName: 'Jane Doe' }, { ...post, image: '/images/uploads/cover.webp' });
  expect(onAPost).toEqual({ '@type': 'Organization', name: 'Client', ...id });
});
test('every reference in the structured data points inside it', () => {
  const { graph } = headOf(post, { business: { name: 'Client', practitionerName: 'Jane Doe' } });
  const ids = graph.map((node) => node['@id']);
  const references: unknown[] = [];
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object') return;
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === '@id') references.push((value as Record<string, unknown>)['@id']);
    Object.values(value).forEach(visit);
  };
  visit(graph);
  expect(references.length).toBeGreaterThan(0);
  for (const reference of references) expect(ids).toContain(reference);
  expect(ids).toContain(`${origin}/#practitioner`);
});
test('a hidden page says noindex and nothing else', () => {
  for (const hidden of [{ title: 'Introuvable', description: 'Oups', noindex: true as const }, page({ noindex: true })]) {
    const head = seoFor().head(hidden);
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, nofollow' });
    expect(head.meta).toHaveLength(2);
    expect(head.links).toEqual([]);
    expect(head.jsonLd).toBeUndefined();
  }
});
test('the sitemap lists indexable pages in every language, and dates only the ones that have a date', () => {
  const hidden = page({ url: `${origin}/gerer/`, noindex: true });
  const xml = seoFor({}, [page(), post, { ...post, url: `${origin}/blog/a&b/`, published: 'bientôt' }, hidden]).sitemap();
  expect(xml).toContain(`<url><loc>${origin}/</loc><xhtml:link rel="alternate" hreflang="fr" href="${origin}/"/>`);
  expect(xml).toContain(`hreflang="x-default" href="${origin}/"`);
  expect(xml).toContain(`<loc>${post.url}</loc><lastmod>2026-11-06</lastmod>`);
  expect([...xml.matchAll(/<lastmod>/g)]).toHaveLength(1);
  expect(xml).toContain('/blog/a&amp;b/');
  expect(xml).not.toContain('/gerer/');
});
test('llms.txt lists pages by title and description, under each language, and states the facts', () => {
  const text = seoFor({ business: { name: 'Client', email: 'hello@example.test' } }, [
    page(), page({ url: `${origin}/a-propos/`, title: 'À [propos]', description: 'Une\nligne <b>' }),
    page({ url: `${origin}/conditions/`, title: 'Conditions', inFooter: true }), page({ url: `${origin}/gerer/`, title: 'Gérer', noindex: true })
  ]).llms();
  expect(text).toStartWith('# Client\n\n> Résumé\n');
  expect(text).toContain('## Français');
  expect(text).toContain(`- [À \\[propos\\]](${origin}/a-propos/): Une ligne \\<b\\>`);
  expect(text).not.toContain('## English');
  expect(text).toContain(`## Optional\n- [Conditions]`);
  expect(text).not.toContain('Gérer');
  expect(text).toContain('- Email: hello@example.test');
});
test('llms-full.txt carries full texts, and nothing in one reads as another page', () => {
  const full = (body: string) => seoFor({ business: { name: 'Client', phone: '+1' } }, [{ ...post, body }]).llmsFull();
  const textOf = (body: string) => full(body).split('### Note\n\nUne note\n\n')[1];
  const end = `\n\nURL: ${post.url}\n`;
  expect(full('Texte')).toContain('## Verified facts\n- Phone: +1');
  expect(textOf('# Un\n\n## Deux\n\nTrois\n---\n\n#hashtag')).toBe(`#### Un\n\n#### Deux\n\n#### Trois\n\n#hashtag${end}`);
  // Code stays as written, whatever its fence, and an open one is closed before the next page.
  for (const code of ['```sh\n# commentaire\n```', '````md\n```\n# dedans\n```\n````', '```\n~~~\n```', '```echo``` en ligne']) {
    expect(textOf(`${code}\n\n# Après`)).toBe(`${code}\n\n#### Après${end}`);
  }
  expect(textOf('~~~\n# ouvert')).toBe(`~~~\n# ouvert\n~~~${end}`);
});
test('opening days never claim a closed day', () => {
  const hoursLine = (days: string[]) => seoFor({ business: { name: 'Client', hours: [{ days, opens: '09:00', closes: '17:00' }] } }).llms()
    .split('\n').find((line) => line.startsWith('- Hours'));
  expect(hoursLine(['Monday', 'Tuesday', 'Wednesday'])).toBe('- Hours: Monday to Wednesday, 09:00 to 17:00');
  expect(hoursLine(['Monday', 'Wednesday', 'Friday'])).toBe('- Hours: Monday, Wednesday, Friday, 09:00 to 17:00');
  expect(hoursLine(['Saturday'])).toBe('- Hours: Saturday, 09:00 to 17:00');
});
test('robots.txt blocks nothing and names the sitemap and llms.txt', () => {
  expect(seoFor().robots()).toBe(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n# LLMs: ${origin}/llms.txt\n`);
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
test('built discovery endpoints include llms-full.txt, manifest.webmanifest, and @graph JSON-LD', () => {
  expect(read('build/llms.txt')).toContain(`${site.origin}/llms-full.txt`);
  expect(read('build/llms-full.txt')).toContain(site.business.name);
  // Each page is there by its address: what an Owner wrote must never decide this test.
  const full = read('build/llms-full.txt');
  for (const { url } of map.rows) expect(full).toContain(`\nURL: ${url}\n`);
  expect(read('build/robots.txt')).toContain(`# LLMs: ${site.origin}/llms.txt`);
  const home = JSON.parse(read(`src/lib/content/home.${site.defaultLanguage}.json`));
  expect(JSON.parse(read('build/manifest.webmanifest'))).toMatchObject({ name: site.business.name, description: home.description });
  // A committed copy would go out of date with an Owner's next save, and block it.
  expect(existsSync('static/manifest.webmanifest')).toBe(false);
  const homeHtml = read('build/index.html');
  expect(homeHtml).toContain('"@graph"');
  expect(homeHtml).toContain('rel="manifest" href="/manifest.webmanifest"');
});
