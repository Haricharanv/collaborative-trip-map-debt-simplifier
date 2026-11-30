import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';

/**
 * Stackable live activity toast region using popover="manual" (when natively supported),
 * auto-suppressing whenever any native <dialog open> is open, pausing timers on hover/focus,
 * and announcing updates via an aria-live polite region.
 */
export function LiveToastStack({ toasts, onDismiss, modalOpen }) {
  const stackRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const [domDialogOpen, setDomDialogOpen] = useState(false);
  const timerMapRef = useRef(new Map());
  const supportsPopover =
    typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

  useEffect(() => {
    const syncDialogState = () => {
      setDomDialogOpen(Boolean(document.querySelector('dialog[open]')));
    };
    syncDialogState();
    const observer = new MutationObserver(syncDialogState);
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
      childList: true,
    });
    return () => observer.disconnect();
  }, []);

  const suppressed = modalOpen || domDialogOpen;
  const visibleToasts = suppressed ? [] : toasts;
  const latestText = visibleToasts[0]
    ? `${visibleToasts[0].actorName} ${visibleToasts[0].message}`
    : '';

  useEffect(() => {
    const el = stackRef.current;
    if (!el || !supportsPopover) return;

    try {
      if (visibleToasts.length > 0 && !el.matches(':popover-open')) {
        el.showPopover();
      } else if (visibleToasts.length === 0 && el.matches(':popover-open')) {
        el.hidePopover();
      }
    } catch {
      // Safe no-op if browser blocks popover toggle mid-transition
    }
  }, [visibleToasts.length, supportsPopover]);

  useEffect(() => {
    const timers = timerMapRef.current;
    if (paused || suppressed) {
      for (const id of timers.values()) clearTimeout(id);
      timers.clear();
      return undefined;
    }

    for (const toast of visibleToasts) {
      if (!timers.has(toast.id)) {
        const timeoutId = setTimeout(() => {
          timers.delete(toast.id);
          onDismiss(toast.id);
        }, 4200);
        timers.set(toast.id, timeoutId);
      }
    }

    for (const [id, timeoutId] of timers.entries()) {
      if (!visibleToasts.some((t) => t.id === id)) {
        clearTimeout(timeoutId);
        timers.delete(id);
      }
    }

    return undefined;
  }, [visibleToasts, paused, suppressed, onDismiss]);

  useEffect(() => {
    const timers = timerMapRef.current;
    return () => {
      for (const id of timers.values()) clearTimeout(id);
      timers.clear();
    };
  }, []);

  return (
    <div role="region" aria-label="Live trip notifications">
      <div className="sr-only" aria-live="polite">
        {latestText}
      </div>

      <div
        ref={stackRef}
        {...(supportsPopover ? { popover: 'manual' } : {})}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setPaused(false);
          }
        }}
        className="toast-stack-popover fixed bottom-4 right-4 z-[600] flex w-80 max-w-[92vw] flex-col gap-2"
      >
        {visibleToasts.map((toast) => (
          <div
            key={toast.id}
            className="flex items-start gap-2.5 rounded-xl border border-slate-700/90 bg-slate-900/95 p-3 shadow-2xl backdrop-blur"
          >
            <span
              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-slate-950"
              style={{ backgroundColor: toast.actorColor || '#38BDF8' }}
            >
              {toast.actorName?.charAt(0)?.toUpperCase() || (
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </span>
            <p className="flex-1 text-xs leading-relaxed text-slate-200">
              <strong className="text-white">{toast.actorName}</strong> {toast.message}
            </p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
