// Member 2 - Feature 9: Smart Wishlist & Price/Availability Alerts (window).
import React, { useEffect, useState } from 'react';
import { Bell, BellRing, CreditCard, Heart, Layers, RefreshCw, Trash2, TrendingDown, TrendingUp, X } from 'lucide-react';
import GarmentThumb from './GarmentThumb';
import { AVAILABILITY_LABELS } from '../discovery/outfitModel';
import { MODE_LABELS, PRICE_MODES, formatPrice, offeredPrices, parseAmount } from '../discovery/wishlistModel';

const btn = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const primary = `${btn} bg-[#542747] text-white hover:bg-[#A94F2C]`;
const secondary = `${btn} border border-[#E9C7B7] bg-white text-[#542747] hover:bg-[#FFF5EB]`;
const field = 'rounded-lg border border-[#E9C7B7] bg-white px-2.5 py-1.5 text-xs text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]';
const AVAILABILITY_CLS = {
  available: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  reserved: 'border-amber-200 bg-amber-50 text-amber-900',
  unavailable: 'border-gray-300 bg-gray-100 text-gray-700',
  missing: 'border-red-200 bg-red-50 text-red-800',
};

function AlertSettings({ item, onUpdate }) {
  const { settings, currentPrices } = item;
  const offered = PRICE_MODES.filter((mode) => currentPrices?.[mode] != null);
  const [mode, setMode] = useState(settings.target?.mode ?? offered[0] ?? 'buy');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = async (changes) => {
    setBusy(true);
    const failure = await onUpdate(item.listingId, changes);
    setBusy(false);
    setError(failure);
    return !failure;
  };
  const setTarget = async (e) => {
    e.preventDefault();
    const parsed = parseAmount(amount, 'Target price');
    if (parsed.error) setError(parsed.error);
    else if (await update({ target: { mode, amount: parsed.amount } })) setAmount('');
  };

  return (
    <div className="space-y-2 rounded-xl bg-[#FFF5EB] p-3 text-xs" data-testid="m2-alert-settings">
      <div className="flex flex-wrap gap-x-5 gap-y-1.5">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="accent-[#A94F2C]" disabled={busy} checked={settings.notifyPriceDrop} onChange={(e) => update({ notifyPriceDrop: e.target.checked })} />
          Any price drop
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="accent-[#A94F2C]" disabled={busy} checked={settings.notifyAvailability} onChange={(e) => update({ notifyAvailability: e.target.checked })} />
          Availability changes
        </label>
      </div>
      {settings.target && (
        <p className="flex flex-wrap items-center gap-2 font-semibold text-[#542747]">
          Target: {formatPrice(settings.target.mode, settings.target.amount)} or less
          <button type="button" className="underline" disabled={busy} onClick={() => update({ target: null })}>Remove target</button>
        </p>
      )}
      {offered.length > 0 && (
        <form onSubmit={setTarget} noValidate className="flex flex-wrap items-center gap-2">
          <span>Tell me when the price to</span>
          <select aria-label="Price type" className={field} value={offered.includes(mode) ? mode : offered[0]} onChange={(e) => setMode(e.target.value)}>
            {offered.map((m) => <option key={m} value={m}>{MODE_LABELS[m].toLowerCase()}</option>)}
          </select>
          <span>is at most</span>
          <input
            type="number" min="1" inputMode="numeric" aria-label="Target price" className={`${field} w-24`} value={amount}
            placeholder={`< ${currentPrices[offered.includes(mode) ? mode : offered[0]]}`} onChange={(e) => setAmount(e.target.value)}
          />
          <button type="submit" className={secondary} disabled={busy}>{settings.target ? 'Change target' : 'Set target'}</button>
        </form>
      )}
      {error && <p role="alert" className="font-semibold text-red-700">{error}</p>}
    </div>
  );
}

