<script lang="ts">
  import type { PageHead } from '#domains/seo/index.ts';
  let { head }: { head: PageHead } = $props();
</script>

<svelte:head>
  <title>{head.title}</title>
  {#each head.meta as { name, property, content }, index (index)}<meta {name} {property} {content} />{/each}
  {#each head.links as { rel, hreflang, href }, index (index)}<link {rel} {hreflang} {href} />{/each}
  {#if head.jsonLd}{@html `<script type="application/ld+json">${head.jsonLd}</script>`}{/if}
</svelte:head>
