<script lang="ts">
  import Seo from '#lib/components/Seo.svelte';
  import Header from '#lib/sections/Header.svelte';
  import Page from '#lib/sections/Page.svelte';
  import { collectionViews } from '#lib/sections/collections/index.ts';
  import Footer from '#lib/sections/Footer.svelte';
  let { data } = $props();
</script>
<Seo head={data.head} />
<Header text={data.menu} navigation={data.navigation} alternates={data.page.alternates} />
{#if data.entry}
  {@const Detail = collectionViews[data.entry.collection].detail}
  <Detail entry={data.entry} />
{:else if data.listing}
  {@const Listing = collectionViews[data.listing.collection].listing}
  <Listing page={data.page} items={data.items} />
{:else}
  <Page page={data.page} />
{/if}
<Footer text={data.footer} links={data.footerLinks} />
