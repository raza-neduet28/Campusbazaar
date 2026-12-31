import { cn } from '../lib/helpers';

/**
 * The trust mark shown across listing cards, requests, profiles and detail pages.
 * `verified` comes from profiles.is_verified (auto-granted for .edu.pk emails or
 * approved by an admin after Student ID review).
 *
 * Styled as a squared stamp (not a pill) so it reads like an official mark.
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
          'inline-flex items-center rounded-md bg-ink-50 px-1.5 py-1 text-[9px] font-extrabold uppercase leading-none tracking-[0.08em] text-ink-500 ring-1 ring-inset ring-ink-200',
          className,
        )}
      >
        {label || (compact ? 'Unverified' : 'Not verified yet')}
      </span>
    );
  }

  return (
    <span
      title="Verified Student"
      className={cn(
        'inline-flex items-center rounded-md bg-brand-50 px-1.5 py-1 text-[9px] font-extrabold uppercase leading-none tracking-[0.08em] text-brand-800 ring-1 ring-inset ring-brand-300/70',
        className,
      )}
    >
      {label || (compact ? 'Verified' : 'Verified Student')}
    </span>
  );
}
