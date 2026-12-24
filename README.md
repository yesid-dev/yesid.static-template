# yesid.static-template

The invisible Foundation for a brochure or portfolio site: static SvelteKit 3, Svelte 5, TypeScript, languages, editable content, SEO and deploy checks. It has semantic HTML and no stylesheet, art or motion, because every client gets a Custom Design. E-commerce belongs on Shopify.

The sample business is fake. Publishing is off until a repository enables it, and refuses the sample domain and the sample mark. Licence: [MIT](LICENSE). Security reports: [SECURITY.md](SECURITY.md). Vocabulary: [GLOSSARY.md](GLOSSARY.md).

**How it works, and why:** the [Architecture wiki](https://yesid-dev.notion.site/4113e86306908194a644f493ac9ce7f7) covers the parts, content and editing, addresses and SEO, deployment and recovery, and the limits.

## Start a client site

You need Bun (`.bun-version`) and Node 26 or newer (`.node-version`).

1. Create a private repository: `gh repo create <owner>/<repo> --private --template yesid-dev/yesid.static-template --clone`. Then run `bun install --frozen-lockfile`.
2. Set the site's facts in `src/lib/config/site.ts`: domain, slug, repository, languages and Business Facts. Leave out what you don't know: nothing is published for a missing fact.
3. Replace `static/favicon.svg` with the client's mark, as paths with no text or linked files, and run `bun run icons`.
4. Fill `src/lib/content/<name>.<language>.json`, replace or remove the sample entries in `src/lib/content/posts/` and `projects/`, and shape what the Owner can edit in `src/lib/content/contract.ts`. Then run `bun run content:format`.
5. Run `bun run sync`. It writes `wrangler.jsonc`, `static/_headers` and `cms/config.yml` from the settings, pages and contracts. Commit them. Run it again after changing any of those.
6. Replace `src/lib/sections/` with the client's Custom Design. Routing, content and SEO don't depend on it.
7. Check with `bun run check` and `bun run test`, which builds first. `bun run dev` serves the site while you work.
8. Connect the editor: [docs/connect-a-client.md](docs/connect-a-client.md).

## Change what the site has

**A page:** add its row to the list in `src/lib/site-map.ts` and its `<id>.<language>.json` files, then sync. Addresses, navigation, language links, the sitemap and the editor follow. Changing the slug of a published page needs a redirect.

**A language:** add it to `languages` in the settings, a slug to every row in `src/lib/site-map.ts`, and every page's and shared file's JSON, then sync. The build stops on anything missing. A Blog Post may exist in only one language.

**A collection,** such as the sample Blog and Projects:

```ts
defineCollection({
  name: 'resources', label: 'Resources', listing: 'resources',
  contract: resourceContract, identifierField: 'name',
  metadata: (data) => ({ title: data.name, description: data.summary, body: data.body }),
  present: (data) => ({ ...data, html: renderMarkdown(data.body) })
});
```

1. Define its fields in `src/lib/content/contract.ts` and register it in `src/lib/content/registry.ts`.
2. Add its listing page like any other page, and its two views to `src/lib/sections/collections/index.ts`.
3. Put entries in `src/lib/content/<collection>/<entry>.<language>.md`, then sync.

- `identifierField` names the field a new entry's file name comes from. That name is its permanent address. A contract with a `title` doesn't need it.
- `metadata` says what every page needs: a title, a description, and optionally `body`, `image`, `imageAlt` and `published`. Only an article sets `published`.
- `present` prepares what the views show. Rich text must go through `renderMarkdown`, which sanitizes it.

To remove a collection, delete its registry entry, contract, views, folder, and its listing page's row and files, then sync. With none left, declare `collections: readonly CollectionDefinition[] = []` in the registry and set `collectionViews` to `{}`.

**JavaScript:** pages ship without it. A design that needs it changes `csr` in `src/routes/+layout.ts` and, on purpose, the test that no built page runs JavaScript.

## Publish

The site runs as an assets-only Cloudflare Worker in the client's own account, which must also hold the domain's DNS zone. Staging is a second Worker, at `staging.<domain>`; set `stagingHost` in the settings to use another host, whose zone must be in that account too. Create each Worker first, named as in `wrangler.jsonc`, then set these in the GitHub repository:

| Setting | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | secret | A token limited to the site's Worker, and its staging Worker if used |
| `CLOUDFLARE_ACCOUNT_ID` | secret | The client's account |
| `DEPLOY_ENABLED` | variable | `true`, once publishing is authorized |
| `STAGING_DEPLOY_ENABLED` | variable | `true`, to publish the `staging` branch to the staging Worker |
| `PUBLIC_CF_ANALYTICS_TOKEN` | variable | Optional: the client's Cloudflare Web Analytics token |

A push to `main` is checked, tested and published. If anything fails, the previous site stays up and an issue titled `Publishing failed` is opened. To undo a bad edit, revert its commit.
