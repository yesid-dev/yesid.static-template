# yesid.static-template

The invisible Foundation for a brochure or portfolio site: static SvelteKit 3, Svelte 5, TypeScript, languages, editable content, SEO and deploy checks. Every client gets a Custom Design. This repository intentionally has semantic HTML with no stylesheet, art, motion or visual identity. E-commerce belongs on Shopify.

The sample business is fake. `example.invalid` cannot be a production destination. Deployment is disabled unless explicitly enabled in GitHub. Licence: [MIT](LICENSE). Security reports: see [SECURITY.md](SECURITY.md).

## Documentation

- [Architecture](https://yesid-dev.notion.site/4113e86306908194a644f493ac9ce7f7): how the Foundation works, checked against this repository. It covers the system and its parts, setup and testing, content and editing, routing and SEO, deployment and recovery, and the decisions and limits behind them.

## Start a client site

1. Create a private client repository from this starter with `gh repo create <owner>/<repo> --private --template yesid-dev/yesid.static-template --clone`. Install Bun 1.4.4 and Node 24 (`.node-version` pins the tested patch). Run `bun install --frozen-lockfile`.
2. Edit `src/lib/config/site.ts`, the one file for what the site says about itself: `SITE_DOMAIN`, `slug`, `repository`, Active Languages, default language and Business Facts. Facts appear once here and feed visible contact details, `@graph` JSON-LD, and `llms.txt` / `llms-full.txt`. Omit unknown facts. Then run `bun run sync`, which writes every file derived from settings: `wrangler.jsonc` (production and staging Worker names and custom-domain routes), `static/_headers` (HSTS, CSP, cache rules, staging `noindex`) and `cms/config.yml`. Tests check exact agreement, and `bun run sync --check` does it alone. Publishing refuses the sample `example.invalid` origin.
3. Optional client-owned analytics: set GitHub repo variable `PUBLIC_CF_ANALYTICS_TOKEN` to the client's Cloudflare Web Analytics beacon token so production traffic reports directly to their Cloudflare account (cookie-free, automatically disabled on staging and `/admin/`).
4. Fill `src/lib/content/<name>.<language>.json`, one file per place on the site. The editor follows the site: the menu's pages, everything seen on every page (menu, footer, error page), then the footer's pages. Define the client's editable content shape in `contract.ts`, then run `bun run content:format` and `bun run sync`. Commit content and `cms/config.yml` together. Structure is checked; the Owner controls wording.
5. Replace `src/lib/sections/` with the client's Custom Design. Header, page, footer and error markup live there. Admin markup lives in its route. Keep the content, Site Map and SEO interfaces intact. This starter depends on no design system: Foundation code carries no design, and a test keeps `@yesid/content-contract` as its only `@yesid` package.
6. Add a Fixed Page with one row in `src/lib/site-map.ts`: its id, its name in the editor, a slug per language, and `inFooter` when it belongs in the footer rather than the menu. Add its `<id>.<language>.json` files and run `bun run sync`. All paths, navigation, canonical URLs, language switches, prerender entries, hreflang, sitemap output and editor entries come from that row. A slug change needs a redirect before publication.
7. To add a language, add its code and label to settings, its Fixed Page and shared JSON files and a translated slug for every Fixed Page. No matcher, route, switcher, sitemap or error-page language list needs editing. Missing fixed content or slugs fail the build. An untranslated Blog Post is simply absent from that language.
8. Connect the client to Login by following [docs/connect-a-client.md](docs/connect-a-client.md). `/admin/` uses a noindex meta refresh and visible link to `https://login.yesid.dev/<slug>/`. There is no local CMS, authentication code or frontend secret. Owners and Employees need no GitHub account. Do not test the sample login URL.
9. Run `bun run check`, `bun run test`, and `bun run build`. Tests build first so generated-output checks cannot pass against stale HTML. `bun test tests` runs just the test cases when a current build already exists. `bun run dev` opens the development server when needed.
10. **Domain & Cloudflare ownership:** Recommend **Cloudflare Registrar** (wholesale pricing including `.ca`, no GoDaddy/upsell registrars). Have the client invite the Operator to their own Cloudflare account as **Administrator** (`Manage Account > Members > Invite`, never Super Administrator, zero password sharing) so DNS, `www.` -> apex `301` redirect, free Email Routing, cookie-free Web Analytics, and the client's assets-only Worker (`custom_domain: true`) all stay under the client's ownership at $0/month. Have the Operator create the client's assets-only Worker separately, then add repository secrets named `CLOUDFLARE_API_TOKEN` (limited to that existing Worker) and `CLOUDFLARE_ACCOUNT_ID` through GitHub settings. Set `DEPLOY_ENABLED=true` only when deployment is authorized. The deploy workflow checks and builds `main` in a job with no Cloudflare secrets, then a second job installs without dependency scripts and invokes the pinned Wrangler with an explicit Worker name on that exact output. It never enumerates Workers or manages account resources. A failure keeps the previous site up and opens or comments on an issue titled `Publishing failed`, then assigns it to the repository owner; a refused assignment only warns. This workflow has never run a real upload from this repository; the same design runs on the pioneer site.

## Repeatable collections

Blog and Projects are examples registered in `src/lib/content/registry.ts`. A collection defines its name, CMS label, listing page, Content Contract, metadata mapping and presentation data. The shared pipeline discovers its files, validates content and shared fields, ties translations together, generates paths and supplies listings. It has no required date, photo, title or body field. The metadata mapping says what every page needs from whichever fields the collection owns: a title and a description, and optionally `body` (its full text for `llms-full.txt`), `image` and `imageAlt` (its link preview) and `published`. A `published` date makes the entry an article in search data and dates it in the sitemap; leave it out for any other kind of date, such as an event's day. The page, its head, the sitemap and both llms files read the one description the catalog builds from this.

```ts
const resources = defineCollection({
  name: 'resources', label: 'Resources', listing: 'resources',
  contract: resourceContract, identifierField: 'name',
  metadata: (data) => ({ title: data.name, description: data.summary }),
  present: (data) => data
});
```

To add a collection:

1. Define its editable fields in `content/contract.ts` using the released Content Contract builders.
2. Register it in `content/registry.ts`. `present` prepares whatever its Custom Design needs; call the shared `renderMarkdown` for rich text that will render as HTML. Other text stays escaped by Svelte. A contract without a `title` field must name its `identifierField`, the field the editor makes a new entry's file name from; otherwise the editor uses a random code, which would become the address. An optional `slug(data, key)` callback can derive public slugs from content instead. Its text is normalized and capped like a file name, but those addresses move when that content changes, and entries whose callback slugs collide all get codes.
3. Add a listing Fixed Page and its `<listing>.<language>.json` files, just like any other Fixed Page.
4. Add the collection's detail and listing components under `sections/collections/` and register them in that directory's `index.ts`. This registry is checked against the collection names. The shared route requires no edits.
5. Add entries at `src/lib/content/<collection>/<entry>.<language>.md`, then run `bun run sync`, check, test and build. File discovery, CMS folder registration, routes, hreflang and sitemap need no additional collection list.

To remove a collection, delete its registry entry, contract, views and folder, then its listing page's row in the Site Map and its content files. Run `bun run sync`. A site with no collection at all is fine: type it as `collections: readonly CollectionDefinition[] = []` in the registry, with `collectionViews = {}`.

Storage follows the released package: one YAML-frontmatter Markdown file per entry language, one level below the collection folder. Arbitrary nested content fields are supported by its contract. This is not a page builder, a relational CMS or a plugin system. New content types still need their own fields and Custom Design; infrastructure code stays unchanged. A contract without a `body` field uses only frontmatter and leaves the document body empty.

An entry filename identifies the same item across translations. Collection names namespace identities, so Blog and Projects may use the same filename. Public paths are `<translated listing slug>/<entry file name>/`. The editor names the file from the title once, when the entry is first saved, so editing a title later never moves a published address, and every language of an entry uses the same file name, for example `/blog/premiere-note/` and `/en/blog/premiere-note/`. Missing translations never advertise a page. Two entries may share a title, because their file names differ. An address depends only on the entry's own file name and the site's settings, never on other entries, so adding, editing or deleting one entry never moves another. A plain file name, the kind the editor makes (lowercase, no `--`, at most 80 bytes), is its own address. Any other file name, or a plain one that a Fixed Page or the site's own routes use in any language, gets `--` and a 16-character code made from its identity, the same in every language. Every address segment, Fixed Page slugs included, is kept within 80 bytes; the full title stays in the content. Two different entries landing on the same coded address would stop the build with `Duplicate page path`, which a 64-bit code makes practically impossible. A missing collection folder may be empty, while an unregistered content folder, invalid file or shared-field disagreement fails the build.

An Owner's save should never stop later saves from publishing. A dead link, dead anchor or deleted photo in their content only warns in the build log, and a malformed link keeps its text without an address. A test reads the static `href` and `src` values in each `.svelte` file's markup, through Svelte's own parser, so a design's own typo still fails. It checks root-relative and same-site links, with any query or fragment dropped and percent-encoding decoded. Relative links, and links a design builds in an expression, `{@html}`, a spread or attribute shorthand, aren't covered: take those from the Site Map.

Blog retains title, description, date, optional cover photo, photo description and Markdown body. Projects instead uses name, summary, services and body, without a date or photo. Their fields, detail markup, listing markup and ordering remain separate. Shared values are discovered from the package's generated field metadata, including nested lists, rather than a hardcoded date/photo list.

Markdown becomes HTML at build time through Marked with raw HTML removed, followed by the sanitize-html allowlist. Login guarantees which files change and who changes them, not what they say, so a Site connects to Login only while it keeps this build-time sanitizing and keeps its previous site up when a build fails; see [docs/connect-a-client.md](docs/connect-a-client.md). Photos upload to `static/images/uploads` and are served from `/images/uploads`. The editor renames a photo to plain characters, converts it to WebP and caps it at 2048 pixels before it uploads, so no build step resizes images.

**Login rules:** a save only reaches the repository when its path matches the rules Login owns: root JSON, one-level collection Markdown in any folder a collection name can be, and raster uploads. `@yesid/content-contract` carries those rules, so `bun run sync` and the tests stop on a slug or a path Login can't save, and name it. A new collection needs no Login change. The template tests cover content create, edit and delete through the public catalog interface. They don't prove a real save through live Login, so do not reuse a real client's domain or membership to test one. Keep this repository's deployment disabled while testing dummy content.


## Link previews, icons and structured data

Set these in `config/site.ts`. All are optional, and nothing is emitted for a value that is absent.

- `languages[].shareImage`: a 1200 x 630 file in `static/`, per language. A Blog Post's cover replaces it on that post. Keep editable text and phone numbers off the card, because they go stale when an Owner edits. Open the image, then test the real link on a phone in each language.
- `languages[].ogLocale`: the Open Graph locale.
- `icons`: icon files in `static/`. Every site serves `/favicon.ico` at its root beside its SVG icon, because icon services, and Plausible's site list through them, read only that file. The mark itself is part of the Custom Design: replace `static/favicon.svg` with the client's mark, then run `bun run icons`, which generates `static/favicon.ico` with 16, 32 and 48 px images. Any shape works: a wide or tall mark is centred in square images. The mark must be self-contained, because rendering uses no fonts and no other files: convert text to paths and embed images as data URIs, or the command stops and says which. A test fails if the two files don't match, and publishing refuses the starter's placeholder artwork. Touch icons and other sizes are per client.
- `business.type`: a schema.org type, kept in code and out of the editor. `business.hours` feeds structured data from one place.

## Static output and 404 limit

The strict static adapter writes complete pages under `build/`, plus `sitemap.xml`, `robots.txt`, `llms.txt`, `manifest.webmanifest`, `admin/index.html` and exactly `404.html`. Cloudflare configuration uses `404-page` handling. Client-side rendering is disabled, so content and language navigation work without JavaScript. A Custom Design that needs it changes `csr` in `src/routes/+layout.ts`, and the test `no built page runs JavaScript` in `tests/build.test.ts`, which fails on purpose until then. That test reads each built page the way a browser does (parse5) and allows only inline JSON-LD; it also refuses a script or module preload inside a `<template>` or SVG, which errs on the strict side. A `<noscript>`'s contents are text to a browser that runs scripts, and to this test.

A single static `404.html` cannot select a language from an unknown request URL without JavaScript or request-time logic. The file therefore presents every configured language's message and correct home link, marked with that language. Its document language is the default. This is the explicit limitation of the assets-only, single-file requirement. No request-time Worker or fallback JavaScript was added.

## Ownership and maintenance

- `config/site.ts`: Business Facts and settings.
- `config/target.ts`: the address and Worker a build is for, production or staging, chosen by `SITE_ENV`. The upload reads the address inside the build and refuses one made for the other target.
- `site-map.ts` and `collection-catalog.ts`: the list of Fixed Pages, page identities, translated paths, available translations, queries and the one description of each page.
- `content/contract.ts`: editable shape, inferred types and CMS fields, using released `@yesid/content-contract`, whose folders also carry each collection's `identifierField`.
- `content/collections.ts`: generic parsing and contract-derived shared-field checks.
- `content/registry.ts`: collection definitions and typed presentation data.
- `content/index.ts`: build-time discovery and validation.
- `domains/seo/`: `createSeo(settings, pages)` returns every page's head, the sitemap, `robots.txt`, both llms files and the manifest. It states only given Business Facts. `src/lib/seo.ts` holds this site's one instance and `components/Seo.svelte` renders a head.
- `sections/`: replaceable Custom Design markup.
- `.github/workflows/`: CI and the separately gated deployment job. Every action is pinned by SHA; checkout retains no credentials.

No `.env.example` is needed. Deployment credentials belong only in GitHub secrets. A failed check or build prevents asset upload and opens the failure issue. For a bad content edit, revert the responsible commit, run the checks and republish through the authorized workflow. Test restore and Cloudflare rollback during the first real client's launch, not against this sample.

`@yesid/i18n-core` and `@yesid/seo-kit` from `yesid.design` are deliberately not installed: the Site Map already owns routing, and seo-kit brings token and image-generation peers this Foundation does not need.

Potential future packages, after another client proves the interfaces: the Site Map and translation availability model, safe Markdown/post ingestion, facts-only SEO and static-output verification helpers. Nothing is extracted here. The Content Contract is already a released package.

Administrators can publish a specific SHA or branch with `gh workflow run deploy-now.yml -R <owner>/<repo> -f ref=<sha>`. This bypasses the automatic deployment gate, requires both Cloudflare repository secrets, and shares the automatic deployment queue.
