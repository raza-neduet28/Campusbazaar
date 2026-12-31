import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { getCategoryMeta } from '../lib/categoryMeta';
import {
  cn,
  formatPKR,
  getRateTypeLabel,
  isTutoringCategory,
} from '../lib/helpers';
import Avatar from './Avatar';
import { PostImage } from './CategoryArt';
import TopContributorBadge from './TopContributorBadge';
import TutorCard from './TutorCard';
import UniversityBadge from './UniversityBadge';
import VerifiedBadge from './VerifiedBadge';

export default function ListingCard({ listing, preview = false }) {
  const owner = listing.owner || {};
  const meta = getCategoryMeta(listing.category);
  const categoryLabel = listing.category || 'Category';
  const tutoring = isTutoringCategory(listing.category);
  const showDemo = tutoring && listing.offers_free_demo;
  const rateLabel = tutoring ? getRateTypeLabel(listing.rate_type) : '';
  const rating = Number(owner.rating_average || 0);
  const ratingCount = Number(owner.rating_count || 0);

  // Tutor cards have no photo panel at all — identity and subjects lead.
  if (tutoring) {
    return <TutorCard listing={listing} preview={preview} />;
  }

  const content = (
    <>
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-ink-100">
        <PostImage
          src={listing.image_url}
          alt={listing.title}
          category={listing.category}
          className="transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {showDemo ? (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-saffron-400 px-2.5 py-1.5 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] text-ink-950 shadow-[0_6px_16px_-6px_rgba(0,0,0,0.45)]">
            Free 15-min Demo
          </span>
        ) : null}
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-md bg-white/95 px-2.5 py-1.5 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] text-ink-700 shadow-sm backdrop-blur">
          <span className={cn('h-1.5 w-1.5 shrink-0 rounded-[2px]', meta.dot)} />
          {categoryLabel}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-ink-500">
            <span className={cn('h-1.5 w-1.5 shrink-0 rounded-[2px]', meta.dot)} />
            <span className="truncate">{listing.university} campus</span>
          </span>
          <UniversityBadge university={listing.university} />
        </div>

        <h3 className="mt-2 line-clamp-2 min-h-[2.7rem] text-[15px] font-extrabold leading-snug tracking-[-0.01em] text-ink-900 transition-colors group-hover:text-brand-700">
          {listing.title}
        </h3>

        <div className="mb-3 mt-2.5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <p className="text-[1.25rem] font-extrabold leading-none tracking-tight text-ink-900">
                {formatPKR(listing.price)}
              </p>
              {tutoring && rateLabel ? (
                <span className="text-[11px] font-semibold text-ink-500">
                  · {rateLabel.toLowerCase()}
                </span>
              ) : null}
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
          ) : null}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-ink-50 pt-3">
          <Avatar name={owner.full_name} seed={owner.id || owner.full_name} size="xs" className="ring-0 shadow-sm" />
          <span className="min-w-0 flex-1 truncate text-xs font-bold text-ink-700">
            {owner.full_name || 'CampusBazaar student'}
          </span>
          <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
            <TopContributorBadge contributorPoints={owner.contributor_points} compact />
            <VerifiedBadge verified={owner.is_verified} />
          </span>
        </div>
      </div>
    </>
  );

  const baseClass =
    'group flex h-full flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white text-left shadow-card transition duration-300 hover:-translate-y-0.5 hover:border-brand-200/80 hover:shadow-card-hover';

  if (preview) {
    return (
      <article className={cn(baseClass, 'pointer-events-none')} aria-label="Listing preview">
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
