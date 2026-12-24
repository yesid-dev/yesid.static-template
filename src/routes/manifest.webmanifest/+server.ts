import { buildWebManifest } from '#domains/seo/index.ts';
import { site } from '#lib/config/site.ts';
import { content } from '#lib/content/index.ts';
export const prerender = true;

// Built, never committed: it carries the Owner's home description, which may change with any save.
export const GET = () =>
  new Response(
    buildWebManifest({
      name: site.business.name,
      description: content[site.defaultLanguage].pages.home.description,
      language: site.defaultLanguage
    }),
    { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } }
  );
