// Member 2: one garment from the server (feed and AI search results), with its actions.
import React from 'react';
import { CreditCard, EyeOff, Heart, Layers, RefreshCw } from 'lucide-react';
import GarmentThumb from './GarmentThumb';
import { formatPrice, offeredPrices } from '../discovery/wishlistModel';

const btn = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const primary = `${btn} bg-[#542747] text-white hover:bg-[#A94F2C]`;
const secondary = `${btn} border border-[#E9C7B7] bg-white text-[#542747] hover:bg-[#FFF5EB]`;

/**
 * `badge` is shown on the photo (e.g. "92% match"); `reasons` explain why the garment is shown.
 * The "Not interested" button appears only when `onHide` is given.
 */
export default function GarmentCard({ listing, badge, reasons = [], reasonsLabel, saved, savePending, onToggleSave, onBuy, onSwap, onOutfit, onHide, testId }) {
  const can = (mode) => listing.modes.includes(mode);
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#E9C7B7] bg-white shadow-xs transition-shadow hover:shadow-xl" data-testid={testId}>
      <div className="relative">
        <GarmentThumb src={listing.images?.[0]} alt={listing.title} className="aspect-4/5 w-full" />
        {badge && <span className="absolute left-3 top-3 rounded-md bg-[#542747] px-2.5 py-1 text-[11px] font-bold text-white">{badge}</span>}
        <button
          type="button" aria-pressed={saved} disabled={savePending} onClick={() => onToggleSave(listing)}
          aria-label={saved ? `Remove ${listing.title} from wishlist` : `Save ${listing.title} to wishlist`}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#542747] hover:text-[#A94F2C]"
        >
          <Heart className={`h-4 w-4 ${saved ? 'fill-[#A94F2C] text-[#A94F2C]' : ''}`} />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#38302F]/60">
          <span className="truncate">{listing.brand}</span>
          <span className="shrink-0 rounded bg-[#E9C7B7]/40 px-2 py-0.5 font-bold text-[#542747]">Size {listing.size}</span>
        </div>
        <h3 className="line-clamp-2 text-sm font-bold text-[#542747]">{listing.title}</h3>
        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
          {offeredPrices(listing).map(({ mode, amount }, i) => (
            <span key={mode} className={i === 0 ? 'font-black text-[#542747]' : 'text-[#38302F]/70'}>{formatPrice(mode, amount)}</span>
          ))}
        </div>
        {reasons.length > 0 && (
          <ul className="flex flex-wrap gap-1" aria-label={reasonsLabel}>
            {reasons.map((r) => (
              <li key={r} className="rounded-full bg-[#FFF5EB] px-2 py-0.5 text-[10px] font-semibold text-[#A94F2C]">{r}</li>
            ))}
          </ul>
        )}
        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
          {can('buy') && <button type="button" className={`${primary} flex-1`} onClick={() => onBuy(listing)}><CreditCard className="h-3 w-3" /> Buy</button>}
          {can('swap') && <button type="button" className={`${secondary} flex-1`} onClick={() => onSwap(listing)}><RefreshCw className="h-3 w-3" /> Swap</button>}
          <button type="button" className={secondary} onClick={() => onOutfit(listing)} aria-label={`Add ${listing.title} to an outfit`} title="Add to outfit"><Layers className="h-3.5 w-3.5" /></button>
          {onHide && (
            <button type="button" className={secondary} onClick={() => onHide(listing)} aria-label={`Not interested in ${listing.title}`} title="Not interested"><EyeOff className="h-3.5 w-3.5" /></button>
          )}
        </div>
      </div>
    </article>
  );
}
