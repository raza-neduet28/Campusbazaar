import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import {
  cn,
  formatPKR,
  getModeLabel,
  getRateTypeLabel,
  splitSubjects,
} from '../lib/helpers';
import Avatar from './Avatar';
import TopContributorBadge from './TopContributorBadge';
import VerifiedBadge from './VerifiedBadge';

/**
 * Tutor listings never carry a photo. This card replaces the image panel with
 * an identity-first layout: who teaches, what they teach, how much, and where.
 */
export default function TutorCard({ listing, preview = false }) {
  const owner = listing.owner || {};
  const subjects = splitSubjects(listing.subjects_taught).slice(0, 3);
  const extraSubjects = splitSubjects(listing.subjects_taught).length - subjects.length;
  const rating = Number(owner.rating_average || 0);
  const ratingCount = Number(owner.rating_count || 0);
  const rateTypeLabel = getRateTypeLabel(listing.rate_type);
  const rateSuffix =
    listing.rate_type === 'per_hour'
      ? '/ hour'
      : listing.rate_type === 'per_session'
        ? '/ session'
        : listing.rate_type === 'crash_course'
          ? '/ crash course'
          : '';
  const modeLabel = getModeLabel(listing.mode);

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={owner.full_name} seed={owner.id || owner.full_name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-extrabold leading-snug tracking-[-0.01em] text-ink-900 group-hover:text-brand-700">
              {owner.full_name || 'CampusBazaar tutor'}
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-ink-500">
              {listing.university} campus
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <VerifiedBadge verified={owner.is_verified} />
              <TopContributorBadge contributorPoints={owner.contributor_points} compact />
            </div>
          </div>
        </div>

        {ratingCount > 0 ? (
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-saffron-200 bg-saffron-50 px-2 py-1 text-[11px] font-extrabold text-ink-800"
            title={`${rating.toFixed(1)} average from ${ratingCount} review${ratingCount === 1 ? '' : 's'}`}
          >
            <Star className="h-3 w-3 fill-saffron-500 text-saffron-500" aria-hidden="true" />
            {rating.toFixed(1)}
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center rounded-md border border-ink-100 bg-ink-50 px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-ink-500">
            New tutor
          </span>
        )}
      </div>

      <div className="mt-4">
        <h3 className="line-clamp-2 min-h-[2.7rem] text-[15px] font-extrabold leading-snug tracking-[-0.01em] text-ink-900 transition-colors group-hover:text-brand-700">
          {listing.title}
        </h3>
        {ratingCount > 0 ? (
          <p className="mt-1 text-[11px] font-semibold text-ink-400">
            {ratingCount} review{ratingCount === 1 ? '' : 's'}
          </p>
        ) : null}
      </div>

      {subjects.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {subjects.map((subject) => (
            <span
              key={subject}
              className="inline-flex items-center rounded-md border border-brand-100 bg-brand-50/70 px-2 py-1 text-[11px] font-bold text-brand-800"
            >
              {subject}
            </span>
          ))}
          {extraSubjects > 0 ? (
            <span className="inline-flex items-center rounded-md border border-ink-100 bg-white px-2 py-1 text-[11px] font-bold text-ink-500">
              +{extraSubjects} more
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {rateTypeLabel ? (
          <span className="inline-flex items-center rounded-md bg-ink-900 px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white">
            {rateTypeLabel}
          </span>
        ) : null}
        {modeLabel ? (
          <span className="inline-flex items-center rounded-md border border-ink-200 bg-white px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-ink-600">
            {modeLabel.replace(' (Online & On-Campus)', '')}
          </span>
        ) : null}
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-ink-100 pt-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            <p className="text-[1.35rem] font-extrabold leading-none tracking-tight text-ink-900">
              {formatPKR(listing.price)}
            </p>
            {rateSuffix ? (
              <span className="text-[11px] font-semibold text-ink-500">{rateSuffix}</span>
            ) : null}
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-lg bg-gradient-to-b from-brand-600 to-brand-800 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_4px_rgba(9,35,26,0.3)]">
          View tutor
        </span>
      </div>

      {listing.offers_free_demo ? (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-saffron-300/70 bg-gradient-to-r from-saffron-50 to-saffron-100/60 px-2.5 py-2">
          <span className="h-2 w-2 shrink-0 rounded-[2px] bg-saffron-500" aria-hidden="true" />
          <span className="text-[11px] font-extrabold tracking-tight text-saffron-900">
            Free 15-min Demo
          </span>
          <span className="ml-auto text-[10px] font-semibold text-saffron-800/70">
            try before booking
          </span>
        </div>
      ) : null}
    </>
  );

  const baseClass =
    'group flex h-full flex-col rounded-2xl border border-ink-100 bg-white p-5 text-left shadow-card transition duration-300 hover:-translate-y-0.5 hover:border-brand-200/80 hover:shadow-card-hover';

  if (preview) {
    return (
      <article className={cn(baseClass, 'pointer-events-none')} aria-label="Tutor listing preview">
        {content}
      </article>
    );
  }

  return (
    <Link
      to={`/listings/${listing.id}`}
      className={cn(
        baseClass,
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
      )}
    >
      {content}
    </Link>
  );
}
