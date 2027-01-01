import { readFileSync } from 'node:fs';

const catalogue = new URL('../../../backend/src/main/resources/recommendations.json', import.meta.url);

function escapeText(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

// Only the same public editorial content shown by the store. Tracking links
// and their configuration continue to come exclusively from the live API.
export function storeMetadata(homepage, products = JSON.parse(readFileSync(catalogue, 'utf8'))) {
  const url = homepage + 'external-deals.html';
  const title = 'EdgeMartAI Affiliate Store | Books, Electronics & Kitchen Tools';
  const description = 'Compare books for learning and focus, electronics and kitchen tools. Read why EdgeMartAI picked each item before visiting Amazon.in.';
  const preview = {
    'og:type': 'website',
    'og:url': url,
    'og:title': title,
    'og:description': description,
    'og:image': homepage + 'images/affiliate/books.png',
    'og:image:alt': 'Illustrations of books in the EdgeMartAI selection',
    'og:site_name': 'EdgeMartAI',
  };
  const collection = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    url,
    description,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.map(({ name }, index) => ({
        '@type': 'ListItem', position: index + 1, name,
      })),
    },
  };
  const notes = products.map(({ name, description }) =>
    `<article><h2>${escapeText(name)}</h2><p>${escapeText(description)}</p></article>`
  ).join('\n');
  return [
    { tag: 'link', attrs: { rel: 'canonical', href: url }, injectTo: 'head' },
    ...Object.entries(preview).map(([property, content]) => ({
      tag: 'meta', attrs: { property, content }, injectTo: 'head',
    })),
    {
      tag: 'script',
      attrs: { type: 'application/ld+json' },
      children: JSON.stringify(collection).replaceAll('<', '\\u003c'),
      injectTo: 'head',
    },
    {
      tag: 'noscript',
      children: `<main><h1>Affiliate Store</h1>
        <p>Enable JavaScript to search and open Amazon.in links. As an Amazon Associate I earn from qualifying purchases.</p>
        <a href="/buying-guides.html">Read our buying guides</a>
        ${notes}</main>`,
      injectTo: 'body',
    },
  ];
}
