import { createSeo } from '#domains/seo/index.ts';
import { site } from './config/site.ts';
import { pages } from './content/index.ts';

export const seo = createSeo(site, pages);
