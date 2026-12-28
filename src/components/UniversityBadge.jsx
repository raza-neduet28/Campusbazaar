import { cn } from '../lib/helpers';

export default function UniversityBadge({ university, className, tone = 'dark' }) {
  if (!university) return null;
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em]',
        tone === 'dark'
          ? 'bg-ink-900 text-white'
          : 'bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200/70',
        className,
      )}
    >
      {university}
    </span>
  );
}
