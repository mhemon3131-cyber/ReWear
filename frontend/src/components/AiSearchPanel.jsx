// Member 2 - Feature 7: AI Visual & Natural-Language Search (home page section).
// Shows the search box and photo button, what the search understood, and the ranked garments.
import React, { useRef } from 'react';
import { AlertTriangle, Camera, Info, Loader2, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import GarmentCard from './GarmentCard';
import { MAX_QUERY_LENGTH, describeSource, hasPanelFilters } from '../discovery/aiSearchModel';
import { IMAGE_TYPES } from '../discovery/imageQuery';

const btn = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const primary = `${btn} bg-[#542747] text-white hover:bg-[#A94F2C]`;
const secondary = `${btn} border border-[#E9C7B7] bg-white text-[#542747] hover:bg-[#FFF5EB]`;

const EXAMPLE_SEARCHES = [
  'black oversized jacket under ৳2000',
  'sweater to rent under 200 per day',
  'jamdani vest for women',
  'warm winter knit',
];

// Colour dots for the broad colour names (the ones a photo is reduced to, plus common words).
const SWATCH = {
  black: '#111111', white: '#F7F7F7', grey: '#8A8A8A', red: '#C0392B', maroon: '#7B1E1E', pink: '#E89AB0', peach: '#F3B49F',
  orange: '#E67E22', mustard: '#D4A017', beige: '#D8C3A5', cream: '#F5EBDC', brown: '#6F4E37', olive: '#708238', green: '#2E8B57',
  teal: '#008080', blue: '#2E64BF', navy: '#1F2A44', purple: '#7D3C98', plum: '#542747',
};

function StatusBadge({ aiStatus }) {
  if (!aiStatus) return null;
  return aiStatus.enabled ? (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
      <Sparkles className="h-3.5 w-3.5" /> Google Gemini on
    </span>
  ) : (
    <span title={aiStatus.reason || ''} className="inline-flex items-center gap-1 rounded-full border border-[#E9C7B7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#542747]">
      <Info className="h-3.5 w-3.5" /> Built-in search (AI off)
    </span>
  );
}

/** The on… handlers receive the backend listing; `onRefine` receives the answer's filters. */
export default function AiSearchPanel({ search, wishlist, onToggleSave, onBuy, onSwap, onOutfit, onRefine }) {
  const fileInput = useRef(null);
  const { draft, setDraft, photo, photoBusy, aiStatus, sendPhoto, phase, data, error } = search;
  const busy = phase === 'loading' || photoBusy;
  const active = phase !== 'idle' || photo || draft;

  const pickPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same photo can be picked again
    if (file) search.addPhoto(file);
  };

  return (
    <section id="ai-search" aria-label="AI style search" className="mx-auto w-full max-w-7xl scroll-mt-28 px-4 pt-14 sm:px-6 lg:px-8" data-testid="m2-ai-search">
      <div className="rounded-3xl border border-[#E9C7B7] bg-white/80 p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#A94F2C]">
              <Sparkles className="h-3.5 w-3.5" /> AI style search
            </div>
            <h2 className="mt-1 text-2xl font-black text-[#542747] sm:text-3xl">Describe it, or show a photo</h2>
          </div>
          <StatusBadge aiStatus={aiStatus} />
        </div>

        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            search.submit();
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A94F2C]" />
            <input
              type="search" value={draft} maxLength={MAX_QUERY_LENGTH} onChange={(e) => setDraft(e.target.value)}
              placeholder="e.g. black oversized jacket under ৳2000" aria-label="Describe what you are looking for"
              className="w-full rounded-full border border-[#E9C7B7] bg-white py-2.5 pl-9 pr-3 text-sm text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
            />
          </div>
          <div className="flex gap-2">
            <input ref={fileInput} type="file" accept={IMAGE_TYPES.join(',')} className="hidden" onChange={pickPhoto} aria-hidden="true" tabIndex={-1} />
            <button type="button" className={secondary} onClick={() => fileInput.current?.click()} disabled={photoBusy}>
              {photoBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />} {photo ? 'Change photo' : 'Search by photo'}
            </button>
            <button type="submit" className={`${primary} min-w-[6rem]`} disabled={busy}>
              {phase === 'loading' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />} Search
            </button>
            {active && (
              <button type="button" className={secondary} onClick={search.clear} aria-label="Clear AI search"><X className="h-3.5 w-3.5" /></button>
            )}
          </div>
        </form>

        {photo && (
          <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#E9C7B7] bg-[#FFF5EB] p-2 pr-3" data-testid="m2-ai-photo">
            <img src={photo.previewUrl} alt="Your search photo" className="h-14 w-14 rounded-xl object-cover" />
            <div className="min-w-0 flex-1 text-xs">
              <div className="truncate font-bold text-[#542747]">{photo.name}</div>
              <div className="text-[#38302F]/70">
                {sendPhoto
                  ? 'A smaller copy is sent to Google Gemini to recognise the garment. ReWear does not store it.'
                  : 'Your photo stays on your device; only its colours are sent to ReWear.'}
              </div>
            </div>
            <button type="button" className="text-xs font-bold text-[#542747] underline hover:text-[#A94F2C]" onClick={search.removePhoto}>Remove</button>
          </div>
        )}

        {phase === 'idle' && !photo && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[#38302F]/60">Try:</span>
            {EXAMPLE_SEARCHES.map((q) => (
              <button key={q} type="button" onClick={() => search.submit(q)} className="rounded-full border border-[#E9C7B7] bg-white px-2.5 py-1 font-semibold text-[#542747] hover:bg-[#FFF5EB]">
                {q}
              </button>
            ))}
          </div>
        )}

        {phase === 'error' && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </p>
        )}

        {data && (
          <div className={`mt-5 space-y-4 ${phase === 'loading' ? 'opacity-60' : ''}`} aria-busy={phase === 'loading'} aria-live="polite">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
              <div className="flex flex-wrap items-center gap-1.5 text-xs" data-testid="m2-ai-understood">
                <span className="font-bold text-[#542747]">Understood:</span>
                {data.understood.length === 0 && <span className="text-[#38302F]/60">nothing yet</span>}
                {data.understood.map((c) => {
                  const swatch = c.kind === 'colour' && SWATCH[c.label.toLowerCase()];
                  return (
                    <span key={`${c.kind}-${c.label}`} className="inline-flex items-center gap-1 rounded-full bg-[#542747] px-2.5 py-1 font-semibold text-white">
                      {swatch && <span className="h-3 w-3 rounded-full border border-white/60" style={{ background: swatch }} aria-hidden="true" />}
                      {c.label}
                    </span>
                  );
                })}
                <span className="text-[#38302F]/60">· {describeSource(data)}</span>
              </div>
              {hasPanelFilters(data.filters) && (
                <button type="button" className={secondary} onClick={() => onRefine(data.filters)}>
                  <SlidersHorizontal className="h-3.5 w-3.5" /> Refine with filters
                </button>
              )}
            </div>

            {data.notices.map((n) => (
              <p key={n} className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">{n}</p>
            ))}

            {data.results.length > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {data.results.map((r) => (
                    <GarmentCard
                      key={r.listing.id} listing={r.listing} testId="m2-ai-result" badge={`${r.match}% match`} reasons={r.reasons} reasonsLabel="Why this matches"
                      saved={wishlist.isSaved(r.listing.id)} savePending={wishlist.isPending(r.listing.id)}
                      onToggleSave={onToggleSave} onBuy={onBuy} onSwap={onSwap} onOutfit={onOutfit}
                    />
                  ))}
                </div>
                <p className="text-xs text-[#38302F]/60">
                  {data.total > data.results.length ? `Showing the best ${data.results.length} of ${data.total} matches.` : `${data.total} match${data.total === 1 ? '' : 'es'}.`}
                </p>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-[#E9C7B7] p-6 text-center text-sm text-[#38302F]/80" data-testid="m2-ai-empty">
                <p className="font-bold text-[#542747]">No garments match this search.</p>
                {data.suggestions.map((s) => <p key={s} className="mt-1 text-xs">{s}</p>)}
              </div>
            )}
          </div>
        )}
        {phase === 'loading' && !data && (
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label="Searching">
            {[0, 1, 2, 3].map((i) => <div key={i} className="aspect-4/5 animate-pulse rounded-2xl bg-[#E9C7B7]/40" />)}
          </div>
        )}
      </div>
    </section>
  );
}
