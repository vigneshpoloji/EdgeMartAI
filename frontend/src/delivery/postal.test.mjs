import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { addressWithPlace, byPin, nearDevice } from './postal.js';

const dir = new URL('../../public/assets/postal-v1/', import.meta.url);
const load = (key) => JSON.parse(readFileSync(new URL(key + '.json', dir)));

test('directory covers Indian PINs with usable area points', () => {
  let count = 0;
  for (const file of readdirSync(dir).filter((name) => /^\d\d\.json$/.test(name))) {
    for (const [pin, [city, state, areas]] of Object.entries(load(file.slice(0, 2)))) {
      assert.ok(pin.startsWith(file.slice(0, 2)) && city && state && areas.length);
      for (const [name, lat, lng] of areas)
        assert.ok(name && lat > 6 && lat < 38 && lng > 68 && lng < 98);
      count++;
    }
  }
  assert.ok(count > 19000);
});
test('PIN, unknown PIN, and locality choices', async () => {
  assert.deepEqual(await byPin('000000', load), []);
  assert.deepEqual(await byPin('500000', load), []);
  const [place] = await byPin('500081', load);
  assert.deepEqual([place.area, place.city, place.state], ['Cyberabad', 'Hyderabad', 'Telangana']);
  assert.ok((await byPin('110001', load)).length > 1);
});
test('GPS offers nearby postal details and preserves original position', async () => {
  const gps = { lat: 17.441638, lng: 78.391092 };
  const place = await nearDevice(gps, load);
  assert.equal(place.pin, '500081');
  assert.equal(place.lat, gps.lat);
  assert.equal(place.lng, gps.lng);
  assert.equal(await nearDevice({ lat: 0, lng: 0 }, load), null);
});
test('changing PIN preserves street and custom landmark, removes previous generated details', async () => {
  const [place] = await byPin('500081', load);
  const address = addressWithPlace({ street: '12 Road', area: 'Near library' }, place);
  const cleared = addressWithPlace(address, { pin: '5' }, place);
  assert.equal(cleared.street, '12 Road');
  assert.equal(cleared.area, 'Near library');
  assert.equal(cleared.city, '');
  assert.equal(cleared.state, '');
});
