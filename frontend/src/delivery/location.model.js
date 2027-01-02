export function validateLocation(value) {
  if (
    !value ||
    !Number.isFinite(value.lat) ||
    !Number.isFinite(value.lng) ||
    Math.abs(value.lat) > 90 ||
    Math.abs(value.lng) > 180
  )
    return 'Use your current location or enter a PIN code and select your locality.';
  return '';
}

export const needsDeliveryLocation = (order) =>
  Boolean(order && !order.location && ['confirmed', 'preparing', 'ready'].includes(order.status));
