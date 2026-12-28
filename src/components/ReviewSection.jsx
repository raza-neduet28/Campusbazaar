import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquarePlus, RefreshCw, Send, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  cn,
  formatRelativeTime,
  getErrorMessage,
  getFirstName,
} from '../lib/helpers';
import {
  btnPrimary,
  btnSecondary,
  errorTextClass,
  textareaClass,
} from '../lib/styles';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar';
import { Skeleton } from './Skeletons';
import StarRating from './StarRating';
import VerifiedBadge from './VerifiedBadge';

const REVIEW_SELECT = `
  id,
  rating,
  comment,
  created_at,
  updated_at,
  reviewer_id,
  reviewee_id,
  reviewer:profiles!reviews_reviewer_id_fkey (
    id,
    full_name,
    university,
    is_verified
  )
`;

const STAR_LABELS = ['Terrible', 'Not great', 'Okay', 'Really good', 'Excellent'];

/**
 * Reviews & ratings for a student. Anyone signed in (except the student
 * themselves) can leave one 1–5 star review; posting again updates their
 * existing review. Reviews are tied to the student, not an individual listing.
 */
export default function ReviewSection({ targetUser, onChanged, className }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const targetId = targetUser?.id;
  const firstName = getFirstName(targetUser?.full_name);

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const requestRef = useRef(0);
  const initializedRef = useRef(false);

  const loadReviews = useCallback(async () => {
    if (!targetId) return;
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from('reviews')
      .select(REVIEW_SELECT)
      .eq('reviewee_id', targetId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (requestRef.current !== requestId) return;

    if (fetchError) {
      console.error('Reviews fetch failed:', fetchError);
      setError(getErrorMessage(fetchError, 'Could not load reviews.'));
      setReviews([]);
    } else {
      setReviews(data || []);
    }
    setLoading(false);
  }, [targetId]);

  // Refetch and reset the form whenever we start viewing a different student.
  useEffect(() => {
    initializedRef.current = false;
    setRating(0);
    setHoverRating(0);
    setComment('');
    setDirty(false);
    setFormError('');
    loadReviews();
  }, [targetId, loadReviews]);

  const existingReview = reviews.find((review) => review.reviewer_id === user?.id) || null;
  const canWrite = Boolean(user && targetId && user.id !== targetId);

  // Prefill the form with the student's existing review until they start editing.
  useEffect(() => {
    if (loading || initializedRef.current) return;
    initializedRef.current = true;
    if (canWrite && existingReview && !dirty) {
      setRating(existingReview.rating);
      setComment(existingReview.comment);
    }
  }, [loading, canWrite, existingReview, dirty]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const trimmed = comment.trim();
    if (rating < 1 || rating > 5) {
      setFormError('Choose a star rating from 1 to 5.');
      return;
    }
    if (trimmed.length < 3) {
      setFormError('Write a short review (at least 3 characters).');
      return;
    }
    if (trimmed.length > 500) {
      setFormError('Keep your review under 500 characters.');
      return;
    }

    setSubmitting(true);
    const { error: saveError } = await supabase.from('reviews').upsert(
      {
        reviewer_id: user.id,
        reviewee_id: targetId,
        rating,
        comment: trimmed,
      },
      { onConflict: 'reviewer_id,reviewee_id' },
    );

    if (saveError) {
      console.error('Review save failed:', saveError);
      toast.error('Could not save your review', getErrorMessage(saveError));
      setSubmitting(false);
      return;
    }

    setDirty(false);
    toast.success(
      existingReview ? 'Review updated' : 'Review posted',
      `Thanks for vouching for ${firstName}.`,
    );
    setSubmitting(false);
    await loadReviews();
    onChanged?.();
  };

  const distribution = [5, 4, 3, 2, 1].map((stars) => {
    const count = reviews.filter((review) => review.rating === stars).length;
    return {
      stars,
      count,
      percent: reviews.length ? Math.round((count / reviews.length) * 100) : 0,
    };
  });

  const average = Number(targetUser?.rating_average || 0);
  const totalCount = Number(targetUser?.rating_count ?? reviews.length ?? 0);
  const activeStars = hoverRating || rating;

  return (
    <section
      id="reviews"
      className={cn(
        'overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-card',
        className,
      )}
      aria-labelledby="reviews-heading"
    >
      <div className="border-b border-ink-50 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-600">
              Student reputation
            </p>
            <h2
              id="reviews-heading"
              className="mt-1 text-lg font-extrabold tracking-tight text-ink-900"
            >
              Reviews & ratings
            </h2>
          </div>
          {loading ? (
            <Skeleton className="h-6 w-24 rounded-full" />
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cream-100 px-3 py-1.5 text-xs font-bold text-ink-700">
              <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {totalCount} review{totalCount === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 rounded-2xl bg-cream-100/70 p-4 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-6 sm:p-5">
          <div className="flex items-center gap-4 sm:block sm:min-w-[128px] sm:text-center">
            <p className="text-4xl font-extrabold leading-none tracking-tight text-ink-900">
              {totalCount > 0 ? average.toFixed(1) : '—'}
            </p>
            <div className="sm:mt-2">
              <StarRating value={average} size="md" />
              <p className="mt-1.5 text-[11px] font-semibold text-ink-400">
                {totalCount > 0 ? `${totalCount} rating${totalCount === 1 ? '' : 's'}` : 'No ratings yet'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            {distribution.map(({ stars, count, percent }) => (
              <div key={stars} className="flex items-center gap-2.5">
                <span className="flex w-7 shrink-0 items-center gap-0.5 text-[11px] font-bold text-ink-500">
                  {stars}
                  <Star className="h-2.5 w-2.5 fill-saffron-400 text-saffron-400" aria-hidden="true" />
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-saffron-400 transition-all duration-500"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <span className="w-5 shrink-0 text-right text-[11px] font-semibold tabular-nums text-ink-400">
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {canWrite ? (
        <form onSubmit={handleSubmit} className="border-b border-ink-50 bg-brand-50/35 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold tracking-tight text-ink-900">
                {existingReview ? `Update your review for ${firstName}` : `Review ${firstName}`}
              </h3>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                {existingReview
                  ? 'You have already reviewed this student. Edit your rating or note below.'
                  : 'Met up or had a session? Share a quick, honest note to help other students.'}
              </p>
            </div>
            {existingReview && dirty ? (
              <span className="rounded-full bg-saffron-100 px-2.5 py-1 text-[10px] font-bold text-saffron-800">
                Unsaved changes
              </span>
            ) : null}
          </div>

          <div className="mt-4">
            <div
              role="radiogroup"
              aria-label="Your star rating"
              className="flex items-center gap-1"
              onMouseLeave={() => setHoverRating(0)}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= activeStars;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} star${star === 1 ? '' : 's'} — ${STAR_LABELS[star - 1]}`}
                    onMouseEnter={() => setHoverRating(star)}
                    onFocus={() => setHoverRating(star)}
                    onBlur={() => setHoverRating(0)}
                    onClick={() => {
                      setRating(star);
                      setDirty(true);
                      setFormError('');
                    }}
                    className="rounded-xl p-1.5 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    <Star
                      className={cn(
                        'h-7 w-7 transition-colors',
                        active ? 'fill-saffron-400 text-saffron-400' : 'fill-transparent text-ink-300',
                      )}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
              <span className="ml-2 text-xs font-bold text-ink-500" aria-live="polite">
                {activeStars > 0 ? STAR_LABELS[activeStars - 1] : 'Tap a star to rate'}
              </span>
            </div>
          </div>

          <div className="mt-3">
            <label htmlFor="review-comment" className="sr-only">
              Your review
            </label>
            <textarea
              id="review-comment"
              value={comment}
              onChange={(event) => {
                setComment(event.target.value);
                setDirty(true);
                if (formError) setFormError('');
              }}
              maxLength={500}
              rows={3}
              placeholder={`e.g. Smooth meetup at campus and exactly as described…`}
              className={cn(textareaClass, 'min-h-[96px] bg-white', formError && 'border-rose-300')}
              disabled={submitting}
            />
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <div>
                {formError ? (
                  <p className={cn(errorTextClass, 'mt-0')} role="alert">
                    {formError}
                  </p>
                ) : (
                  <p className="text-[11px] text-ink-400">
                    One review per student — you can update it any time.
                  </p>
                )}
              </div>
              <span className="shrink-0 text-[11px] font-semibold tabular-nums text-ink-400">
                {comment.length}/500
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={submitting || (Boolean(existingReview) && !dirty)}
              className={btnPrimary}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {submitting
                ? 'Saving…'
                : existingReview && dirty
                  ? 'Update review'
                  : existingReview
                    ? 'Review saved'
                    : 'Post review'}
            </button>
            {existingReview && dirty ? (
              <button
                type="button"
                onClick={() => {
                  setRating(existingReview.rating);
                  setComment(existingReview.comment);
                  setDirty(false);
                  setFormError('');
                }}
                disabled={submitting}
                className={btnSecondary}
              >
                Cancel edits
              </button>
            ) : null}
          </div>
          {existingReview && !dirty && !loading ? (
            <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-brand-700">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden="true" />
              Your review is live. Change a star or edit the text to update it.
            </p>
          ) : null}
        </form>
      ) : profile?.id === targetId ? (
        <div className="border-b border-ink-50 bg-cream-100/50 px-5 py-3.5 text-xs leading-5 text-ink-500 sm:px-6">
          This is how other students see your reviews. Reviews can only be written by other
          signed-in students.
        </div>
      ) : null}

      <div className="p-5 sm:p-6">
        {loading ? (
          <div className="space-y-5">
            {[0, 1, 2].map((item) => (
              <div key={item} className="flex gap-3">
                <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </div>
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-rose-50/60 px-4 py-8 text-center">
            <p className="text-sm font-semibold text-ink-700">{error}</p>
            <button type="button" onClick={loadReviews} className={btnSecondary}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : reviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink-200 px-4 py-8 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-saffron-50 text-saffron-700">
              <Star className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-extrabold text-ink-800">No reviews yet</p>
            <p className="mt-1 text-xs leading-5 text-ink-500">
              {canWrite
                ? `Be the first to vouch for ${firstName} after your next meetup or session.`
                : profile?.id === targetId
                  ? 'Reviews from students you help will show up here.'
                  : 'Reviews will appear here once students have worked together.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-ink-50">
            {reviews.map((review) => {
              const reviewer = review.reviewer || {};
              return (
                <li key={review.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                  <Avatar
                    name={reviewer.full_name}
                    seed={reviewer.id || review.reviewer_id}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-extrabold text-ink-900">
                        {reviewer.full_name || 'CampusBazaar student'}
                      </span>
                      <VerifiedBadge
                        verified={reviewer.is_verified}
                        compact
                        className="px-1.5 py-1"
                      />
                      {review.reviewer_id === user?.id ? (
                        <span className="rounded-full bg-ink-100 px-2 py-1 text-[10px] font-bold leading-none text-ink-600">
                          You
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <StarRating value={review.rating} size="sm" />
                      <span className="text-[11px] text-ink-400">
                        {reviewer.university ? `${reviewer.university} · ` : ''}
                        {formatRelativeTime(review.updated_at || review.created_at)}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-ink-600">
                      {review.comment}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
