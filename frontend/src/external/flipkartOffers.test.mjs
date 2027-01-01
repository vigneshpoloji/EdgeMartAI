import test from 'node:test';
import assert from 'node:assert/strict';
import { withFlipkartOffers } from './flipkartOffers.js';
import { amazonSearchTag, externalLink } from './external.model.js';
import { productArtwork } from './productArtwork.js';

const destination = 'https://www.flipkart.com/example-book/p/itmabc123?pid=TEST';
const tracking = 'https://linksredirect.com/?cid=456&source=api&url=' + encodeURIComponent(destination);
const book = Object.freeze({
  id: 'external-amazon-1847941834',
  merchant: 'amazon',
  link: 'https://www.amazon.in/dp/1847941834?tag=sample-21',
  department: 'books',
});

test('no eligible offers leaves the original catalogue unchanged', () => {
  const original = Object.freeze([book]);
  assert.equal(withFlipkartOffers(original, {}), original);
  assert.equal(withFlipkartOffers(original, { unknown: tracking }), original);
});

test('an eligible offer is separate and preserves the original Amazon link and search', () => {
  const items = withFlipkartOffers([book], { [book.id]: tracking });
  assert.equal(items.length, 2);
  assert.equal(items[0], book);
  assert.equal(amazonSearchTag(items), 'sample-21');
  const offer = items[1];
  assert.equal(offer.merchant, 'flipkart');
  assert.notEqual(offer.id, book.id);
  assert.equal(externalLink(offer.merchant, offer.link), tracking);
  assert.equal(externalLink('amazon', tracking), '');
  assert.deepEqual(productArtwork('flipkart', tracking, offer.illustrationId),
    productArtwork('amazon', book.link));
});

test('only full Cuelinks URLs to a single Flipkart product are accepted', () => {
  for (const link of [
    tracking.replace('cid=456', 'cid='),
    tracking.replace('linksredirect.com', 'linksredirect.com.example.org'),
    tracking.replace('www.flipkart.com', 'www.flipkart.com.example.org'),
    tracking.replace('www.flipkart.com', 'www.amazon.in'),
    tracking + '&cid=123', tracking + '&%75rl=https://example.org',
    tracking + '%26redirect%3Dhttps%3A%2F%2Fexample.org',
    tracking + '&api_key=test', tracking + '#fragment',
    tracking.replace('https:', 'http:'), destination,
  ]) {
    assert.equal(externalLink('flipkart', link), '');
    assert.deepEqual(withFlipkartOffers([book], { [book.id]: link }), [book]);
  }
});
