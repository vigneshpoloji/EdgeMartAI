import React, { useEffect } from 'react';
import {
  BadgeCheck,
  Check,
  ClipboardCheck,
  Package,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import { useCheckout } from '../checkout/CheckoutProvider';
import { money } from '../checkout/checkout.model';
import DeliveryLocationForm from './DeliveryLocationForm';
import { deliverySteps, isFinal } from './tracking.model.js';
import { mapUrls, indianDate } from './driver.model.js';
import './delivery.css';

const symbols = {
  confirmed: ClipboardCheck,
  preparing: ShoppingBag,
  ready: Package,
  assigned: UserRound,
  picked_up: PackageCheck,
  out_for_delivery: Truck,
  delivered: BadgeCheck,
  cancelled: X,
};

export default function OrderTracking({ order }) {
  const { progress, setTrackingId, acceptOrder, refreshOrders, syncing, error } = useCheckout();
  const { id, status } = order;
  useEffect(() => {
    setTrackingId(id);
    return () => setTrackingId('');
  }, [id, setTrackingId]);
  const data = progress?.order?.id === id && progress.order.status === status ? progress : null;
  const steps = deliverySteps(order);
  const current = steps.find((s) => s.state === 'current');
  const Icon = symbols[status] || Package;
  const loc = status === 'out_for_delivery' ? data?.location : null;
  const urls = mapUrls(loc);
  const gpsDelay = loc && (error || loc.stale || Date.now() - Date.parse(loc.recordedAt) > 30000);
  const paidAt = order.events?.find((e) => e.status === 'paid_upi_delivery')?.created_at;
  const final = isFinal(status);
  return (
    <section
      className={'em-tracking' + (status === 'cancelled' ? ' is-cancelled' : '')}
      aria-label="Order tracking"
    >
      <header className="em-track-head">
        <span className="em-track-art">
          <Icon size={25} strokeWidth={1.8} />
        </span>
        <div>
          <span className="em-track-kicker">Order tracking</span>
          <h3 aria-live="polite">{current?.label || 'Delivery update'}</h3>
        </div>
        {!final && (
          <button
            type="button"
            className="em-track-refresh"
            aria-label="Refresh order status"
            title="Refresh order status"
            onClick={refreshOrders}
            disabled={syncing}
          >
            <RefreshCw size={17} />
          </button>
        )}
      </header>
      <p className="em-track-info">{current?.detail}</p>
      {!final && (error || data?.partial) && (
        <div className="em-track-delay" role="status">
          {error || 'Order status updated. Partner details are temporarily unavailable.'}
          <button type="button" onClick={refreshOrders} disabled={syncing}>
            {syncing ? 'Checking…' : 'Retry'}
          </button>
        </div>
      )}
      <DeliveryLocationForm key={id} order={order} onSaved={acceptOrder} />
      <ol aria-label="Delivery progress">
        {steps.map(({ id: key, label, date, state }) => {
          const Symbol = state === 'done' ? Check : symbols[key];
          return (
            <li
              key={key}
              className={'is-' + state}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className="em-track-icon">
                <Symbol aria-hidden="true" size={16} strokeWidth={state === 'done' ? 3 : 2} />
              </span>
              <span className="em-track-label">{label}</span>
              {date && <time dateTime={date}>{indianDate(date, true)}</time>}
            </li>
          );
        })}
      </ol>
      {data?.driver?.name && !final && (
        <div className="em-track-partner">
          <UserRound size={17} /> Delivery partner <strong>{data.driver.name}</strong>
        </div>
      )}
      {status === 'out_for_delivery' && urls && (
        <div className="em-track-map">
          <small>
            {gpsDelay ? 'Last known location · Updates delayed' : 'Driver location'} ·{' '}
            {indianDate(loc.recordedAt, true)}
            {Number.isFinite(loc.accuracy) && ' · ±' + Math.round(loc.accuracy) + ' m'}
          </small>
          <iframe
            title="Delivery partner location"
            src={urls.embed}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <a href={urls.open} target="_blank" rel="noreferrer">
            Open map · © OpenStreetMap contributors
          </a>
        </div>
      )}
      {status === 'out_for_delivery' && !urls && !error && !data?.partial && (
        <small>Live map available when your driver shares their location.</small>
      )}
      {data?.upiId &&
        status === 'out_for_delivery' &&
        !error &&
        order.paymentStatus === 'upi_due' && (
          <section className="em-tracking-upi" aria-label="UPI at delivery">
            <strong>
              Pay {money(order.amount.total)} to {order.store.name} at delivery
            </strong>
            <p>
              UPI ID <code>{data.upiId}</code>
            </p>
            <small>
              Verify the recipient in your UPI app and share the payment reference with the store.
            </small>
          </section>
        )}
      {paidAt && <small>Store confirmed UPI payment · {indianDate(paidAt, true)}</small>}
    </section>
  );
}
