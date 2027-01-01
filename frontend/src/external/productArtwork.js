// Original illustrations, keyed by ASIN so filtering and reordering keep the right image.
const books = [
  '1847941834', '0349413681', '9390166268', '8173711461', '8172234988',
  '0135957052', '0132350882', '9351102017', '9352135245', '9355420900',
];
const devices = [
  'B0DSKNKCYX', 'B0C8HCLQVC', 'B0HBBTV4J4',
  'B0FMDL81GS', 'B0F7X5FC43', 'B0CHX2F5QT',
  'B0F5W5FLPP', 'B0FM38SKN8', 'B0CHZ38BPP',
  'B0D3J7CKFR', 'B093ZZVMVW', 'B09T6NW5GC',
  'B0CNMRWFWH', 'B0FDKKLYWV', 'B01LNFYCHM',
];

export function productArtwork(merchant, validatedLink, illustrationId) {
  if (!validatedLink || !['amazon', 'flipkart'].includes(merchant)) return null;
  const asin = merchant === 'flipkart' ? illustrationId : new URL(validatedLink).pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i)?.[1];
  const book = books.indexOf(asin);
  if (book >= 0) {
    const x = 14 + (book % 5) * 301;
    const y = book < 5 ? 37 : 532;
    return { src: '/images/affiliate/books.png', width: 1536, height: 1024, viewBox: `${x} ${y} 300 446` };
  }
  const device = devices.indexOf(asin);
  if (device < 0) return null;
  const row = Math.floor(device / 3);
  const edges = [0, 328, 646, 949, 1249, 1536];
  const x = (device % 3) * 341;
  return {
    src: '/images/affiliate/devices.png', width: 1024, height: 1536,
    viewBox: `${x} ${edges[row]} 341 ${edges[row + 1] - edges[row]}`,
  };
}
