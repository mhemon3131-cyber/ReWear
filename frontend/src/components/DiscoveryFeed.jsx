// Member 2 - Feature 8: Personalized Fashion Discovery Feed (home page section).
import React, { useState } from 'react';
import { RefreshCw, SlidersHorizontal, Sparkles } from 'lucide-react';
import GarmentCard from './GarmentCard';
import { MODE_LABELS, PRICE_MODES, describeBasis, parseAmount } from '../discovery/wishlistModel';

const btn = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const primary = `${btn} bg-[#542747] text-white hover:bg-[#A94F2C]`;
const secondary = `${btn} border border-[#E9C7B7] bg-white text-[#542747] hover:bg-[#FFF5EB]`;
const chip = (active) =>
  `rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
    active ? 'border-[#542747] bg-[#542747] text-white' : 'border-[#E9C7B7] bg-white text-[#542747] hover:bg-[#FFF5EB]'
  }`;

function ChipGroup({ label, options, selected, onToggle, labelOf = (o) => o }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#542747]">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={selected.includes(o)} className={chip(selected.includes(o))} onClick={() => onToggle(o)}>
            {labelOf(o)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function PreferencesForm({ preferences, options, onSave, onClose }) {
  const [draft, setDraft] = useState({ ...preferences, maxPrice: preferences.maxPrice ?? '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const toggle = (field) => (value) =>
    setDraft((d) => ({ ...d, [field]: d[field].includes(value) ? d[field].filter((v) => v !== value) : [...d[field], value] }));

  const submit = async (e) => {
    e.preventDefault();
    let maxPrice = null;
    if (String(draft.maxPrice).trim() !== '') {
      const parsed = parseAmount(draft.maxPrice, 'Budget');
      if (parsed.error) {
        setError(parsed.error);
        return;
      }
      maxPrice = parsed.amount;
    }
    setBusy(true);
    const failure = await onSave({ ...draft, maxPrice });
    setBusy(false);
    if (failure) setError(failure);
    else onClose();
  };

  return (
    <form onSubmit={submit} noValidate className="mb-6 space-y-4 rounded-2xl border border-[#E9C7B7] bg-white p-4" data-testid="m2-preferences">
      <p className="text-xs text-[#38302F]/70">
        Your choices move matching garments to the top. Nothing is left out; use the marketplace filters below for that.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <ChipGroup label="Categories you like" options={options.categories} selected={draft.categories} onToggle={toggle('categories')} />
        <ChipGroup label="Your sizes" options={options.sizes} selected={draft.sizes} onToggle={toggle('sizes')} />
        <ChipGroup label="How you like to shop" options={PRICE_MODES} selected={draft.modes} onToggle={toggle('modes')} labelOf={(m) => MODE_LABELS[m]} />
        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#542747]">
          Budget for buying (৳)
          <input
            type="number" min="1" inputMode="numeric" placeholder="No limit" value={draft.maxPrice}
            onChange={({ target }) => setDraft((d) => ({ ...d, maxPrice: target.value }))}
            className="mt-1.5 block w-full max-w-[12rem] rounded-lg border border-[#E9C7B7] bg-white px-2.5 py-1.5 text-xs font-normal text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
          />
        </label>
      </div>
      {error && <p role="alert" className="text-xs font-semibold text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primary} disabled={busy}>{busy ? 'Saving…' : 'Save preferences'}</button>
        <button type="button" className={secondary} onClick={() => setDraft({ categories: [], sizes: [], modes: [], maxPrice: '' })}>Clear all</button>
        <button type="button" className={secondary} onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}

/** The on… handlers receive the backend listing. `shopperName` is null when signed out. */
export default function DiscoveryFeed({ feed, wishlist, shopperName, onToggleSave, onBuy, onSwap, onOutfit, onSignIn }) {
  const [editing, setEditing] = useState(false);
  const { phase, data, error } = feed;
  const signedIn = shopperName !== null;
  const canPersonalize = signedIn && data && !data.notice;

  return (
    <section id="discovery-feed" aria-label="Discovery feed" className="mx-auto w-full max-w-7xl px-4 pt-14 sm:px-6 lg:px-8" data-testid="m2-feed">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#A94F2C]">
            <Sparkles className="h-3.5 w-3.5" /> Discover
          </div>
          <h2 className="mt-1 text-2xl font-black text-[#542747] sm:text-3xl">
            {data?.personalized ? `Picked for you, ${shopperName}` : 'Trending on campus'}
          </h2>
          <p className="mt-1 text-xs text-[#38302F]/70 sm:text-sm">
            {data?.personalized && describeBasis(data.basis)}
            {data && !data.personalized && canPersonalize && 'Save garments you like or set your style preferences, and this feed will adapt to you.'}
            {!signedIn && (
              <>
                <button type="button" onClick={onSignIn} className="font-bold text-[#542747] underline hover:text-[#A94F2C]">Sign in</button> to get picks based on your own style.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canPersonalize && !editing && (
            <button type="button" className={secondary} onClick={() => setEditing(true)}><SlidersHorizontal className="h-3.5 w-3.5" /> Style preferences</button>
          )}
          <button type="button" className={feed.stale ? primary : secondary} onClick={feed.reload}>
            <RefreshCw className="h-3.5 w-3.5" /> {feed.stale ? 'Update feed' : 'Refresh'}
          </button>
        </div>
      </div>

      {phase === 'error' && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
          The feed could not be loaded. {error}
        </p>
      )}
      {signedIn && data?.notice && (
        <p role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
          Your personal feed is unavailable, so this is the general one. {data.notice}
        </p>
      )}
      {canPersonalize && editing && (
        <PreferencesForm preferences={data.preferences} options={data.options} onSave={feed.savePreferences} onClose={() => setEditing(false)} />
      )}

      {phase === 'loading' && !data && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label="Loading feed">
          {[0, 1, 2, 3].map((i) => <div key={i} className="aspect-4/5 animate-pulse rounded-2xl bg-[#E9C7B7]/40" />)}
        </div>
      )}
      {data && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {data.items.map((entry) => (
            <GarmentCard
              key={entry.listing.id} listing={entry.listing} testId="m2-feed-card"
              badge={entry.match !== null ? `${entry.match}% match` : null} reasons={entry.reasons} reasonsLabel="Why this is in your feed"
              saved={wishlist.isSaved(entry.listing.id)} savePending={wishlist.isPending(entry.listing.id)}
              onToggleSave={onToggleSave} onHide={canPersonalize ? feed.hide : undefined} onBuy={onBuy} onSwap={onSwap} onOutfit={onOutfit}
            />
          ))}
        </div>
      )}
      {data && data.items.length === 0 && (
        <p className="rounded-xl border border-dashed border-[#E9C7B7] p-8 text-center text-sm text-[#38302F]/70">There are no garments to recommend right now.</p>
      )}

      {data && (data.items.length < data.total || data.hiddenCount > 0) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
          {data.items.length < data.total && <button type="button" className={secondary} onClick={feed.showMore}>Show more</button>}
          {data.hiddenCount > 0 && (
            <button type="button" className="text-xs font-bold text-[#542747] underline hover:text-[#A94F2C]" onClick={feed.unhideAll}>
              Show {data.hiddenCount} hidden garment{data.hiddenCount === 1 ? '' : 's'} again
            </button>
          )}
        </div>
      )}
    </section>
  );
}
