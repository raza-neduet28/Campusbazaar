import { CloudOff, RefreshCw } from 'lucide-react';
import { btnSecondary } from '../lib/styles';

export default function ErrorState({
  title = 'Could not load this right now',
  description = 'Check your internet connection and try again.',
  onRetry,
  retryLabel = 'Try again',
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-rose-100 bg-rose-50/50 px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-rose-500 shadow-sm ring-1 ring-rose-100">
        <CloudOff className="h-6 w-6" strokeWidth={1.9} aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-extrabold tracking-tight text-ink-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-ink-500">{description}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={`${btnSecondary} mt-5`}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
