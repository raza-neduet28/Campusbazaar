import { btnSecondary } from '../lib/styles';

export default function ErrorState({
  title = 'Could not load this right now',
  description = 'Check your internet connection and try again.',
  onRetry,
  retryLabel = 'Try again',
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-rose-100 bg-rose-50/50 px-6 py-12 text-center">
      <h3 className="text-base font-bold tracking-tight text-ink-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-ink-500">{description}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={`${btnSecondary} mt-5`}>
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
