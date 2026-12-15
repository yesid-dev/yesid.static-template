import type { IConfiguration } from 'dependency-cruiser';

const DOMAIN_INTERNALS = '^domains/[^/]+/internal/';

const config: IConfiguration = {
  forbidden: [
    {
      name: 'domain-internal-from-outside',
      comment: 'External callers import only a domain root entry point, never its internal/ implementation.',
      severity: 'error',
      from: { pathNot: '^domains/[^/]+/' },
      to: { path: DOMAIN_INTERNALS }
    },
    {
      name: 'domain-internal-across-domains',
      comment: 'A domain may import its own internal/ files, and other domains only through their root entry points.',
      severity: 'error',
      from: { path: '^domains/([^/]+)/' },
      to: {
        path: DOMAIN_INTERNALS,
        pathNot: '^domains/$1/internal/'
      }
    },
    {
      name: 'domains-stay-framework-free',
      comment: 'Pure TypeScript domains must not depend on Svelte files or $app runtime modules.',
      severity: 'error',
      from: { path: '^domains/' },
      to: { path: '(?:\\.svelte$|\\$app/)' }
    },
    {
      name: 'domains-never-import-src',
      comment: 'Pure TypeScript domains stay acyclic and never import upward from app modules under src/.',
      severity: 'error',
      from: { path: '^domains/' },
      to: { path: '^src/' }
    },
    {
      name: 'server-content-stays-off-client-ui',
      comment: 'UI components and sections must not import src/lib/content/index.ts directly.',
      severity: 'error',
      from: { path: '^src/lib/(?:sections|components)/' },
      to: { path: '^src/lib/content/index\\.ts$' }
    },
    {
      name: 'no-circular',
      comment: 'No circular dependencies across domains and src.',
      severity: 'error',
      from: { path: '^(?:domains|src)/' },
      to: { circular: true }
    }
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      extensions: ['.ts', '.svelte', '.json']
    }
  }
};

export default config;
