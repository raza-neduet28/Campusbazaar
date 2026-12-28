import { Inbox } from 'lucide-react';
import { cn } from '../lib/helpers';

export default function EmptyState({
  icon: Icon = Inbox,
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
          'relative flex h-16 w-16 items-center justify-center rounded-2xl ring-1 ring-inset',
          toneClass,
        )}
      >
        <span className="absolute -right-1.5 -top-1.5 h-3.5 w-3.5 rounded-full bg-saffron-400 ring-4 ring-white" />
        <Icon className="h-7 w-7" strokeWidth={1.8} aria-hidden="true" />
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
