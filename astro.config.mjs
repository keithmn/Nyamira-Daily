import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { fileURLToPath } from 'node:url';
import { resolveSite } from './scripts/site-config.js';
import { writeFileSync } from 'node:fs';
import { astroRedirects, cloudflareRules } from './scripts/redirect-rules.js';

// Every old address redirects to its new one in one hop (decision #146): redirects.json lists single addresses,
// redirect-patterns.json the families. Astro builds the redirect pages; the same rules go to Cloudflare as permanent
// (301) rules in dist/_redirects, which the host applies before it serves any file.
function cloudflareRedirects() {
  return {
    name: 'gusii-daily-301-redirects',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const { lines } = cloudflareRules();
        const header = '# Generated from redirects.json and redirect-patterns.json (scripts/redirect-rules.js). Do not edit.';
        writeFileSync(fileURLToPath(new URL('_redirects', dir)), [header, ...lines, ''].join(String.fromCharCode(10)));
      },
    },
  };
}

const isBuild = process.argv.includes('build');
const site = resolveSite({ build: isBuild });
const root = fileURLToPath(new URL('.', import.meta.url));

// Gusii Daily: a light, static, phone-first site.
export default defineConfig({
  site,
  integrations: [sitemap({ filter: (page) => !page.includes('/review/') && !page.includes('/internal/') }), cloudflareRedirects()],
  // The county figure registry is read from the repo at build time (src/lib/county-registry.js)
  vite: {
    define: { __ND_ROOT__: JSON.stringify(root) },
    server: { allowedHosts: true },
  },
  trailingSlash: 'always',
  // Astro 7's default ('jsx') drops spaces between inline elements; keep the spacing the pages were written with
  compressHTML: true,
  build: { format: 'directory' },
  redirects: astroRedirects(),
});
