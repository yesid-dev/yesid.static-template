# Connect a site to Login

Owners and Employees edit at `login.yesid.dev/<slug>/`, a separate service. A new Site needs no code change there. The Operator adds the Site and its people, using Login's own instructions.

## What a Site must keep

Login decides which files change and who changes them, not what they say. A Site stays connected only while it keeps both of these from the Foundation:

- Markdown is sanitized at build time by `renderMarkdown`, and all other Owner text stays escaped.
- A failed check or build publishes nothing, so the previous site stays up, and opens an issue titled `Publishing failed`.

A Custom Design that renders Owner text another way, or another publishing setup, must keep the same two guarantees.

## In this repository

1. Choose the `slug` in `src/lib/config/site.ts`: lowercase letters, digits, dots and hyphens, up to 63 characters, starting with a letter or a digit. `bun run sync` refuses one Login can't serve. Login also refuses the slug of any Site that has left it, which only Login knows.
2. Run `bun run sync` and push `cms/config.yml` to `main`. Login reads it from there.
3. The Operator gives Login's GitHub App access to this one repository, then adds the Site and its Owner.

Never commit a person's private address or an installation ID to any repository, nor a Client's facts to this public template.

## Prove it

- [ ] At `login.yesid.dev/<slug>/`, a code arrives by email and the editor opens with the Site's own sections.
- [ ] A one-line edit creates a commit on `main`, and the site publishes it.
- [ ] A new Blog Post with an accented title and a phone photo saves.
- [ ] Someone who isn't a Member gets no access.
- [ ] `<site>/admin/` leads to the editor, and `<site>/favicon.ico` is the Client's mark.

## When it doesn't work

| What you see | Likely cause |
| --- | --- |
| `/<slug>/` is not found | No Site record, a retired Site, or an invalid slug |
| The editor says its configuration is unavailable | The App can't reach the repository, or `cms/config.yml` isn't on `main`. Login keeps a copy for 60 seconds |
| A person gets no code | They have no membership, or an Employee invitation older than 7 days |
| A save is refused | Its path is outside Login's rules: a folder nested below its collection, a capital letter in a folder name, or an upload that isn't WebP, PNG, JPEG or AVIF |
