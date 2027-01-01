export const stages = [
  ['confirmed', 'Order confirmed', 'The store has your order. Preparation is next.'],
  ['preparing', 'Preparing your order', 'The store is getting your items ready.'],
  ['ready', 'Packed', 'Your parcel is ready for a delivery partner to collect.'],
  [
    'assigned',
    'Delivery partner assigned',
    'Your delivery partner will collect the parcel from the store.',
  ],
  ['picked_up', 'Picked up', 'Your delivery partner has collected your parcel.'],
  ['out_for_delivery', 'Out for delivery', 'Your parcel is on its way to your delivery address.'],
  ['delivered', 'Delivered', 'Your delivery partner confirmed the handover.'],
];

export const isFinal = (status) => ['delivered', 'cancelled'].includes(status);
export function trackingLabel(status) {
  return (
    stages.find(([id]) => id === status)?.[1] ||
    (status === 'cancelled' ? 'Cancelled' : status?.replaceAll('_', ' ') || 'Awaiting update')
  );
}

export function deliverySteps(order) {
  const times = new Map((order.events || []).map((e) => [e.status, e.created_at]));
  const cancelled = order.status === 'cancelled';
  const index = stages.findIndex(([status]) => status === order.status);
  const rows = stages.filter(([status], i) =>
    cancelled
      ? times.has(status) || (status === 'confirmed' && order.date)
      : i >= index || times.has(status) || (status === 'confirmed' && order.date),
  );
  if (cancelled) rows.push(['cancelled', 'Order cancelled', 'This order will not be delivered.']);
  return rows.map(([id, label, detail]) => ({
    id,
    label,
    detail,
    date: times.get(id) || (id === 'confirmed' ? order.date : null),
    state:
      id === order.status
        ? 'current'
        : times.has(id) || (id === 'confirmed' && order.date)
          ? 'done'
          : 'next',
  }));
}

export function orderError(
  e,
  fallback = 'Couldn’t refresh orders. Check your connection and try again.',
) {
  if (e?.status === 401 || e?.status === 403) return 'Sign in again to see your orders.';
  if (e?.status === 404) return 'This order is no longer available.';
  if (e?.status === 429) return 'Updates are paused briefly. Please try again in a moment.';
  return fallback;
}

// A receipt contains the same milestone history, without private driver GPS or payment details.
export async function fetchProgress(api, id) {
  const path = '/api/orders/' + encodeURIComponent(id);
  try {
    const result = await api(path + '/progress', { timeoutMs: 25000 });
    if (result?.order?.id !== id || !result.order.status)
      throw new Error('Invalid progress response');
    return result;
  } catch (error) {
    if ([401, 403, 404, 429].includes(error.status)) throw error;
    const { orders } = await api('/api/orders', { timeoutMs: 25000 });
    const order = orders?.find((item) => item.id === id);
    if (!order) throw error;
    return { order, partial: true };
  }
}
