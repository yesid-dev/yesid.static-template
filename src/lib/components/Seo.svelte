<script lang="ts">
  import {
    buildJsonLdGraph,
    formatDocumentTitle,
    pageSeo,
    safeJson,
    type SeoBreadcrumb,
    type SeoFaqItem
  } from '#domains/seo/index.ts';
  import { site } from '#lib/config/site.ts';

  let {
    title,
    description,
    homeDescription = undefined,
    canonical = undefined,
    language,
    alternates = [],
    image = undefined,
    imageSize = undefined,
    imageAlt = undefined,
    articleDate = undefined,
    articleSection = undefined,
    breadcrumbs = [],
    faq = undefined,
    noindex = false
  }: {
    title: string;
    description: string;
    homeDescription?: string;
    canonical?: string;
    language: string;
    alternates?: readonly { readonly language: string; readonly url: string }[];
    image?: string;
    imageSize?: { readonly width: number; readonly height: number };
    imageAlt?: string;
    articleDate?: string;
    articleSection?: string;
    breadcrumbs?: readonly SeoBreadcrumb[];
    faq?: readonly SeoFaqItem[];
    noindex?: boolean;
  } = $props();

  const documentTitle = $derived(formatDocumentTitle(title, site.business.name));
  const seo = $derived(pageSeo({ language, alternates, image, imageSize }, site));
  const resolvedImageAlt = $derived(imageAlt || description || homeDescription || title);
  const logoUrl = $derived(new URL('/apple-touch-icon.png', site.origin).href);

  const graph = $derived(
    !noindex && canonical
      ? buildJsonLdGraph({
          origin: site.origin,
          canonical,
          language,
          languages: site.languages.map(({ code }) => code),
          title: documentTitle,
          description,
          businessDescription: homeDescription ?? description,
          imageUrl: seo.image?.url,
          logoUrl,
          business: site.business,
          breadcrumbs: breadcrumbs.length ? breadcrumbs : [{ name: title, url: canonical }],
          faq,
          article: articleDate
            ? {
                headline: title,
                description,
                datePublished: articleDate,
                section: articleSection,
                image: seo.image?.url
              }
            : undefined
        })
      : null
  );
</script>

<svelte:head>
  <title>{documentTitle}</title>
  <meta name="description" content={description} />
  {#if noindex}
    <meta name="robots" content="noindex, nofollow" />
  {:else}
    {#if canonical}<link rel="canonical" href={canonical} />{/if}
    {#each alternates as alternate (alternate.language)}
      <link rel="alternate" hreflang={alternate.language} href={alternate.url} />
    {/each}
    {#if seo.xDefault}<link rel="alternate" hreflang="x-default" href={seo.xDefault} />{/if}
    <meta property="og:title" content={documentTitle} />
    <meta property="og:description" content={description} />
    {#if canonical}<meta property="og:url" content={canonical} />{/if}
    <meta property="og:type" content={articleDate ? 'article' : 'website'} />
    {#if articleDate}<meta property="article:published_time" content={articleDate} />{/if}
    {#if articleSection}<meta property="article:section" content={articleSection} />{/if}
    <meta property="og:site_name" content={site.business.name} />
    {#if seo.ogLocale}<meta property="og:locale" content={seo.ogLocale} />{/if}
    {#each seo.ogLocaleAlternates as locale (locale)}<meta property="og:locale:alternate" content={locale} />{/each}
    {#if seo.image}
      <meta property="og:image" content={seo.image.url} />
      {#if seo.image.width}<meta property="og:image:width" content={String(seo.image.width)} />{/if}
      {#if seo.image.height}<meta property="og:image:height" content={String(seo.image.height)} />{/if}
      <meta property="og:image:alt" content={resolvedImageAlt} />
      <meta name="twitter:image" content={seo.image.url} />
      <meta name="twitter:image:alt" content={resolvedImageAlt} />
    {/if}
    <meta name="twitter:card" content={seo.image ? 'summary_large_image' : 'summary'} />
    <meta name="twitter:title" content={documentTitle} />
    <meta name="twitter:description" content={description} />
    {#if graph}
      {@html `<script type="application/ld+json">${safeJson(graph)}</script>`}
    {/if}
  {/if}
</svelte:head>
