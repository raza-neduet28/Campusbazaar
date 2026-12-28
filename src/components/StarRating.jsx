import { Star } from 'lucide-react';
import { cn } from '../lib/helpers';

const STAR_SIZES = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
  xl: 'h-6 w-6',
};

/**
 * Read-only star rating with fractional fill support (e.g. 4.5 shows a half star).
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
  const percent = (numeric / 5) * 100;
  const starClass = STAR_SIZES[size] || STAR_SIZES.sm;

  return (
    <span
      className={cn('inline-flex items-center gap-1.5 align-middle', className)}
      role="img"
      aria-label={`${numeric.toFixed(1)} out of 5 stars`}
    >
      <span className="relative inline-flex" aria-hidden="true">
        <span className="flex gap-0.5 text-ink-200">
          {[0, 1, 2, 3, 4].map((star) => (
            <Star key={star} className={cn(starClass, 'fill-current')} strokeWidth={1.5} />
          ))}
        </span>
        <span
          className="absolute inset-y-0 left-0 overflow-hidden"
          style={{ width: `${percent}%` }}
        >
          <span className="flex gap-0.5 text-saffron-400">
            {[0, 1, 2, 3, 4].map((star) => (
              <Star
                key={star}
                className={cn(starClass, 'shrink-0 fill-current')}
                strokeWidth={1.5}
              />
            ))}
          </span>
        </span>
      </span>
      {showValue ? (
        <span className={cn('text-xs font-bold text-ink-800', valueClassName)}>
          {numeric > 0 ? numeric.toFixed(1) : 'New'}
        </span>
      ) : null}
      {typeof count === 'number' ? (
        <span className={cn('text-[11px] font-medium text-ink-400', valueClassName)}>
          ({count})
        </span>
      ) : null}
    </span>
  );
}
