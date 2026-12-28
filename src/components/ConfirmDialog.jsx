import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { cn } from '../lib/helpers';
import { btnDanger, btnPrimary, btnSecondary } from '../lib/styles';
import { Spinner } from './Loader';

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => confirmRef.current?.focus(), 40);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) onCancel?.();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, loading, onCancel]);

  if (!open) return null;

  const danger = tone === 'danger';

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-ink-950/45 p-4 backdrop-blur-sm sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onCancel?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={description ? 'confirm-dialog-description' : undefined}
        className="relative w-full max-w-md animate-scale-in rounded-3xl border border-white/60 bg-white p-6 shadow-[0_30px_80px_-20px_rgba(9,35,26,0.5)]"
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-400 transition hover:bg-ink-50 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50"
          aria-label="Close dialog"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>

        <div
          className={cn(
            'flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ring-inset',
            danger
              ? 'bg-rose-50 text-rose-600 ring-rose-100'
              : 'bg-brand-50 text-brand-700 ring-brand-100',
          )}
        >
          <AlertTriangle className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
        </div>

        <h2
          id="confirm-dialog-title"
          className="mt-4 pr-8 text-lg font-extrabold tracking-tight text-ink-900"
        >
          {title}
        </h2>
        {description ? (
          <p id="confirm-dialog-description" className="mt-2 text-sm leading-6 text-ink-500">
            {description}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className={cn(btnSecondary, 'w-full sm:w-auto')}
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn(danger ? btnDanger : btnPrimary, 'w-full sm:w-auto')}
          >
            {loading ? <Spinner /> : null}
            {loading ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
