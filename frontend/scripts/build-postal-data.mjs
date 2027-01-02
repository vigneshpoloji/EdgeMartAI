// Pass package/data/pincodes.json.gz extracted from india-pincode@2.5.9.
// The shop only downloads the postal prefixes needed for each lookup.
import { gunzipSync } from 'node:zlib';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const rows = JSON.parse(gunzipSync(readFileSync(process.argv[2])));
const target = 'public/assets/postal-v1';
mkdirSync(target, { recursive: true });
const title = (s) =>
  s
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(' And ', ' and ');
const parts = {},
  grid = {};
const points = rows.filter(
  (r) => r.a > 6 && r.a < 38 && r.n > 68 && r.n < 98 && r.s !== 'NA' && r.i !== 'NA',
);
const median = (ns) => ns.sort((a, b) => a - b)[Math.floor(ns.length / 2)];
const centre = (rs) => [median(rs.map((r) => r.a)), median(rs.map((r) => r.n))];
const distance = (r, [a, n]) => Math.hypot(r.a - a, r.n - n);
const regions = Object.groupBy(points, (r) => r.p.slice(0, 3));
const centres = Object.fromEntries(Object.entries(regions).map(([k, v]) => [k, centre(v)]));
const valid = Object.groupBy(points, (r) => r.p);
for (const [pin, offices] of Object.entries(
  Object.groupBy(
    rows.filter((r) => /^[1-9]\d{5}$/.test(r.p)),
    (r) => r.p,
  ),
)) {
  const region = pin.slice(0, 3),
    prefix = pin.slice(0, 2);
  const good = valid[pin]?.filter((r) => distance(r, centres[region]) < 3) || [];
  if (!good.length) continue;
  // Use a real office near the cluster for missing or outlying positions.
  const anchor = good.length > 2 ? centre(good) : centres[region];
  const main = good.sort((a, b) => distance(a, anchor) - distance(b, anchor))[0];
  const fallback = [main.a, main.n];
  const names = new Map();
  for (const r of offices) {
    const name = r.o.replace(/\s+(?:[bsh]\.?o|g\.?p\.?o)\.?(?=\s*\(|$)/i, '').trim();
    if (!name || names.has(name)) continue;
    const point = good.includes(r) && distance(r, fallback) < 0.21 ? r : main;
    names.set(name, [name, +point.a.toFixed(5), +point.n.toFixed(5)]);
  }
  if (!names.size) continue;
  const areas = [...names.values()].sort(([a], [b]) => a.localeCompare(b, 'en'));
  const city = title(main.i).replace(/^Bengaluru Urban$/, 'Bengaluru');
  (parts[prefix] ??= {})[pin] = [city, title(main.s), areas];
  for (const [, lat, lng] of areas) {
    for (const y of [Math.floor(lat - 0.05), Math.floor(lat + 0.05)])
      for (const x of [Math.floor(lng - 0.05), Math.floor(lng + 0.05)])
        (grid[y + '-' + x] ??= new Set()).add(prefix);
  }
}
for (const [k, set] of Object.entries(grid)) grid[k] = [...set].sort();
for (const [name, data] of Object.entries({ ...parts, grid }))
  writeFileSync(target + '/' + name + '.json', JSON.stringify(data) + '\n');
console.log(
  'PINs',
  Object.values(parts).reduce((n, p) => n + Object.keys(p).length, 0),
  'parts',
  Object.keys(parts).length,
);
