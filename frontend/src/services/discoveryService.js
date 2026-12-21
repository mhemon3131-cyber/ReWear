// Member 2: API layer for Buyer Experience & Fashion Discovery.
// Unlike some older service helpers, this module never invents a "success" result:
// - BackendUnreachableError: the request could not reach the server (network/CORS/offline).
// - ApiError: the server answered with an error status. Callers must show it, not hide it.
import { toQueryString } from '../discovery/marketplaceFilters';

const API_ROOT = (import.meta.env && import.meta.env.VITE_API_URL) || 'http://localhost:5001/api/v1';
const DISCOVERY = `${API_ROOT}/discovery`;
let accessToken = '';

export const setDiscoveryAccessToken = (token) => { accessToken = token || ''; };

export class BackendUnreachableError extends Error {
  constructor(cause) {
    super('The ReWear backend could not be reached.');
    this.name = 'BackendUnreachableError';
    this.cause = cause;
  }
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Readable reason why something could not be loaded. */
export const errorText = (err) => (err instanceof BackendUnreachableError ? 'The ReWear server could not be reached.' : err.message);
/** Readable reason why a change could not be saved. */
export const changeErrorText = (err) => (err instanceof BackendUnreachableError ? `${errorText(err)} Nothing was changed.` : err.message);

// `user` is the email of the demonstration login. It is sent as a header, never in the URL.
async function request(path, { user, ...options } = {}) {
  let res;
  try {
    // Content-Type only when sending a body: a plain GET then needs no CORS preflight.
    res = await fetch(DISCOVERY + path, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? {
          Authorization: `Bearer ${accessToken}`,
          'X-ReWear-User': encodeURIComponent(`Bearer ${accessToken}`),
        } : user ? { 'X-ReWear-User': encodeURIComponent(user) } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new BackendUnreachableError(err);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join(', ') : data?.message || `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return data;
}

// ---- Feature 6: Advanced Multi-Filter Marketplace Search ----
export function searchListings(criteria, { signal } = {}) {
  return request(`/search${toQueryString(criteria)}`, { signal });
}

// ---- Feature 7: AI Visual & Natural-Language Search ----
export const getAiSearchStatus = ({ signal } = {}) => request('/ai-search/status', { signal });
/** payload: { query?, imageType?, imageData?, colorSample?, sampleWidth? } */
export const aiSearch = (payload, { signal } = {}) => request('/ai-search', { method: 'POST', body: JSON.stringify(payload), signal });

// ---- Feature 10: Outfit Builder & Digital Lookbook ----
// Lookbooks belong to the signed-in demonstration login, so every call names the user.
export const getLookbookStatus = (user) => request('/lookbooks/status', { user });
export const listLookbooks = (user) => request('/lookbooks', { user });
export const getLookbook = (user, id) => request(`/lookbooks/${encodeURIComponent(id)}`, { user });
export const createLookbook = (user, payload) => request('/lookbooks', { method: 'POST', body: JSON.stringify(payload), user });
export const updateLookbook = (user, id, payload) =>
  request(`/lookbooks/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload), user });
export const deleteLookbook = (user, id) => request(`/lookbooks/${encodeURIComponent(id)}`, { method: 'DELETE', user });

// ---- Feature 9: Smart Wishlist & Price/Availability Alerts ----
// Each call answers with the complete wishlist: { storage, items, alerts, unreadCount }.
const wishlistItem = (id) => `/wishlist/${encodeURIComponent(id)}`;
export const getWishlist = (user) => request('/wishlist', { user });
export const saveToWishlist = (user, id) => request(wishlistItem(id), { user, method: 'PUT' });
export const removeFromWishlist = (user, id) => request(wishlistItem(id), { user, method: 'DELETE' });
export const updateWishlistAlerts = (user, id, settings) => request(wishlistItem(id), { user, method: 'PATCH', body: JSON.stringify(settings) });
/** Omit `ids` to mark every alert as read. */
export const markAlertsRead = (user, ids) => request('/wishlist/alerts/read', { user, method: 'POST', body: JSON.stringify({ ids }) });

// ---- Feature 8: Personalized Fashion Discovery Feed ----
export const getFeed = (user, limit, { signal } = {}) => request(`/feed?limit=${limit}`, { user, signal });
export const saveFeedPreferences = (user, { categories, sizes, modes, maxPrice }) =>
  request('/feed/preferences', { user, method: 'PUT', body: JSON.stringify({ categories, sizes, modes, maxPrice }) });
export const recordInteraction = (user, listingId, type) =>
  request('/feed/interactions', { user, method: 'POST', body: JSON.stringify({ listingId, type }) });
export const hideFromFeed = (user, id) => request(`/feed/hidden/${encodeURIComponent(id)}`, { user, method: 'PUT' });
/** Omit `id` to show every hidden garment again. */
export const unhideInFeed = (user, id) => request(id ? `/feed/hidden/${encodeURIComponent(id)}` : '/feed/hidden', { user, method: 'DELETE' });
