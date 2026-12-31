import { TOP_CONTRIBUTOR_THRESHOLD } from '../lib/constants';
import { cn, getContributorPoints } from '../lib/helpers';

/**
 * Awarded automatically once a student has shared 3+ free resources
 * (contributor_points >= 30). Shown on profiles, listings, requests and
 * Study Vault resources.
 *
 * Styled as a squared saffron stamp (not a pill).
 */
export default function TopContributorBadge({
  points,
  contributorPoints,
  compact = false,
  className,
}) {
  const total = getContributorPoints(points ?? contributorPoints);
  if (total < TOP_CONTRIBUTOR_THRESHOLD) return null;

  return (
    <span
      title={`Top Contributor — ${total} points from sharing free study resources`}
      className={cn(
        'inline-flex items-center rounded-md bg-gradient-to-b from-saffron-100 to-saffron-200 px-1.5 py-1 text-[9px] font-extrabold uppercase leading-none tracking-[0.08em] text-amber-900 ring-1 ring-inset ring-saffron-400/70',
        compact && 'px-1.5 py-1',
        className,
      )}
    >
      Top Contributor
    </span>
  );
}
