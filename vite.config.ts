import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { analyticsToken, target } from './src/lib/config/target.ts';
import { prerenderPolicy } from './src/lib/prerender.ts';

export default defineConfig({
  define: {
    'import.meta.env.PUBLIC_SITE_ENV': JSON.stringify(target.name),
    'import.meta.env.PUBLIC_CF_ANALYTICS_TOKEN': JSON.stringify(analyticsToken ?? '')
  },
  ssr: { noExternal: ['@yesid/content-contract'] },
  plugins: [sveltekit({
    adapter: adapter({ strict: true }),
    paths: { origin: target.origin, relative: false },
    prerender: {
      entries: ['*', '/404', '/robots.txt', '/sitemap.xml', '/llms.txt'],
      ...prerenderPolicy
    }
  })]
});
