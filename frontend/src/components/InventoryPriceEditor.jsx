// Seller inventory: change the price of a listing. Added with Member 2's Feature 9, because
// price alerts need a way for sellers to change a price.
import React, { useState } from 'react';
import { Tag } from 'lucide-react';
import { MODE_LABELS, formatPrice, offeredPrices, parseAmount } from '../discovery/wishlistModel';

const PRICE_FIELDS = { buy: 'salePrice', rent: 'rentalPricePerDay', swap: 'swapCredits' };
const button = 'px-2.5 py-1.5 border border-[#E9C7B7] text-xs font-bold rounded-lg transition-colors disabled:opacity-50';

/** @param onSave async (prices) => void; must throw an Error with a readable message on failure */
export default function InventoryPriceEditor({ item, onSave }) {
  const [draft, setDraft] = useState(null); // { [mode]: text } while editing
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const offered = offeredPrices(item);
  if (!offered.length) return null;

  if (!draft) {
    return (
      <button
        type="button" title="Change price" className={`${button} flex items-center gap-1 bg-[#FFF5EB] text-[#542747] hover:bg-[#E9C7B7]/40`}
        onClick={() => { setError(''); setDraft(Object.fromEntries(offered.map((o) => [o.mode, String(o.amount)]))); }}
      >
        <Tag className="h-3.5 w-3.5 text-[#A94F2C]" /> <span>Edit price</span>
      </button>
    );
  }

  const save = async (e) => {
    e.preventDefault();
    const prices = {};
    for (const { mode } of offered) {
      const parsed = parseAmount(draft[mode], `${MODE_LABELS[mode]} price`);
      if (parsed.error) {
        setError(parsed.error);
        return;
      }
      prices[PRICE_FIELDS[mode]] = parsed.amount;
    }
    setBusy(true);
    try {
      await onSave(prices);
      setDraft(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="flex flex-wrap items-end justify-end gap-2" data-testid="m2-price-editor">
      {offered.map(({ mode, amount }) => (
        <label key={mode} className="text-[10px] font-bold text-[#542747]" title={`Now ${formatPrice(mode, amount)}`}>
          {MODE_LABELS[mode]} ({mode === 'swap' ? 'credits' : mode === 'rent' ? '৳/day' : '৳'})
          <input
            type="number" min="1" value={draft[mode]} onChange={({ target }) => setDraft((d) => ({ ...d, [mode]: target.value }))}
            className="block w-20 rounded-lg border border-[#E9C7B7] bg-white px-2 py-1 text-xs font-normal text-[#38302F]"
          />
        </label>
      ))}
      <button type="submit" disabled={busy} className={`${button} bg-[#542747] text-white hover:bg-[#A94F2C]`}>Save</button>
      <button type="button" className={`${button} bg-white text-[#542747]`} onClick={() => setDraft(null)}>Cancel</button>
      {error && <p role="alert" className="w-full text-right text-[11px] font-semibold text-red-700">{error}</p>}
    </form>
  );
}
