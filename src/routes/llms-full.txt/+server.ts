import { seo } from '#lib/seo.ts';
export const prerender = true;
export const GET = () => new Response(seo.llmsFull(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
