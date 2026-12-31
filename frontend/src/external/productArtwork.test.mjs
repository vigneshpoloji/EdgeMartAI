import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { productArtwork } from './productArtwork.js';

test('Amazon product art follows the ASIN across link formats and tracking tags', () => {
  const book = productArtwork('amazon', 'https://www.amazon.in/dp/1847941834?tag=one-21');
  assert.deepEqual(book, productArtwork('amazon', 'https://amazon.in/book/gp/product/1847941834?tag=two-21'));
  assert.match(book.src, /books\.png$/);
  const camera = productArtwork('amazon', 'https://www.amazon.in/dp/B0C8HCLQVC?tag=test-21');
  assert.match(camera.src, /devices\.png$/);
  assert.notEqual(book.viewBox, camera.viewBox);
});

test('unmatched recommendations do not inherit product art', () => {
  assert.equal(productArtwork('amazon', ''), null);
  assert.equal(productArtwork('amazon', 'https://amazon.in/dp/B000000001?tag=test-21'), null);
  assert.equal(productArtwork('flipkart', 'https://flipkart.com/p/itmexample'), null);
});

test('each release product has its own illustration within a shipped image', () => {
  const data = new URL('../../../backend/src/main/resources/recommendations.json', import.meta.url);
  const catalogue = JSON.parse(readFileSync(data, 'utf8'));
  const regions = new Set();
  const sheets = new Map();
  for (const { asin } of catalogue) {
    const art = productArtwork('amazon', `https://www.amazon.in/dp/${asin}?tag=test-21`);
    assert.ok(art, `Missing illustration for ${asin}`);
    const region = art.src + art.viewBox;
    assert.ok(!regions.has(region), `Reused illustration for ${asin}`);
    regions.add(region);
    if (!sheets.has(art.src)) {
      const png = readFileSync(new URL(`../../public${art.src}`, import.meta.url));
      assert.equal(png.toString('ascii', 1, 4), 'PNG');
      sheets.set(art.src, [png.readUInt32BE(16), png.readUInt32BE(20)]);
    }
    assert.deepEqual(sheets.get(art.src), [art.width, art.height]);
    const [x, y, w, h] = art.viewBox.split(' ').map(Number);
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= art.width && y + h <= art.height);
  }
});
