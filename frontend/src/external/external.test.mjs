import test from 'node:test';
import assert from 'node:assert/strict';
import { amazonCatalogue, amazonSearchTag, externalLink, recommendationValues, emptyRecommendation } from './external.model.js';

const amazon =
  'https://www.amazon.in/A-Book/dp/B000000001/ref=abc?linkCode=ll1&tag=sample-21&language=en_IN';
const flipkart =
  'https://dl.flipkart.com/dl/a-book/p/itmabc123?pid=TEST&affid=sample123&affExtParam1=books';

test('public store includes only published Amazon items and preserves their original tracking URLs', () => {
  const book = { merchant: 'amazon', link: amazon };
  const phone = { ...book, status: 'published', link: 'https://www.amazon.in/dp/B000000002?tag=sample-21' };
  const mixed = [
    book, null, { merchant: 'flipkart', link: flipkart }, { merchant: 'meesho', link: amazon },
    { ...book, status: 'draft' }, { ...book, link: 'https://www.amazon.in/dp/B000000003?tag' },
    { ...book, link: 'https://linksredirect.com/?cid=1' }, phone,
  ];
  const visible = amazonCatalogue(mixed);
  assert.deepEqual(visible, [book, phone]);
  assert.equal(amazonSearchTag(visible), 'sample-21');
});

test('keeps full Amazon and Flipkart tracking links intact', () => {
  for (const [merchant, link] of [
    ['amazon', amazon],
    ['flipkart', flipkart],
  ]) {
    assert.equal(externalLink(merchant, link), link);
  }
});
test('rejects short, wrong-store, missing, duplicate, and redirected links', () => {
  for (const link of [
    'https://amzn.to/abcd1234',
    flipkart,
    amazon.replace('www.amazon.in', 'www.amazon.in.other.invalid'),
    amazon.replace('https:', 'http:'),
    amazon.replace('tag=sample-21', 'tag='),
    amazon + '&%74ag=else',
    amazon + '&Redirect=https%3A%2F%2Fexample.org',
    amazon + '#tag',
    amazon.replace('A-Book', '..'),
    amazon.replace('www.amazon.in', 'user@www.amazon.in'),
  ])
    assert.equal(externalLink('amazon', link), '');
  for (const link of [
    amazon,
    flipkart.replace('affid', 'id'),
    flipkart + '&affid=test',
    flipkart.replace('itmabc123', 'itm'),
  ])
    assert.equal(externalLink('flipkart', link), '');
});
test('original content works before enrolment and a link requires confirmation', () => {
  const form = {
    ...emptyRecommendation(),
    name: 'Reading guide',
    description: 'A detailed and original explanation of the features worth comparing.',
  };
  assert.equal(recommendationValues(form).link, '');
  assert.throws(() => recommendationValues({ ...form, link: amazon }), /Confirm/);
  assert.equal(
    recommendationValues({ ...form, link: amazon, confirmAffiliate: true }).link,
    amazon,
  );
});

test('Amazon search uses one validated public tag and ignores other parameters', () => {
  const item = { merchant: 'amazon', link: amazon };
  assert.equal(amazonSearchTag([item, item, { merchant: 'flipkart', link: flipkart }]), 'sample-21');
  assert.equal(amazonSearchTag([{ ...item, status: 'published' }]), 'sample-21');
  assert.equal(amazonSearchTag([{ ...item, status: 'draft' }]), '');
  assert.equal(amazonSearchTag([item, { ...item, link: amazon.replace('sample-21', 'other-21') }]), '');
  for (const link of ['', flipkart, amazon + '&tag=duplicate', amazon.replace('amazon.in', 'amazon.in.invalid')]) {
    assert.equal(amazonSearchTag([{ merchant: 'amazon', link }]), '');
  }
  assert.equal(amazonSearchTag([]), '');
});
