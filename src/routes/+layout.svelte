<script lang="ts">
  import { page } from '$app/state';
  import { cfAnalyticsToken, site } from '#lib/config/site.ts';
  let { children } = $props();
  const isAdminRoute = $derived(page.url.pathname.startsWith('/admin'));
  const cfBeaconConfig = $derived(cfAnalyticsToken ? JSON.stringify({ token: cfAnalyticsToken }) : undefined);
</script>
<svelte:head>
  {#each site.icons ?? [] as icon (icon.href)}<link rel={icon.rel} href={icon.href} type={icon.type} sizes={icon.sizes} />{/each}
  <link rel="manifest" href="/manifest.webmanifest" />
  {#if cfBeaconConfig && !isAdminRoute}
    <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon={cfBeaconConfig}></script>
  {/if}
</svelte:head>
{@render children()}
