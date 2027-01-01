/**
 * Add only full Cuelinks tracking URLs for confirmed, eligible Flipkart listings.
 * The key is the existing catalogue ID for the same product and edition.
 * Never put API tokens here or load a site-wide link rewriting script.
 */
const approvedOffers = Object.freeze({});

export function isFlipkartTrackingLink(value) {
  if (typeof value !== 'string' || !value.startsWith('https://linksredirect.com/?')) return false;
  try {
    const params = new URL(value).searchParams;
    if (!/^[1-9][0-9]*$/.test(params.get('cid'))) return false;
    for (const key of params.keys()) {
      if (params.getAll(key).length !== 1 || !['cid', 'source', 'url'].includes(key)) return false;
    }
    if (params.has('source') && !/^[a-zA-Z0-9_-]+$/.test(params.get('source'))) return false;
    const target = params.get('url');
    if (!target || !/^https:\/\/(?:www\.)?flipkart\.com\/(?:[a-zA-Z0-9_-]+\/)?p\/itm[a-zA-Z0-9]+\/?(?:\?pid=[a-zA-Z0-9]+)?$/.test(target)) return false;
    return !/[\s\\#]/.test(value);
  } catch {
    return false;
  }
}

export function withFlipkartOffers(entries, offers = approvedOffers) {
  const extra = [];
  const seen = new Set();
  for (const entry of entries) {
    if (entry.merchant !== 'amazon' || !entry.id?.startsWith('external-amazon-')) continue;
    const link = offers[entry.id];
    if (!isFlipkartTrackingLink(link) || seen.has(link)) continue;
    seen.add(link);
    extra.push({
      ...entry,
      id: entry.id.replace('external-amazon-', 'external-flipkart-'),
      merchant: 'flipkart',
      illustrationId: entry.id.slice('external-amazon-'.length),
      link,
    });
  }
  return extra.length ? [...entries, ...extra] : entries;
}
