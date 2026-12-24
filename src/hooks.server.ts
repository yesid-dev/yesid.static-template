import type { Handle } from '@sveltejs/kit/hooks';
import { languageFromPath } from './lib/site-map.ts';
export const handle: Handle = ({ event, resolve }) => resolve(event, {
  transformPageChunk: ({ html }) => html.replace('%site.lang%', languageFromPath(event.url.pathname))
});
