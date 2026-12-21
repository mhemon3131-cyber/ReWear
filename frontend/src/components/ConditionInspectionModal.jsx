import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Camera,
  Lock,
  CreditCard,
  RefreshCw,
  Calendar,
  ZoomIn,
} from 'lucide-react';

const CONDITION_RUBRIC = {
  'Brand New w/ Tags': 'Unused with original tags or packaging attached; zero signs of wear.',
  'Like New': 'Worn once or twice with no visible stains, holes, fading, or pilling.',
  Good: 'Gently pre-owned with minor honest wear that is fully disclosed below.',
  Fair: 'Noticeable signs of wear or defects disclosed with supporting notes and photos.',
};

const SEVERITY_STYLES = {
  Minor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Noticeable: 'bg-amber-50 text-amber-800 border-amber-300',
  Moderate: 'bg-red-50 text-red-800 border-red-200',
};

export default function ConditionInspectionModal({
  isOpen,
  onClose,
  item,
  onBuy,
  onSwap,
  onRent,
}) {
  const [zoomedPhoto, setZoomedPhoto] = useState(null);

  if (!isOpen || !item) return null;

  const defects = Array.isArray(item.defects) ? item.defects : [];
  const itemStatus = (item.status || 'ACTIVE').toUpperCase();
  const isUnavailable = itemStatus === 'RESERVED' || itemStatus === 'SOLD' || itemStatus === 'RENTED';
  const rubricText =
    CONDITION_RUBRIC[item.condition] || 'Standardized ReWear garment condition grading.';
  const defectPhotoCount = defects.filter((d) => Boolean(d.photoUrl)).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-[#FFF5EB] w-full max-w-2xl max-h-[90vh] rounded-3xl shadow-2xl border-2 border-[#E9C7B7] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#542747] text-white flex items-center justify-between border-b border-[#E9C7B7]/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#A94F2C] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#FFF5EB]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#FFF5EB]">
                Condition & Defect Inspection
              </h2>
              <p className="text-[11px] text-[#E9C7B7]/85">
                Inspect full seller disclosures before buying, swapping, or renting
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setZoomedPhoto(null);
              onClose();
            }}
            className="p-2 rounded-full hover:bg-white/10 text-[#FFF5EB] transition-colors"
            aria-label="Close inspection modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Item overview */}
          <div className="bg-white rounded-2xl p-4 border border-[#E9C7B7] flex flex-col sm:flex-row gap-4">
            <img
              src={item.image || item.images?.[0]}
              alt={item.title}
              className="w-full sm:w-32 h-40 sm:h-36 object-cover rounded-xl border border-[#E9C7B7] shrink-0"
            />
            <div className="flex-1 space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-[#542747] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-md">
                  {item.condition}
                </span>
                <span className="bg-[#E9C7B7]/50 text-[#542747] text-[10px] font-bold px-2 py-0.5 rounded-md">
                  Size {item.size}
                </span>
                {isUnavailable && (
                  <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> {itemStatus}
                  </span>
                )}
              </div>
              <h3 className="text-base font-black text-[#542747] leading-snug">{item.title}</h3>
              <p className="text-xs text-[#38302F]/70">
                {item.brand} • Seller: <span className="font-semibold text-[#542747]">{item.seller}</span>
              </p>
              <div className="bg-[#FFF5EB] rounded-xl p-2.5 border border-[#E9C7B7]/70 text-xs text-[#38302F]/85">
                <span className="font-bold text-[#542747]">Grade Standard: </span>
                {rubricText}
              </div>
            </div>
          </div>

          {/* Seller Disclosure Summary */}
          <div className="bg-white rounded-2xl p-4 border border-[#E9C7B7] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#542747]">
                <AlertTriangle className="w-4 h-4 text-[#A94F2C]" />
                <span>Seller Disclosure Statement</span>
              </div>
              <span className="text-[11px] font-semibold text-[#38302F]/60">
                {defects.length} itemized defect{defects.length !== 1 ? 's' : ''}
                {defectPhotoCount > 0 ? ` • ${defectPhotoCount} photo${defectPhotoCount !== 1 ? 's' : ''}` : ''}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#38302F] leading-relaxed bg-[#FFF5EB] p-3 rounded-xl border border-[#E9C7B7]/60">
              {item.defectNote || item.defectDisclosure || 'No disclosure note provided by seller.'}
            </p>
          </div>

          {/* Itemized Defects & Supporting Photos */}
          <div className="bg-white rounded-2xl p-4 border border-[#E9C7B7] space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#542747]">
              <Camera className="w-4 h-4 text-[#A94F2C]" />
              <span>Itemized Defects & Evidence Photos</span>
            </div>

            {defects.length === 0 ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-2.5 text-xs text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">No Specific Defects Reported</div>
                  <p className="text-[11px] text-emerald-800 mt-0.5">
                    The seller did not report stains, holes, missing buttons, or seam tears. Always verify against the listing summary above before committing.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {defects.map((defect, idx) => (
                  <div
                    key={defect.id || idx}
                    className="bg-[#FFF5EB] rounded-xl p-3.5 border border-[#E9C7B7] flex flex-col sm:flex-row gap-3 justify-between"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black text-[#542747]">{defect.type}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            SEVERITY_STYLES[defect.severity] || SEVERITY_STYLES.Minor
                          }`}
                        >
                          {defect.severity}
                        </span>
                      </div>
                      <p className="text-xs text-[#38302F]/85 leading-relaxed">
                        {defect.description}
                      </p>
                    </div>

                    {defect.photoUrl ? (
                      <button
                        type="button"
                        onClick={() => setZoomedPhoto(defect.photoUrl)}
                        className="relative group w-24 h-20 rounded-lg overflow-hidden border border-[#E9C7B7] shrink-0"
                        title="Click to zoom supporting defect photo"
                      >
                        <img
                          src={defect.photoUrl}
                          alt={`${defect.type} evidence`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 flex items-center justify-center transition-colors">
                          <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100" />
                        </span>
                      </button>
                    ) : (
                      <div className="text-[10px] text-[#38302F]/55 italic self-center shrink-0 px-2">
                        No close-up photo
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pricing snapshot */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-white rounded-xl p-3 border border-[#E9C7B7]">
              <div className="text-[10px] font-bold uppercase text-[#38302F]/60">Buy Price</div>
              <div className="text-sm font-black text-[#542747]">{item.price}</div>
            </div>
            <div className="bg-white rounded-xl p-3 border border-[#E9C7B7]">
              <div className="text-[10px] font-bold uppercase text-[#38302F]/60">Swap Value</div>
              <div className="text-sm font-black text-[#A94F2C]">{item.swapCredits} Credits</div>
            </div>
            <div className="bg-white rounded-xl p-3 border border-[#E9C7B7]">
              <div className="text-[10px] font-bold uppercase text-[#38302F]/60">Rental Rate</div>
              <div className="text-sm font-black text-[#38302F]">{item.rentPrice || 'N/A'}</div>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 bg-white border-t border-[#E9C7B7] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#E9C7B7] text-[#542747] text-xs font-bold hover:bg-[#FFF5EB]"
          >
            Back to Listings
          </button>

          {!isUnavailable ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBuy?.(item);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#542747] hover:bg-[#A94F2C] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <CreditCard className="w-3.5 h-3.5 text-[#E58B51]" />
                Buy
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwap?.(item);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#FFF5EB] hover:bg-[#E9C7B7]/50 text-[#542747] border border-[#E9C7B7] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#A94F2C]" />
                Swap
              </button>
              {(item.rentPrice || item.modes?.includes('rent')) && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRent?.(item);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#38302F] hover:bg-[#542747] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#E58B51]" />
                  Rent
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs font-bold text-amber-800 inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" /> Currently unavailable ({itemStatus})
            </span>
          )}
        </div>
      </div>

      {/* Lightbox for zoomed defect evidence photo */}
      {zoomedPhoto && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setZoomedPhoto(null)}
        >
          <div className="relative max-w-xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomedPhoto(null)}
              className="absolute -top-10 right-0 text-white hover:text-[#E58B51] flex items-center gap-1 text-xs font-bold"
            >
              <X className="w-4 h-4" /> Close preview
            </button>
            <img
              src={zoomedPhoto}
              alt="Zoomed defect photo"
              className="w-full max-h-[75vh] object-contain rounded-2xl border border-white/20 bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
