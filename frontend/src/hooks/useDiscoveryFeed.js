// Member 2 - Feature 8: personalized feed state (React hook). Ranking happens on the backend.
import { useCallback, useEffect, useState } from 'react';
import { changeErrorText, errorText, getFeed, hideFromFeed, recordInteraction, saveFeedPreferences, unhideInFeed } from '../services/discoveryService';

const PAGE_SIZE = 8;

/**
 * @param user        email of the demonstration login, or null when signed out
 * @param refreshKey  change this value to load the feed again
 * @param onNotice    receives { tone, text, action? }
 */
export function useDiscoveryFeed({ user, refreshKey, onNotice }) {
  const [state, setState] = useState({ user, phase: 'loading', data: null, error: '' });
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [reloadCount, setReloadCount] = useState(0);
  // The shopper saved or opened something since the feed was loaded. The order is not changed
  // under their cursor; the page offers an "Update feed" button instead.
  const [stale, setStale] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getFeed(user, limit, { signal }).then(
      (data) => {
        if (signal.aborted) return;
        setState({ user, phase: 'ready', data, error: '' });
        setStale(false);
      },
      (err) => {
        if (signal.aborted) return;
        setState((prev) => ({ user, phase: 'error', data: prev.user === user ? prev.data : null, error: errorText(err) }));
      },
    );
    return () => controller.abort();
  }, [user, limit, refreshKey, reloadCount]);

  const reload = useCallback(() => setReloadCount((n) => n + 1), []);
  const markStale = useCallback(() => setStale(true), []);

  /** Resolves to '' on success, otherwise to the reason it failed. */
  const thenReload = async (request) => {
    try {
      await request;
      reload();
      return '';
    } catch (err) {
      return changeErrorText(err);
    }
  };
  const orNotice = async (result) => {
    const error = await result;
    if (error) onNotice({ tone: 'error', text: error });
    return !error;
  };

  const unhide = (listingId) => orNotice(thenReload(unhideInFeed(user, listingId)));
  const hide = async (listing) => {
    if (!(await orNotice(thenReload(hideFromFeed(user, listing.id))))) return;
    onNotice({ tone: 'info', text: `"${listing.title}" is hidden from your feed.`, action: { label: 'Undo', run: () => unhide(listing.id) } });
  };

  /** Remember that the shopper opened checkout, a swap or the outfit builder for a listing. */
  const track = (listingId, type) => {
    if (!user || !listingId) return;
    // Best effort: a failure here must never get in the way of buying or swapping.
    recordInteraction(user, listingId, type).then(markStale, () => {});
  };

  return {
    ...(state.user === user ? state : { phase: 'loading', data: null, error: '' }),
    stale,
    reload,
    markStale,
    showMore: () => setLimit((n) => Math.min(n + PAGE_SIZE, 100)),
    savePreferences: (preferences) => thenReload(saveFeedPreferences(user, preferences)),
    hide,
    unhideAll: () => unhide(),
    track,
  };
}
