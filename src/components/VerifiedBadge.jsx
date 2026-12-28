import { BadgeCheck, ShieldQuestion } from 'lucide-react';
import { cn } from '../lib/helpers';

/**
 * The trust mark shown across listing cards, requests, profiles and detail pages.
 * `verified` comes from profiles.is_verified (auto-granted for .edu.pk emails or
 * approved by an admin after Student ID review).
 */
export default function VerifiedBadge({
  verified = false,
  compact = false,
  showUnverified = false,
  className,
  label,
}) {
  if (!verified) {
    if (!showUnverified) return null;
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full bg-ink-50 px-2.5 py-1 text-[10px] font-bold leading-none text-ink-500 ring-1 ring-inset ring-ink-200',
          className,
        )}
      >
        <ShieldQuestion className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden="true" />
        {label || (compact ? 'Unverified' : 'Not verified yet')}
      </span>
    );
  }

  return (
    <span
      title="Verified Student"
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold leading-none text-brand-700 ring-1 ring-inset ring-brand-200/80',
        className,
      )}
    >
      <BadgeCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
      {label || (compact ? 'Verified' : 'Verified Student')}
    </span>
  );
}
