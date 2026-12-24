import { seo } from '#lib/seo.ts';
export const prerender = true;
// Built, never committed: it carries the Owner's home description, which may change with any save.
export const GET = () => new Response(seo.manifest(), { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } });
