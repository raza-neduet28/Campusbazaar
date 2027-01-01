import { cn } from '../lib/helpers';

/**
 * Compact numeric rating. Renders the score as text instead of decorative
 * star icons.
 */
export default function StarRating({
  value = 0,
  size = 'sm',
  showValue = false,
  count,
  className,
  valueClassName,
}) {
  const numeric = Math.min(5, Math.max(0, Number(value) || 0));
  const textSize =
    size === 'lg' || size === 'xl' ? 'text-base' : size === 'md' ? 'text-sm' : 'text-xs';

  return (
    <span
      className={cn('inline-flex items-center gap-1.5 align-middle', className)}
      aria-label={`${numeric.toFixed(1)} out of 5`}
    >
      {showValue ? (
        <span className={cn('font-bold text-ink-800', textSize, valueClassName)}>
          {numeric > 0 ? `${numeric.toFixed(1)} / 5` : 'New'}
        </span>
      ) : null}
      {typeof count === 'number' ? (
        <span className={cn('text-[11px] font-medium text-ink-400', valueClassName)}>
          ({count} review{count === 1 ? '' : 's'})
        </span>
      ) : null}
    </span>
  );
}
