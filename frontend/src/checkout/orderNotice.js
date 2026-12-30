import { liveBackend } from '../integrations/api.client';

// The order review and confirmation screens use the same connection flag.
export const orderNotice = liveBackend
  ? 'Selecting “Confirm order” sends your order to the seller. Choose how to pay at delivery during checkout.'
  : 'This checkout saves a preview on your device. No order is sent or payment collected.';
