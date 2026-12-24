import { seo } from '#lib/seo.ts';
export const prerender = true;
export const GET = () => new Response(seo.robots(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
