import { cn } from '../lib/helpers';

export default function EmptyState({
  title,
  description,
  action,
  className,
  tone = 'brand',
}) {
  const toneClass =
    tone === 'saffron'
      ? 'bg-saffron-50 text-saffron-700 ring-saffron-200/70'
      : 'bg-brand-50 text-brand-700 ring-brand-200/70';

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-3xl border border-dashed border-ink-200 bg-white/70 px-6 py-12 text-center sm:py-16',
        className,
      )}
    >
      <div
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-xl text-base font-extrabold tracking-tight ring-1 ring-inset',
          toneClass,
        )}
        aria-hidden="true"
      >
        <span className="flex items-end gap-1">
          <span className="h-2 w-1 rounded-[1px] bg-current opacity-40" />
          <span className="h-4 w-1 rounded-[1px] bg-current opacity-70" />
          <span className="h-3 w-1 rounded-[1px] bg-current" />
        </span>
      </div>
      <h3 className="mt-5 max-w-md text-base font-extrabold tracking-tight text-ink-900 sm:text-lg">
        {title}
      </h3>
      {description ? (
        <p className="mt-2 max-w-md text-sm leading-6 text-ink-500">{description}</p>
      ) : null}
      {action ? <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{action}</div> : null}
    </div>
  );
}
