<script lang="ts">
  import { site } from '#lib/config/site.ts';
  import { loginUrl } from '#lib/config/target.ts';
</script>
<svelte:head>
  <title>{site.business.name}</title>
  <meta name="robots" content="noindex" />
  <meta http-equiv="refresh" content={`0;url=${loginUrl}`} />
</svelte:head>
<main><a href={loginUrl}>{loginUrl}</a></main>
