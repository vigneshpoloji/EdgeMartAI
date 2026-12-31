import { build } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const appUrl = new URL(process.env.EDGEMART_APP_URL || 'https://edgemartai.onrender.com/');
if (appUrl.protocol !== 'https:' || appUrl.href !== appUrl.origin + '/') {
  throw new Error('EDGEMART_APP_URL must be an HTTPS homepage URL.');
}

process.env.VITE_AUTH_API_URL = '/';
process.env.VITE_PUBLIC_SITE_URL = appUrl.href;

const output = resolve('dist-storefront');
await build({
  build: { outDir: output, rollupOptions: { input: resolve('landing.html') } },
  plugins: [{
    name: 'standalone-storefront',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { path }) {
        if (path !== '/landing.html') return html;
        const app = appUrl.origin;
        return html
          .replaceAll('href="./?', 'href="' + app + '/?')
          .replaceAll('href="/external-deals.html"', 'href="' + app + '/external-deals.html"')
          .replaceAll('href="/buying-guides.html"', 'href="' + app + '/buying-guides.html"')
          .replaceAll('href="/delivery"', 'href="' + app + '/delivery"')
          .replaceAll('href="landing.html"', 'href="/"')
          .replace('<div id="landing-account"></div>',
            '<a class="header-contact-btn" href="' + app + '/?auth=login">Sign in</a>')
          .replace(/<form class="clean-form" id="contact-form">[\s\S]*?<\/form>/,
            '<a class="header-contact-btn" href="' + app + '/landing.html#contact">Open the contact form</a>')
          .replace('<script type="module" src="/src/authentication/LandingAccount.jsx"></script>', '')
          .replace('<script type="module" src="/src/contact/contact.js"></script>', '');
      }
    }
  }]
});

const landing = await readFile(resolve(output, 'landing.html'), 'utf8');
if (!landing.includes('href="' + appUrl.origin + '/?auth=login"') ||
    !landing.includes('rel="canonical"') || landing.includes('id="contact-form"')) {
  throw new Error('The standalone storefront did not build as expected.');
}
await writeFile(resolve(output, 'index.html'), landing);
