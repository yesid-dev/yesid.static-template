import type {
  SeoArticleInput,
  SeoBusinessFacts,
  SeoBusinessHours,
  SeoGraphInput
} from './types.ts';

const openingHours = (hours: readonly SeoBusinessHours[]) =>
  hours.map(({ days, opens, closes }) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: days,
    opens,
    closes
  }));

export interface BusinessPage {
  readonly url?: string;
  readonly description?: string;
  readonly image?: string;
  readonly logo?: string;
  readonly founderId?: string;
}

/** Facts-only business entity. Never fabricates address, aggregateRating, or priceRange. */
export function businessJsonLd(facts: SeoBusinessFacts, { url, description, image, logo, founderId }: BusinessPage = {}) {
  const sameAs = [facts.instagramUrl, facts.facebookUrl].filter((value): value is string => Boolean(value));
  return {
    '@context': 'https://schema.org',
    '@type': facts.type ?? 'Organization',
    name: facts.name,
    ...(url ? { '@id': `${url}#business`, url } : {}),
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
    ...(logo ? { logo } : {}),
    ...(facts.phone ? { telephone: facts.phone } : {}),
    ...(facts.email ? { email: facts.email } : {}),
    ...(facts.serviceArea ? { areaServed: facts.serviceArea } : {}),
    ...(facts.googleProfileUrl ? { hasMap: facts.googleProfileUrl } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(facts.hours?.length ? { openingHoursSpecification: openingHours(facts.hours) } : {}),
    ...(founderId ? { founder: { '@id': founderId } } : {})
  };
}

export function articleJsonLd(article: SeoArticleInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.description,
    ...(article.url ? { mainEntityOfPage: article.url, url: article.url } : {}),
    ...(article.datePublished ? { datePublished: article.datePublished } : {}),
    ...(article.image ? { image: article.image } : {}),
    ...(article.language ? { inLanguage: article.language } : {}),
    ...(article.section ? { articleSection: article.section } : {}),
    author: { '@type': 'Person', name: article.personName ?? article.authorName },
    publisher: { '@type': 'Organization', name: article.authorName }
  };
}

/**
 * Builds a single unified schema.org `@graph` per indexable page.
 * All `@id` links close internally with zero dangling references and zero fabricated claims.
 */
export function buildJsonLdGraph(input: SeoGraphInput) {
  const rootUrl = new URL('/', input.origin).href;
  const businessId = `${rootUrl}#business`;
  const practitionerId = input.business.practitionerName ? `${rootUrl}#practitioner` : undefined;
  const websiteId = `${rootUrl}#website`;
  const webpageId = `${input.canonical}#webpage`;
  const breadcrumbId = `${input.canonical}#breadcrumb`;

  const { '@context': _ignored, ...businessNode } = businessJsonLd(input.business, {
    url: rootUrl,
    description: input.businessDescription ?? input.description,
    image: input.imageUrl,
    logo: input.logoUrl,
    founderId: practitionerId
  });

  const graph: Record<string, unknown>[] = [businessNode];

  if (practitionerId && input.business.practitionerName) {
    graph.push({
      '@type': 'Person',
      '@id': practitionerId,
      name: input.business.practitionerName,
      worksFor: { '@id': businessId }
    });
  }

  graph.push({
    '@type': 'WebSite',
    '@id': websiteId,
    url: rootUrl,
    name: input.business.name,
    inLanguage: [...input.languages],
    publisher: { '@id': businessId }
  });

  graph.push({
    '@type': 'WebPage',
    '@id': webpageId,
    url: input.canonical,
    name: input.title,
    description: input.description,
    inLanguage: input.language,
    isPartOf: { '@id': websiteId },
    about: { '@id': businessId },
    breadcrumb: { '@id': breadcrumbId },
    ...(input.imageUrl ? { primaryImageOfPage: { '@type': 'ImageObject', url: input.imageUrl } } : {})
  });

  graph.push({
    '@type': 'BreadcrumbList',
    '@id': breadcrumbId,
    itemListElement: input.breadcrumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url
    }))
  });

  if (input.faq && input.faq.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${input.canonical}#faq`,
      url: input.canonical,
      inLanguage: input.language,
      mainEntity: input.faq.map((entry) => ({
        '@type': 'Question',
        name: entry.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: entry.answer
        }
      }))
    });
  }

  if (input.article) {
    graph.push({
      '@type': 'BlogPosting',
      '@id': `${input.canonical}#article`,
      headline: input.article.headline,
      description: input.article.description,
      datePublished: input.article.datePublished,
      inLanguage: input.language,
      ...(input.article.section ? { articleSection: input.article.section } : {}),
      ...(input.article.image ? { image: input.article.image } : input.imageUrl ? { image: input.imageUrl } : {}),
      author: { '@id': practitionerId ?? businessId },
      publisher: { '@id': businessId },
      mainEntityOfPage: { '@id': webpageId }
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph
  };
}
