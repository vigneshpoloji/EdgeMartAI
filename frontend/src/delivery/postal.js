const loaded = new Map();

async function readPart(key) {
  if (loaded.has(key)) return loaded.get(key);
  const response = await fetch('/assets/postal-v1/' + key + '.json', {
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 404) return {};
  if (!response.ok) throw new Error('Directory unavailable');
  const data = await response.json();
  loaded.set(key, data);
  return data;
}

function offices(pin, row) {
  if (!row) return [];
  const [city, state, areas] = row;
  return areas.map(([area, lat, lng]) => ({ pin, city, state, area, lat, lng, source: 'pin' }));
}

export async function byPin(pin, load = readPart) {
  if (!/^[1-9]\d{5}$/.test(pin)) return [];
  return offices(pin, (await load(pin.slice(0, 2)))[pin]);
}

// Nearest office is a suggestion. Keep the device fix for distance and navigation.
export async function nearDevice({ lat, lng }, load = readPart) {
  const grid = await load('grid');
  const keys = grid[Math.floor(lat) + '-' + Math.floor(lng)] || [];
  const sections = await Promise.all(keys.map((key) => load(key)));
  const scale = Math.cos((lat * Math.PI) / 180);
  let best = 4,
    result = null;
  for (const section of sections) {
    for (const [pin, row] of Object.entries(section)) {
      for (const office of offices(pin, row)) {
        const km = 111.2 * Math.hypot(office.lat - lat, (office.lng - lng) * scale);
        if (km < best) {
          best = km;
          result = { ...office, lat, lng, source: 'gps' };
        }
      }
    }
  }
  return result;
}

export function addressWithPlace(address, place, previous) {
  const next = { ...address, pin: place?.pin || '' };
  for (const field of ['city', 'state', 'area']) {
    const changedPin = address.pin && address.pin !== next.pin;
    if (
      !address[field] ||
      address[field] === previous?.[field] ||
      (changedPin && field !== 'area')
    ) {
      next[field] = place?.[field] || '';
    }
  }
  return next;
}
