<script lang="ts">
  import { site } from '#lib/config/site.ts';
  import { content, siteMap } from '#lib/content/index.ts';
  import ErrorSection from '#lib/sections/Error.svelte';
  import Seo from '#lib/components/Seo.svelte';
  import { seo } from '#lib/seo.ts';
</script>
<Seo head={seo.head({ ...content[site.defaultLanguage].error, noindex: true })} />
<main id="main">
{#each site.languages as language (language.code)}
  <section lang={language.code}>
    <ErrorSection text={content[language.code].error} home={siteMap.path('home', language.code)!} />
  </section>
{/each}

</main>
