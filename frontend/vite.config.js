import { defineConfig } from 'vite';
import {fileURLToPath} from 'node:url';

const publicSiteUrl = new URL(process.env.VITE_PUBLIC_SITE_URL || 'https://edgemartai.onrender.com/');
if (publicSiteUrl.href !== `${publicSiteUrl.origin}/` || publicSiteUrl.protocol !== 'https:') {
  throw new Error('VITE_PUBLIC_SITE_URL must be an HTTPS homepage URL.');
}
const homepage = publicSiteUrl.href;
const sitemap = `${homepage}sitemap.xml`;

export default defineConfig({
  build:{rollupOptions:{input:{external:fileURLToPath(new URL('./external-deals.html',import.meta.url)),app:fileURLToPath(new URL('./index.html',import.meta.url)),landing:fileURLToPath(new URL('./landing.html',import.meta.url))}}},
  server: {
    port: 5173,
    strictPort: true,
    open: '/landing.html'
  },
  plugins: [
    {
      name: 'public-search-metadata',
      apply: 'build',
      transformIndexHtml(html, { path }) {
        if (path === '/external-deals.html') {
          return [{
            tag: 'link',
            attrs: { rel: 'canonical', href: homepage + 'external-deals.html' },
            injectTo: 'head',
          }];
        }
        if (path !== '/landing.html') return [];

        return [
          { tag: 'link', attrs: { rel: 'canonical', href: homepage }, injectTo: 'head' },
          {
            tag: 'script',
            attrs: { type: 'application/ld+json' },
            children: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'EdgeMart',
              url: homepage,
            }),
            injectTo: 'head',
          },
        ];
      },
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'robots.txt',
          source: `User-agent: *\nAllow: /\nSitemap: ${sitemap}\n`,
        });
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${homepage}</loc></url><url><loc>${homepage}buying-guides.html</loc></url><url><loc>${homepage}external-deals.html</loc></url></urlset>\n`,
        });
      },
    },
    {
      name: 'default-to-landing',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/' || req.url === '/index.html') {
            req.url = '/landing.html';
          }
          next();
        });
      }
    }
  ]
});
