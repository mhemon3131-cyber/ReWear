// Member 2: short message at the bottom of the page (new alerts, failures, undo).
import React, { useEffect } from 'react';
import { AlertTriangle, Bell, CheckCircle2, X } from 'lucide-react';

const TONES = {
  alert: { icon: Bell, cls: 'bg-[#542747] text-white' },
  error: { icon: AlertTriangle, cls: 'bg-red-800 text-white' },
  info: { icon: CheckCircle2, cls: 'bg-[#38302F] text-white' },
};

/** @param notice { tone, text, action?: { label, run } } or null */
export default function NoticeToast({ notice, onClose }) {
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(onClose, 7000);
    return () => clearTimeout(timer);
  }, [notice, onClose]);

  const { icon: Icon, cls } = TONES[notice?.tone] || TONES.info;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[95] flex justify-center px-4" role="status" aria-live="polite">
      {notice && (
        <div className={`pointer-events-auto flex max-w-lg items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-2xl ${cls}`} data-testid="m2-toast">
          <Icon className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
          {notice.action && (
            <button type="button" className="shrink-0 underline" onClick={() => { onClose(); notice.action.run(); }}>
              {notice.action.label}
            </button>
          )}
          <button type="button" aria-label="Dismiss message" className="shrink-0 rounded-full p-1 hover:bg-white/20" onClick={onClose}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
