import { createSeo } from '#domains/seo/index.ts';
import { builtSite } from './config/target.ts';
import { pages } from './content/index.ts';

export const seo = createSeo(builtSite, pages);
