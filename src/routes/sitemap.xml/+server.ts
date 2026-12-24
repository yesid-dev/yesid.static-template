import { seo } from '#lib/seo.ts';
export const prerender = true;
export const GET = () => new Response(seo.sitemap(), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
