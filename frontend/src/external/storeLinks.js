// Only these reviewed storefronts can bypass the per-product URL validator.
// A direct store link must never pick up Amazon or Cuelinks tracking parameters.
const flipkart = {
  id: 'store-flipkart', merchant: 'flipkart', label: 'Flipkart',
  department: 'electronics', name: 'Flipkart · Electronics',
  description: 'Compare model numbers, storage and seller warranties before choosing a device. Check the replacement window for the exact listing.',
  link: 'https://www.flipkart.com/', affiliate: false,
};
const meesho = {
  id: 'store-meesho', merchant: 'meesho', label: 'Meesho',
  department: 'fashion', name: 'Meesho · Everyday fashion',
  description: 'Use garment measurements and buyer photos to compare similar styles. Check the fabric and the return policy for your chosen size.',
  link: 'https://www.meesho.com/', affiliate: false,
};
const ajio = {
  id: 'store-ajio', merchant: 'ajio', label: 'AJIO',
  department: 'fashion', name: 'AJIO · Fashion & footwear',
  description: 'Shopping across brands? Compare the size charts against a pair you already own, then check the exchange terms before ordering.',
  link: 'https://www.ajio.com/', affiliate: false,
};
// Separate mobile campaign. The full AJIO campaign has no tracking approval.
const gram = {
  ...ajio, label: 'AJIOGRAM', name: 'AJIOGRAM · Streetwear',
  description: 'Explore streetwear on AJIO’s mobile storefront. For an oversized fit, compare the shoulder width and length with a favourite shirt.',
  link: 'https://linksredirect.com/?cid=346982&source=linkkit&url=https%3A%2F%2Fajiogram.ajio.com%2F',
  affiliate: true,
};

const reviewed = new Set([flipkart, meesho, ajio, gram].map(Object.freeze));
export const isStoreLink = (entry) => reviewed.has(entry);
export const storeLinks = (mobile) => [flipkart, mobile ? gram : ajio, meesho];
