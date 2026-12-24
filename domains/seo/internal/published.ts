import type { SeoPage } from './types.ts';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;

/** The one test of whether a page is a dated article, for its head, its structured data and the sitemap. */
export function publishedDate({ published }: SeoPage): string | undefined {
  const date = published?.trim();
  return date && ISO_DATE.test(date) ? date : undefined;
}
