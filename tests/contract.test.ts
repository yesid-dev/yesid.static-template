import { expect, test } from 'bun:test';
import { canonicalJson } from '@yesid/content-contract';
import { site } from '../src/lib/config/site.ts';
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { menuContract } from '../src/lib/content/contract.ts';
import { contentGroups, createCmsConfig } from '../src/lib/content/cms.ts';
import { loadCollections } from '../src/lib/content/collections.ts';
import { collections } from '../src/lib/content/registry.ts';
import { fixedPages } from '../src/lib/site-map.ts';
import { read, sampleSources } from './helpers.ts';

const contentFiles = contentGroups.flatMap((group) => group.files);
for (const { code } of site.languages) {
  for (const { name, contract } of contentFiles) {
    test(`${name}.${code}.json satisfies the contract and canonical ordering`, () => {
      const source = read(`src/lib/content/${name}.${code}.json`);
      expect(contract.safeParse(JSON.parse(source)).success).toBe(true);
      expect(source).toBe(canonicalJson(contract, source));
    });
  }
}
test('every content file on disk can be edited, and every editable file exists', () => {
  const expected = site.languages.flatMap(({ code }) => contentFiles.map(({ name }) => `${name}.${code}.json`)).sort();
  const onDisk = readdirSync(new URL('../src/lib/content/', import.meta.url)).filter((name) => name.endsWith('.json')).sort();
  expect(onDisk).toEqual(expected);
});
test('no content sits where the build cannot read it', () => {
  // The build only reads root JSON and <collection>/<entry>.<language>.md, so anything else would silently never publish.
  const root = 'src/lib/content';
  const languages = site.languages.map(({ code }) => code);
  const folders: string[] = collections.map(({ name }) => name);
  const readable = (path: string) => {
    const parts = path.split('/');
    if (parts.length === 1) return path.endsWith('.json');
    const language = /\.([^.]+)\.md$/.exec(path)?.[1];
    return parts.length === 2 && folders.includes(parts[0]) && language !== undefined && languages.includes(language);
  };
  const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .filter((path) => !path.endsWith('.ts') && !path.split('/').at(-1)!.startsWith('.'));
  expect(files.length).toBeGreaterThan(0);
  expect(files.filter((path) => !readable(path))).toEqual([]);
});
test('the editor follows the site: menu pages, shared text, footer pages, then the folders', () => {
  const named = (inFooter: boolean) => fixedPages.filter((page) => (page.inFooter ?? false) === inFooter).map(({ id }) => id as string);
  const inGroup = (group: string) => contentGroups.find(({ name }) => name === group)?.files.map(({ name }) => name) ?? [];
  expect(inGroup('pages')).toEqual(named(false));
  expect(inGroup('legal')).toEqual(named(true));
  expect(createCmsConfig().collections?.map(({ name }) => name)).toEqual([...contentGroups, ...collections].map(({ name }) => name));
});
test('structure is checked while owner wording stays unrestricted', () => {
  const source = JSON.parse(read(`src/lib/content/menu.${site.defaultLanguage}.json`));
  expect(menuContract.safeParse({ ...source, skip: 'A'.repeat(10000) }).success).toBe(true);
  expect(menuContract.safeParse({ ...source, skip: ' ' }).success).toBe(false);
  expect(menuContract.safeParse({ ...source, typo: 'x' }).success).toBe(false);
  const { skip, ...missing } = source;
  expect(menuContract.safeParse(missing).success).toBe(false);
});
test('the CMS config is plain YAML for this repository and its uploads folder', () => {
  const config = createCmsConfig();
  const yamlText = read('cms/config.yml');
  expect(yamlText).not.toMatch(/^\s*[&*]\w+/m);
  expect(Bun.YAML.parse(yamlText)).toEqual(config);
  expect(config.backend.repo).toBe(site.repository);
  expect(config.media_folder).toBe('static/images/uploads');
  expect(config.public_folder).toBe('/images/uploads');
});
test('all collections validate their contracts and shared fields', () => {
  const sources = sampleSources();
  const languages = site.languages.map(({ code }) => code);
  expect(() => loadCollections(collections, sources, languages)).not.toThrow();
});
test.if(collections.map(({ name }): string => name).includes('posts'))('a post saved by the editor in one language, with no photo or description, builds', () => {
  // The exact shape Sveltia CMS 0.261.0 wrote in a real editor run: unquoted date, empty optional fields.
  const saved = "---\ntitle: Été à Montréal\ndescription: Résumé\ndate: 2026-11-07\nphoto: ''\nphotoAlt: ''\n---\n\nCorps\n";
  const [post] = loadCollections(collections, { [`./posts/ete-a-montreal.${site.defaultLanguage}.md`]: saved }, site.languages.map(({ code }) => code));
  expect(post.slug).toBe('ete-a-montreal');
  expect(post.language).toBe(site.defaultLanguage);
});
