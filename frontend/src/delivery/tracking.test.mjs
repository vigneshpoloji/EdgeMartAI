import assert from 'node:assert/strict';
import test from 'node:test';
import { deliverySteps, fetchProgress, isFinal, orderError, stages } from './tracking.model.js';

test('progress has one current milestone and never timestamps a future step', () => {
  for (const [i, [status]] of stages.entries()) {
    const events = stages
      .slice(0, i + 1)
      .map(([key], j) => ({ status: key, created_at: new Date(1000 * j).toISOString() }));
    const rows = deliverySteps({ events, status });
    assert.equal(rows.length, 7);
    assert.equal(rows.filter((r) => r.state === 'current').length, 1);
    assert.equal(rows[i].id, status);
    assert.equal(rows.filter((r) => r.state === 'done').length, i);
    assert.ok(rows.slice(i + 1).every((r) => !r.date && r.state === 'next'));
  }
});
test('legacy, paid and cancelled orders do not invent pickup or dispatch events', () => {
  const row = (status) => ({ status, created_at: '2027-01-01T10:00:00Z' });
  const legacy = deliverySteps({
    status: 'delivered',
    events: [
      'confirmed',
      'preparing',
      'ready',
      'out_for_delivery',
      'paid_upi_delivery',
      'delivered',
    ].map(row),
  });
  assert.deepEqual(
    legacy.map((r) => r.id),
    ['confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered'],
  );
  assert.deepEqual(
    deliverySteps({ status: 'cancelled', events: ['confirmed', 'cancelled'].map(row) }).map(
      (r) => r.id,
    ),
    ['confirmed', 'cancelled'],
  );
  assert.ok(isFinal('delivered') && isFinal('cancelled') && !isFinal('ready'));
});
test('failed progress fetch recovers only the requested receipt and hides technical messages', async () => {
  const order = { id: 'order/a', status: 'ready' },
    calls = [];
  const api = async (path) => {
    calls.push(path);
    if (path === '/api/orders') return { orders: [{ id: 'other' }, order] };
    throw Error('NETWORK_ERROR');
  };
  const result = await fetchProgress(api, order.id);
  assert.deepEqual(calls, ['/api/orders/order%2Fa/progress', '/api/orders']);
  assert.equal(result.order, order);
  assert.ok(result.partial);
  assert.doesNotMatch(orderError(Error('NETWORK_ERROR')), /NETWORK_ERROR/);
  await assert.rejects(fetchProgress(api, 'missing'));
});
test('access errors and throttling never trigger another request', async () => {
  for (const status of [401, 403, 404, 429]) {
    let n = 0;
    await assert.rejects(
      fetchProgress(async () => {
        n++;
        throw Object.assign(Error('failure'), { status });
      }, 'id'),
      { status },
    );
    assert.equal(n, 1);
  }
});
