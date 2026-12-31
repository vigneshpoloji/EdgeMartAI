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
