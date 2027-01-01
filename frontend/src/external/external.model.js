export const merchantName = (merchant) => (merchant === 'amazon' ? 'Amazon' : 'Flipkart');
export function externalLink(merchant, value) {
  if (typeof value !== 'string' || /[\s\\#]/.test(value)) return '';
  try {
    const url = new URL(value);
    if (!value.startsWith('https://' + url.hostname + '/') || /%(2f|5c|2e)/i.test(url.pathname))
      return '';
    if (value.split('?')[0] !== url.origin + url.pathname) return '';
    if (merchant === 'amazon') {
      if (
        !['amazon.in', 'www.amazon.in'].includes(url.hostname) ||
        !/^(?:\/[^/]+)?\/(?:dp|gp\/product)\/[A-Za-z0-9]{10}(?:\/ref=[^/]*)?\/?$/.test(url.pathname)
      )
        return '';
    } else if (
      merchant !== 'flipkart' ||
      !['flipkart.com', 'www.flipkart.com', 'dl.flipkart.com'].includes(url.hostname) ||
      !/^(?:\/dl)?(?:\/[^/]+)?\/p\/itm[A-Za-z0-9]+\/?$/.test(url.pathname)
    )
      return '';
    const key = merchant === 'amazon' ? 'tag' : 'affid';
    let found = false;
    for (const part of url.search.slice(1).split('&')) {
      const [raw, id, ...extra] = part.split('=');
      const name = decodeURIComponent(raw).toLowerCase();
      if (
        ['redirect', 'redirect_uri', 'url', 'returnto', 'returnurl', 'redirecturl'].includes(name)
      )
        return '';
      if (name === key) {
        if (found || !id || raw !== key || extra.length || !/^[A-Za-z0-9_-]{3,120}$/.test(id || ''))
          return '';
        found = true;
      }
    }
    return found ? value : '';
  } catch {
    return '';
  }
}
// Only publish valid, tagged Amazon India recommendations in this storefront.
export function amazonCatalogue(entries) {
  return entries.filter((item) =>
    item?.merchant === 'amazon' &&
    (item.status === undefined || item.status === 'published') &&
    externalLink('amazon', item.link)
  );
}

export function recommendationValues(values) {
  const result = {
    ...values,
    name: values.name.trim(),
    description: values.description.trim(),
    link: values.link.trim(),
  };
  if (result.name.length < 3 || result.name.length > 120)
    throw new Error('Enter a product name with 3–120 characters.');
  if (result.description.length < 40 || result.description.length > 2000)
    throw new Error('Write an original recommendation with 40–2,000 characters.');
  if (result.link && !externalLink(result.merchant, result.link))
    throw new Error(
      'Use a full product link from the selected merchant, including its tracking ID.',
    );
  if (result.link && !result.confirmAffiliate)
    throw new Error('Confirm that you may publish this affiliate link.');
  return result;
}
export const emptyRecommendation = () => ({
  name: '',
  department: 'books',
  merchant: 'amazon',
  description: '',
  link: '',
  status: 'draft',
  confirmAffiliate: false,
});

// Reuse only the validated public tag. Never forward a product URL or its other parameters.
export function amazonSearchTag(entries) {
  const tags = new Set();
  for (const entry of entries) {
    if (entry.merchant !== 'amazon' || (entry.status && entry.status !== 'published')) continue;
    const link = externalLink('amazon', entry.link);
    if (link) tags.add(new URL(link).searchParams.get('tag'));
  }
  return tags.size === 1 ? tags.values().next().value : '';
}
