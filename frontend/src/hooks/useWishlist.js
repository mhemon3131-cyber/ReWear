// Member 2 - Feature 9: wishlist and alert state for the signed-in shopper (React hook).
//
// The backend owns the data and the alert rules. Every request returns the complete wishlist,
// so this hook only has to make sure an old answer never replaces a newer one:
// - changes are sent one after another,
// - the regular refresh waits while a change is being sent,
// - answers that arrive out of order, or for a previous user, are dropped.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { changeErrorText, errorText, getWishlist, markAlertsRead, removeFromWishlist, saveToWishlist, updateWishlistAlerts } from '../services/discoveryService';

const REFRESH_MS = 15_000;

const emptyState = (user) => ({
  user, phase: user ? 'loading' : 'signed-out', items: [], alerts: [], unreadCount: 0, storage: null, error: '',
});

/**
 * @param user        email of the demonstration login, or null when signed out
 * @param refreshKey  change this value to check for alerts immediately
 * @param onNotice    receives { tone, text } for failures and new alerts
 */
export function useWishlist({ user, refreshKey, onNotice }) {
  const [state, setState] = useState(() => emptyState(user));
  const [pending, setPending] = useState({}); // listingId -> saved state that is being sent
  const sync = useRef({ user, sent: 0, applied: 0, changes: 0, queue: Promise.resolve(), knownAlerts: null });

  const apply = useCallback((forUser, ticket, overview) => {
    const s = sync.current;
    if (forUser !== s.user || ticket < s.applied) return;
    s.applied = ticket;
    const fresh = s.knownAlerts ? overview.alerts.filter((a) => !a.read && !s.knownAlerts.has(a.id)) : [];
    s.knownAlerts = new Set(overview.alerts.map((a) => a.id));
    if (fresh.length === 1) onNotice({ tone: 'alert', text: `${fresh[0].heading}: ${fresh[0].garmentTitle}. ${fresh[0].message}` });
    else if (fresh.length > 1) onNotice({ tone: 'alert', text: `${fresh.length} new wishlist alerts.` });
    setState({ user: forUser, phase: 'ready', error: '', ...overview });
  }, [onNotice]);

  const refresh = useCallback(async () => {
    const s = sync.current;
    if (!user || s.changes > 0) return;
    const ticket = ++s.sent;
    try {
      apply(user, ticket, await getWishlist(user));
    } catch (err) {
      if (user !== s.user || ticket < s.applied) return;
      // Keep showing what we have, together with the reason it may be out of date.
      setState((prev) => ({ ...(prev.user === user ? prev : emptyState(user)), phase: 'error', error: errorText(err) }));
    }
  }, [user, apply]);

  /** Sends one change. Resolves to '' on success, otherwise to the reason it failed. */
  const change = useCallback((send) => {
    const s = sync.current;
    s.changes += 1;
    const run = s.queue.then(async () => {
      const ticket = ++s.sent;
      try {
        apply(user, ticket, await send(user));
        return '';
      } catch (err) {
        return changeErrorText(err);
      } finally {
        s.changes -= 1;
      }
    });
    s.queue = run;
    return run;
  }, [user, apply]);

  useEffect(() => {
    const s = sync.current;
    if (s.user !== user) Object.assign(s, { user, knownAlerts: null });
    refresh();
  }, [user, refreshKey, refresh]);

  useEffect(() => {
    if (!user) return undefined;
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const timer = setInterval(refreshIfVisible, REFRESH_MS);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [user, refresh]);

  const view = state.user === user ? state : emptyState(user);
  const savedIds = useMemo(() => new Set(view.items.map((i) => i.listingId)), [view.items]);

  /** Saves or removes a garment. Resolves to true when the server confirmed it. */
  const toggle = async (listingId) => {
    if (listingId in pending) return false;
    const save = !savedIds.has(listingId);
    setPending((p) => ({ ...p, [listingId]: save }));
    const error = await change((u) => (save ? saveToWishlist(u, listingId) : removeFromWishlist(u, listingId)));
    setPending((p) => Object.fromEntries(Object.entries(p).filter(([id]) => id !== listingId)));
    if (error) onNotice({ tone: 'error', text: error });
    return !error;
  };

  return {
    ...view,
    refresh,
    toggle,
    isSaved: (listingId) => pending[listingId] ?? savedIds.has(listingId),
    isPending: (listingId) => listingId in pending,
    updateAlerts: (listingId, settings) => change((u) => updateWishlistAlerts(u, listingId, settings)),
    markRead: (ids) => change((u) => markAlertsRead(u, ids)),
  };
}
