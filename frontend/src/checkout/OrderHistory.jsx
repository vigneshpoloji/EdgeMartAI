import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, ShoppingBag, Search } from 'lucide-react';
import { useCheckout } from './CheckoutProvider';
import CheckoutModal from './CheckoutModal';
import OrderReceipt from './OrderReceipt';
import { trackingLabel, orderError } from '../delivery/tracking.model.js';
import OrderTracking from '../delivery/OrderTracking';
import { money } from './checkout.model';
export function OrderHistoryContent({ onClose }) {
  const { orders, cancel, persisted, liveBackend, refreshOrders, error: loadError } = useCheckout();
  const [selected, setSelected] = useState(''),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState('all'),
    [confirm, setConfirm] = useState(false),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false);
  const order = orders.find((o) => o.id === selected),
    shown = orders.filter(
      (o) =>
        (filter === 'all' || o.status === filter) &&
        `${o.id} ${o.items.map((i) => i.name).join(' ')}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  return (
    <div className="em-pay-history">
      {error && <p role="alert">{error}</p>}{' '}
      {!order && loadError && (
        <p role="alert">
          {loadError}{' '}
          <button className="em-pay-text" onClick={refreshOrders}>
            Retry
          </button>
        </p>
      )}
      {order ? (
        <>
          <button
            className="em-pay-text"
            onClick={() => {
              setError('');
              setSelected('');
              setConfirm(false);
            }}
          >
            <ArrowLeft size={15} />
            All orders
          </button>
          {liveBackend && <OrderTracking key={order.id} order={order} />}{' '}
          <OrderReceipt order={order} />{' '}
          {(liveBackend ? order.status === 'confirmed' : order.status === 'preview') &&
            (confirm ? (
              <div className="em-pay-cancel-confirm">
                <p>Cancel this order?</p>
                <button
                  className="em-pay-secondary"
                  disabled={pending}
                  onClick={async () => {
                    setPending(true);
                    try {
                      await cancel(order.id);
                      setConfirm(false);
                    } catch (e) {
                      setError(
                        e.status === 409
                          ? 'Your order has changed. Check the current stage before cancelling.'
                          : orderError(
                              e,
                              'Couldn’t confirm cancellation. Refresh the order and check its status.',
                            ),
                      );
                    } finally {
                      setPending(false);
                    }
                  }}
                >
                  Confirm cancellation
                </button>
                <button className="em-pay-text" onClick={() => setConfirm(false)}>
                  Keep order
                </button>
              </div>
            ) : (
              <button className="em-pay-text" onClick={() => setConfirm(true)}>
                Cancel order
              </button>
            ))}
        </>
      ) : (
        <>
          <span className="em-pay-eyebrow">ALL YOUR WORLDS. ONE ORDER BOOK.</span>
          <h2>{liveBackend ? 'Your orders' : 'Your preview orders'}</h2>
          <p>
            {liveBackend
              ? 'Track delivery and view orders across devices.'
              : persisted
                ? 'Saved in this tab until sign-out.'
                : 'Saved for this visit.'}
          </p>
          <div className="em-pay-history-tools">
            <label>
              <Search size={16} />
              <input
                aria-label="Search orders"
                placeholder="Search product or order ID"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter orders"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {[
                'all',
                ...(liveBackend
                  ? [
                      'confirmed',
                      'preparing',
                      'ready',
                      'assigned',
                      'picked_up',
                      'out_for_delivery',
                      'delivered',
                    ]
                  : ['preview']),
                'cancelled',
              ].map((s) => (
                <option key={s} value={s}>
                  {trackingLabel(s)}
                </option>
              ))}
            </select>
          </div>
          {shown.map((saved) => (
            <button
              className="em-pay-order-card"
              key={saved.id}
              onClick={() => setSelected(saved.id)}
            >
              <span>
                <small>
                  {trackingLabel(saved.status).toUpperCase()} ·{' '}
                  {saved.paymentStatus.replaceAll('_', ' ')}
                </small>
                <strong>
                  {saved.items[0].name}
                  {saved.items.length > 1 ? ` + ${saved.items.length - 1} more` : ''}
                </strong>
                <small>
                  {saved.id} · {new Date(saved.date).toLocaleDateString('en-IN')}
                </small>
              </span>
              <b>{money(saved.amount.total)}</b>
              <ArrowRight size={18} />
            </button>
          ))}
          {!shown.length && !loadError && (
            <div className="em-pay-empty">
              <ShoppingBag size={40} />
              <h3>{orders.length ? 'No matching orders' : 'Your next order starts here.'}</h3>
              <p>
                {liveBackend
                  ? 'Confirmed orders will appear here.'
                  : 'Save a checkout preview to see it here.'}
              </p>
              <button className="em-pay-primary" onClick={onClose}>
                Continue shopping
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
export default function OrderHistory() {
  const { historyOpen, setHistoryOpen } = useCheckout();
  return (
    historyOpen && (
      <CheckoutModal title="My orders" onClose={() => setHistoryOpen(false)}>
        <OrderHistoryContent onClose={() => setHistoryOpen(false)} />
      </CheckoutModal>
    )
  );
}