function SavedGarment({ item, highlighted, removing, onRemove, onUpdateAlerts, onBuy, onSwap, onOutfit }) {
  const [showAlerts, setShowAlerts] = useState(false);
  const { garment, availability, listing } = item;
  const canAct = availability === 'available' && listing;
  const changes = new Map(item.priceChanges.map((c) => [c.mode, c]));

  return (
    <li id={`m2-saved-${item.listingId}`} className={`space-y-3 rounded-2xl border bg-white p-3 ${highlighted ? 'border-[#A94F2C] ring-2 ring-[#A94F2C]' : 'border-[#E9C7B7]'}`} data-testid="m2-wishlist-item">
      <div className="flex gap-3">
        <GarmentThumb src={garment.image} alt={garment.title} className={`h-28 w-22 shrink-0 rounded-xl ${availability === 'available' ? '' : 'opacity-60 grayscale'}`} />
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="text-sm font-bold text-[#542747]">{garment.title}</h3>
          <p className="text-[11px] text-[#38302F]/60">{garment.brand} · Size {garment.size} · saved {new Date(item.savedAt).toLocaleDateString()}</p>
          <span className={`inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${AVAILABILITY_CLS[availability]}`}>{AVAILABILITY_LABELS[availability]}</span>
          <ul className="space-y-0.5 text-xs">
            {offeredPrices(garment).map(({ mode, amount }) => {
              const change = changes.get(mode);
              const Icon = change?.percent > 0 ? TrendingUp : TrendingDown;
              return (
                <li key={mode} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[#38302F]/60">{MODE_LABELS[mode]}</span>
                  <span className="font-bold text-[#542747]">{formatPrice(mode, amount)}</span>
                  {change && (
                    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${change.to < change.from ? 'text-emerald-700' : 'text-[#A94F2C]'}`}>
                      <Icon className="h-3 w-3" /> {change.percent > 0 ? '+' : ''}{change.percent}% since you saved it at {formatPrice(mode, change.from)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {canAct && listing.modes.includes('buy') && <button type="button" className={primary} onClick={() => onBuy(listing)}><CreditCard className="h-3.5 w-3.5" /> Buy</button>}
        {canAct && listing.modes.includes('swap') && <button type="button" className={secondary} onClick={() => onSwap(listing)}><RefreshCw className="h-3.5 w-3.5" /> Swap</button>}
        {listing && <button type="button" className={secondary} onClick={() => onOutfit(listing)}><Layers className="h-3.5 w-3.5" /> Add to outfit</button>}
        <button type="button" className={secondary} aria-expanded={showAlerts} onClick={() => setShowAlerts((s) => !s)}><Bell className="h-3.5 w-3.5" /> Alert settings</button>
        <button type="button" className={secondary} disabled={removing} onClick={() => onRemove(item.listingId)} aria-label={`Remove ${garment.title} from wishlist`}><Trash2 className="h-3.5 w-3.5" /> Remove</button>
      </div>
      {showAlerts && <AlertSettings item={item} onUpdate={onUpdateAlerts} />}
    </li>
  );
}

/** The on… handlers receive the backend listing. */
export default function WishlistModal({ wishlist, initialTab, onClose, onBuy, onSwap, onOutfit, onNotice }) {
  const [tab, setTab] = useState(initialTab);
  const [highlightedId, setHighlightedId] = useState(null);
  const { phase, items, alerts, unreadCount, storage, error } = wishlist;

  useEffect(() => {
    const closeOnEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  useEffect(() => {
    if (tab === 'saved' && highlightedId) document.getElementById(`m2-saved-${highlightedId}`)?.scrollIntoView({ block: 'center' });
  }, [tab, highlightedId]);

  const markRead = async (ids) => {
    const failure = await wishlist.markRead(ids);
    if (failure) onNotice({ tone: 'error', text: failure });
  };
  const openAlert = (alert) => {
    if (!alert.read) markRead([alert.id]);
    setHighlightedId(alert.listingId);
    setTab('saved');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="Wishlist and alerts" data-testid="m2-wishlist-modal">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-[#E9C7B7] bg-[#FFF5EB] shadow-2xl">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9C7B7] px-5 py-3">
          <h2 className="flex items-center gap-2 text-lg font-black text-[#542747]"><Heart className="h-5 w-5 text-[#A94F2C]" /> My wishlist</h2>
          <div className="flex items-center gap-2">
            <button type="button" aria-pressed={tab === 'saved'} className={tab === 'saved' ? primary : secondary} onClick={() => setTab('saved')}>Saved ({items.length})</button>
            <button type="button" aria-pressed={tab === 'alerts'} className={tab === 'alerts' ? primary : secondary} onClick={() => setTab('alerts')}>
              Alerts{unreadCount > 0 ? ` (${unreadCount} new)` : ''}
            </button>
            <button type="button" onClick={onClose} aria-label="Close wishlist" className="rounded-full p-1.5 text-[#542747] hover:bg-[#E9C7B7]/60"><X className="h-5 w-5" /></button>
          </div>
        </header>

        <div className="space-y-3 overflow-y-auto p-4 sm:p-5">
          {phase === 'error' && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
              <span>{items.length ? 'This list may be out of date. ' : 'Your wishlist could not be loaded. '}{error}</span>
              <button type="button" className={secondary} onClick={wishlist.refresh}><RefreshCw className="h-3.5 w-3.5" /> Try again</button>
            </div>
          )}
          {phase === 'loading' && <p className="p-8 text-center text-sm text-[#38302F]/70">Loading your wishlist…</p>}
          {storage && !storage.persistent && (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              Demo storage: your wishlist is kept in the server's memory and is cleared when the server restarts.
            </p>
          )}

          {tab === 'saved' && phase === 'ready' && items.length === 0 && (
            <p className="rounded-xl border border-dashed border-[#E9C7B7] p-8 text-center text-sm text-[#38302F]/70">
              Nothing saved yet. Press the heart on a garment and we will watch its price and availability for you.
            </p>
          )}
          {tab === 'saved' && (
            <ul className="space-y-3">
              {items.map((item) => (
                <SavedGarment
                  key={item.listingId} item={item} highlighted={item.listingId === highlightedId} removing={wishlist.isPending(item.listingId)}
                  onRemove={wishlist.toggle} onUpdateAlerts={wishlist.updateAlerts} onBuy={onBuy} onSwap={onSwap} onOutfit={onOutfit}
                />
              ))}
            </ul>
          )}

          {tab === 'alerts' && phase === 'ready' && alerts.length === 0 && (
            <p className="rounded-xl border border-dashed border-[#E9C7B7] p-8 text-center text-sm text-[#38302F]/70">
              No alerts yet. You will see price drops and availability changes of your saved garments here.
            </p>
          )}
          {tab === 'alerts' && unreadCount > 0 && (
            <div className="text-right"><button type="button" className={secondary} onClick={() => markRead()}>Mark all as read</button></div>
          )}
          {tab === 'alerts' && (
            <ul className="space-y-2">
              {alerts.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => openAlert(a)} data-testid="m2-alert" className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-colors hover:border-[#A94F2C] ${a.read ? 'border-[#E9C7B7] bg-white/60' : 'border-[#A94F2C] bg-white'}`}>
                    {a.read ? <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#38302F]/40" /> : <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-[#A94F2C]" />}
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-[#542747]">{a.heading}: {a.garmentTitle}</span>
                      <span className="block text-xs text-[#38302F]/80">{a.message}</span>
                      <span className="block text-[10px] text-[#38302F]/60">{new Date(a.createdAt).toLocaleString()}{a.read ? '' : ' · new'}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
