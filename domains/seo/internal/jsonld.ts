import type { SeoBusinessFacts, SeoPage, SeoSettings } from './types.ts';

/** Facts only. Never fabricates an address, a rating or a price range. */
function business(facts: SeoBusinessFacts, id: string, url: string, description: string | undefined) {
  const sameAs = [facts.instagramUrl, facts.facebookUrl].filter(Boolean);
  return {
    '@type': facts.type ?? 'Organization',
    name: facts.name,
    '@id': id,
    url,
    ...(description ? { description } : {}),
    logo: new URL('/apple-touch-icon.png', url).href,
    ...(facts.phone ? { telephone: facts.phone } : {}),
    ...(facts.email ? { email: facts.email } : {}),
    ...(facts.serviceArea ? { areaServed: facts.serviceArea } : {}),
    ...(facts.googleProfileUrl ? { hasMap: facts.googleProfileUrl } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(facts.hours?.length
      ? {
          openingHoursSpecification: facts.hours.map(({ days, opens, closes }) => ({
            '@type': 'OpeningHoursSpecification', dayOfWeek: days, opens, closes
          }))
        }
      : {})
  };
}

/** One schema.org `@graph` per page. Every `@id` it links to is in the graph. */
export function jsonLdGraph(
  page: SeoPage,
  settings: SeoSettings,
  { title, image, published, businessDescription }: {
    readonly title: string; readonly image?: string; readonly published?: string; readonly businessDescription?: string;
  }
) {
  const root = new URL('/', settings.origin).href;
  const businessId = `${root}#business`;
  const practitioner = settings.business.practitionerName;
  const practitionerId = `${root}#practitioner`;
  const websiteId = `${root}#website`;
  const webpageId = `${page.url}#webpage`;
  const breadcrumbId = `${page.url}#breadcrumb`;

  const graph: Record<string, unknown>[] = [
    business(settings.business, businessId, root, businessDescription),
    ...(practitioner ? [{ '@type': 'Person', '@id': practitionerId, name: practitioner, worksFor: { '@id': businessId } }] : []),
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: root,
      name: settings.business.name,
      inLanguage: settings.languages.map(({ code }) => code),
      publisher: { '@id': businessId }
    },
    {
      '@type': 'WebPage',
      '@id': webpageId,
      url: page.url,
      name: title,
      description: page.description,
      inLanguage: page.language,
      isPartOf: { '@id': websiteId },
      about: { '@id': businessId },
      breadcrumb: { '@id': breadcrumbId },
      ...(image ? { primaryImageOfPage: { '@type': 'ImageObject', url: image } } : {})
    },
    {
      '@type': 'BreadcrumbList',
      '@id': breadcrumbId,
      itemListElement: page.trail.map(({ name, url }, index) => ({ '@type': 'ListItem', position: index + 1, name, item: url }))
    }
  ];
  if (published) {
    graph.push({
      '@type': 'BlogPosting',
      '@id': `${page.url}#article`,
      headline: page.title,
      description: page.description,
      datePublished: published,
      inLanguage: page.language,
      ...(image ? { image } : {}),
      author: { '@id': practitioner ? practitionerId : businessId },
      publisher: { '@id': businessId },
      mainEntityOfPage: { '@id': webpageId }
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}
