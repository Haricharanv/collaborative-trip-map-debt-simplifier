import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

function fallbackCopy(text) {
  const prevFocus = document.activeElement;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    prevFocus?.focus?.({ preventScroll: true });
  }
}

/**
 * Accessible copy button with Async Clipboard API + fallback and external status live region.
 */
export function CopyButton({ text, label = 'Copy', ariaLabel = 'Copy invite code' }) {
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);
  const lastMsgRef = useRef('');

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleCopy = async () => {
    clearTimeout(timerRef.current);
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ok = fallbackCopy(text);
    }

    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastMsgRef.current) {
      message += '\u00A0';
    }
    lastMsgRef.current = message;
    setCopied(ok);
    setStatus(message);

    timerRef.current = setTimeout(() => {
      setCopied(false);
      setStatus('');
    }, 1800);
  };

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={ariaLabel}
        className="inline-flex min-h-7 min-w-7 items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-sky-300 transition hover:bg-sky-500/25"
      >
        <span>{label}</span>
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
      <span
        role="status"
        data-visible={Boolean(status)}
        className="copy-status-pill text-xs font-medium text-emerald-300"
      >
        {status}
      </span>
    </span>
  );
}
