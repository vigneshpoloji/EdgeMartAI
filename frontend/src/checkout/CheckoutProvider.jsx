import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '../authentication/AuthProvider';
import { appendOrder, cancelPreviewOrder, loadOrders, persistOrders } from './preview.orders';
import { sellerPreviewEnabled, sellerRepository } from '../sellers/seller.repository';
import { backend, liveBackend } from '../integrations/api.client';
import {
  announceCommerceChange,
  subscribeCommerceChanges,
} from '../integrations/commerce.events.js';

import { orderError, fetchProgress, isFinal } from '../delivery/tracking.model.js';
const Context = createContext(null);
let storage;
try {
  storage = window.sessionStorage;
} catch {
  /* In-memory orders remain available. */
}

export function CheckoutProvider({ children }) {
  const auth = useAuth();
  const owner = auth.user?.id || '';
  const [state, setState] = useState(() => ({
    owner,
    orders: liveBackend ? [] : loadOrders(storage, owner),
  }));
  const orders = state.owner === owner ? state.orders : [];
  const [persisted, setPersisted] = useState(Boolean(storage));
  const [historyOpen, setHistoryOpen] = useState(false);
  const [error, setError] = useState('');

  const [trackingId, setTrackingId] = useState('');
  const [progress, setProgress] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const retry = useRef(null);
  const revision = useRef(0);
  const activeOrder = orders.find((item) => item.id === trackingId);
  const finished = isFinal(activeOrder?.status);
  const acceptOrder = useCallback(
    (order) => {
      revision.current++;
      setState((old) =>
        old.owner !== owner
          ? old
          : {
              owner,
              orders: old.orders.map((item) => (item.id === order.id ? order : item)),
            },
      );
      setError('');
    },
    [owner],
  );

  useEffect(() => {
    setError('');
    setProgress(null);
    setSyncing(false);
    if (!liveBackend || !owner || auth.user?.role === 'driver' || finished) return;
    let active = true,
      running = false,
      timer,
      failures = 0;
    const refresh = async () => {
      if (!active || running || document.hidden) return;
      clearTimeout(timer);
      if (navigator.onLine === false) {
        setError('You’re offline. Updates will resume when you reconnect.');
        return;
      }
      const ticket = revision.current;
      running = true;
      setSyncing(true);
      try {
        const result = trackingId
          ? await fetchProgress(backend.api, trackingId)
          : await backend.api('/api/orders', { timeoutMs: 25000 });
        if (!active || ticket !== revision.current) return;
        if (trackingId) {
          setState((old) =>
            old.owner !== owner
              ? old
              : {
                  owner,
                  orders: old.orders.map((o) => (o.id === trackingId ? result.order : o)),
                },
          );
          setProgress({ ...result, owner });
        } else {
          setState({ owner, orders: result.orders });
        }
        failures = 0;
        setError('');
      } catch (e) {
        if (!active || ticket !== revision.current) return;
        failures++;
        setError(
          orderError(
            e,
            trackingId ? 'Showing the last confirmed update. Retrying automatically.' : undefined,
          ),
        );
      } finally {
        running = false;
        if (active) {
          setSyncing(false);
          const delay = failures
            ? Math.min(60000, 5000 * 2 ** Math.min(failures - 1, 4))
            : trackingId
              ? 5000
              : historyOpen
                ? 12000
                : 30000;
          if (!document.hidden) timer = setTimeout(refresh, delay);
        }
      }
    };
    retry.current = refresh;
    void refresh();
    const unsubscribe = subscribeCommerceChanges(refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      retry.current = null;
      clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [owner, auth.user?.role, trackingId, finished, historyOpen]);

  useEffect(() => {
    if (auth.loading) return;
    if (state.owner !== owner) {
      setTrackingId('');
      setState({ owner, orders: liveBackend ? [] : loadOrders(storage, owner) });
      setHistoryOpen(false);
      return;
    }
    if (!liveBackend) setPersisted(persistOrders(storage, owner, state.orders));
    else setPersisted(true);
  }, [owner, state, auth.loading]);

  const update = (action) =>
    setState((old) => ({ owner, orders: action(old.owner === owner ? old.orders : []) }));

  return (
    <Context.Provider
      value={{
        orders,
        persisted,
        historyOpen,
        setHistoryOpen,
        error,
        liveBackend,
        progress: progress?.owner === owner ? progress : null,
        syncing,
        refreshOrders: () => retry.current?.(),
        setTrackingId,
        acceptOrder,
        save: async (order, location) => {
          if (liveBackend) {
            const { order: saved } = await backend.api('/api/orders', {
              method: 'POST',
              body: {
                items: order.items,
                address: order.address,
                preferences: order.preferences,
                payment: order.payment,
                coupon: order.coupon,
                location,
                idempotencyKey: order.id,
              },
            });
            revision.current++;
            update((old) => [saved, ...old.filter((o) => o.id !== saved.id)]);
            announceCommerceChange();
            return saved;
          }
          if (sellerPreviewEnabled) sellerRepository.recordOrder(order);
          update((old) => appendOrder(old, order));
          return order;
        },
        cancel: async (id) => {
          if (liveBackend) {
            const { order } = await backend.api(`/api/orders/${encodeURIComponent(id)}/cancel`, {
              method: 'POST',
              body: {},
            });
            acceptOrder(order);
            announceCommerceChange();
            return;
          }
          const order = orders.find((o) => o.id === id);
          if (order && sellerPreviewEnabled) {
            sellerRepository.recordOrder({ ...order, status: 'cancelled' });
          }
          update((old) => cancelPreviewOrder(old, id));
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useCheckout() {
  const context = useContext(Context);
  if (!context) throw new Error('CheckoutProvider is required');
  return context;
}
