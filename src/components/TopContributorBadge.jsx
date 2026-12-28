import { Award } from 'lucide-react';
import { TOP_CONTRIBUTOR_THRESHOLD } from '../lib/constants';
import { cn, getContributorPoints } from '../lib/helpers';

/**
 * Awarded automatically once a student has shared 3+ free resources
 * (contributor_points >= 30). Shown on profiles, listings, requests and
 * Study Vault resources.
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
        'inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-saffron-100 to-amber-100 px-2.5 py-1 text-[10px] font-extrabold leading-none text-amber-900 ring-1 ring-inset ring-saffron-300/80',
        compact && 'px-2 py-1',
        className,
      )}
    >
      <Award className="h-3.5 w-3.5 shrink-0 text-saffron-600" strokeWidth={2.4} aria-hidden="true" />
      Top Contributor
    </span>
  );
}
