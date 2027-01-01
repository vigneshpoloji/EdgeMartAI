import test from 'node:test';
import assert from 'node:assert/strict';
import { storeMetadata } from './storeMetadata.js';

test('the catalogue and sharing cards point to the public store, with no tracking data', () => {
  const base = 'https://example.org/';
  const tags = storeMetadata(base);
  const page = JSON.parse(tags.find(t => t.tag === 'script').children);
  assert.equal(page.url, base + 'external-deals.html');
  assert.equal(tags.find(t => t.attrs?.property === 'og:url').attrs.content, page.url);
  assert.equal(tags.find(t => t.attrs?.rel === 'canonical').attrs.href, page.url);
  const fallback = tags.find(t => t.tag === 'noscript').children;
  assert.equal(page.mainEntity.numberOfItems, 25);
  assert.equal(fallback.match(/<article>/g).length, page.mainEntity.numberOfItems);
  assert.doesNotMatch(JSON.stringify(tags), /siteStripeLinkId|linkId=|tag=/);
});

test('editorial content cannot close the structured data script or fallback', () => {
  const tags = storeMetadata('https://example.org/', [{
    name: '</script><b>', description: '</noscript><img>',
  }]);
  assert.doesNotMatch(tags.find(t => t.tag === 'script').children, /</);
  assert.doesNotMatch(tags.find(t => t.tag === 'noscript').children, /<\/noscript>|<img>|<b>/);
});
