import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isStoreLink, storeLinks } from './storeLinks.js';
import { amazonSearchTag, externalLink } from './external.model.js';

test('direct storefronts have no affiliate parameters and never inherit a tracking tag', () => {
  const stores = storeLinks(false);
  assert.deepEqual(stores.map(s => s.link), [
    'https://www.flipkart.com/', 'https://www.ajio.com/', 'https://www.meesho.com/',
  ]);
  assert.ok(stores.every(s => !s.affiliate));
  for (const store of stores) {
    assert.ok(isStoreLink(store) && Object.isFrozen(store));
    assert.equal(isStoreLink({ ...store, link: 'https://other.example/' }), false);
    assert.equal(externalLink(store.merchant, store.link), '');
    const svg = readFileSync(new URL('../../public/images/affiliate/' + store.id + '.svg', import.meta.url), 'utf8');
    assert.match(svg, /viewBox="0 0 320 260"/);
  }
});

test('only mobile AJIOGRAM uses the official reviewed Cuelinks destination', () => {
  const stores = storeLinks(true);
  assert.deepEqual(stores.map(s => s.id), storeLinks(false).map(s => s.id));
  assert.deepEqual(stores.filter(s => s.affiliate).map(s => s.label), ['AJIOGRAM']);
  const url = new URL(stores.find(s => s.affiliate).link);
  assert.equal(url.origin, 'https://linksredirect.com');
  assert.deepEqual([...url.searchParams], [
    ['cid', '346982'], ['source', 'linkkit'], ['url', 'https://ajiogram.ajio.com/'],
  ]);
  assert.deepEqual(stores.filter(s => !s.affiliate).map(s => s.link),
    ['https://www.flipkart.com/', 'https://www.meesho.com/']);
});

test('new store cards cannot change Amazon search attribution', () => {
  const amazon = {merchant:'amazon', link:'https://www.amazon.in/dp/1847941834?tag=sample-21'};
  for (const mobile of [true, false]) {
    assert.equal(amazonSearchTag(storeLinks(mobile)), '');
    assert.equal(amazonSearchTag([amazon, ...storeLinks(mobile)]), 'sample-21');
  }
});
