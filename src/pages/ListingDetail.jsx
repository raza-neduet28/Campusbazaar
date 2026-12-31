import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  FileQuestion,
  RotateCcw,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import { PostImage } from '../components/CategoryArt';
import ReviewSection from '../components/ReviewSection';
import { DetailSkeleton } from '../components/Skeletons';
import { Spinner } from '../components/Loader';
import StarRating from '../components/StarRating';
import TopContributorBadge from '../components/TopContributorBadge';
import UniversityBadge from '../components/UniversityBadge';
import VerifiedBadge from '../components/VerifiedBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getCategoryMeta } from '../lib/categoryMeta';
import {
  LISTING_IMAGE_BUCKET,
  MODES,
  TUTORING_CATEGORY,
} from '../lib/constants';
import {
  buildListingInquiryMessage,
  buildRequestHelpMessage,
  buildWhatsAppUrl,
  cn,
  formatFullDate,
  formatPKR,
  formatRelativeTime,
  getErrorMessage,
  getModerationMeta,
  getModerationStatus,
  getRateTypeLabel,
  isFreeNoteRequest,
  isPhysicalCategory,
  splitSubjects,
  storagePathFromPublicUrl,
} from '../lib/helpers';
import {
  btnDangerSoft,
  btnPrimary,
  btnSecondary,
  btnWhatsApp,
  cardClass,
  chipClass,
} from '../lib/styles';
import { supabase } from '../lib/supabase';

const OWNER_FIELDS = `
  id,
  full_name,
  university,
  department,
  semester,
  is_verified,
  verification_status,
  whatsapp,
  rating_average,
  rating_count,
  contributor_points,
  created_at
`;

const DETAIL_CONFIG = {
  listing: {
    table: 'listings',
    select: `
      id, user_id, title, description, category, university, price, image_url,
      subjects_taught, rate_type, mode, offers_free_demo, status,
      moderation_status, moderation_note, moderated_at, created_at, updated_at,
      owner:profiles!listings_user_id_fkey (${OWNER_FIELDS})
    `,
    amountField: 'price',
    activeStatus: 'active',
    closedStatus: 'sold',
    closedLabel: 'Sold',
    openLabel: 'Active listing',
    backTo: '/',
    backLabel: 'Back to Marketplace',
    reviewEntity: 'listing',
  },
  request: {
    table: 'requests',
    select: `
      id, user_id, title, description, category, university, budget, image_url,
      subjects_taught, rate_type, mode, request_kind, status,
      moderation_status, moderation_note, moderated_at, created_at, updated_at,
      owner:profiles!requests_user_id_fkey (${OWNER_FIELDS})
    `,
    amountField: 'budget',
    activeStatus: 'open',
    closedStatus: 'fulfilled',
    closedLabel: 'Fulfilled',
    openLabel: 'Open request',
    backTo: '/requests',
    backLabel: 'Back to Wanted Board',
    reviewEntity: 'request',
  },
};

export default function ListingDetail({ kind = 'listing' }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const toast = useToast();
  const config = DETAIL_CONFIG[kind] || DETAIL_CONFIG.listing;
  const isRequest = kind === 'request';

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const requestRef = useRef(0);

  const loadPost = useCallback(
    async (silent = false) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;

      if (!silent) {
        setLoading(true);
        setError(null);
        setNotFound(false);
      }

      const { data, error: fetchError } = await supabase
        .from(config.table)
        .select(config.select)
        .eq('id', id)
        .maybeSingle();

      if (requestRef.current !== requestId) return;

      if (fetchError) {
        console.error('Post fetch failed:', fetchError);
        if (!silent) {
          setError(getErrorMessage(fetchError, 'Could not load this post right now.'));
          setPost(null);
          setLoading(false);
        }
        return;
      }

      if (!data) {
        if (!silent) {
          setNotFound(true);
          setPost(null);
        }
        setLoading(false);
        return;
      }

      setPost(data);
      setError(null);
      setNotFound(false);
      setLoading(false);
    },
    [config.table, config.select, id],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    loadPost(false);
  }, [loadPost]);

  const isOwner = Boolean(post && user && post.user_id === user.id);
  const isClosed = Boolean(post && post.status !== config.activeStatus);
  const moderationStatus = getModerationStatus(post);
  const moderationMeta = getModerationMeta(post);
  const isApproved = moderationStatus === 'approved';
  const isRejected = moderationStatus === 'rejected';
  const postNoun = isRequest ? 'request' : 'listing';
  const category = post?.category || '';
  const meta = getCategoryMeta(category);
  const isTutoring = category === TUTORING_CATEGORY;
  // Tutor listings never show an image panel; requests only if an old photo exists.
  const showMedia = Boolean(post) && !isTutoring && (isRequest ? Boolean(post.image_url) : true);
  const isPhysical = isPhysicalCategory(category);
  const freeNote = isRequest && isFreeNoteRequest(post);
  const subjects = isTutoring ? splitSubjects(post?.subjects_taught) : [];
  const amount = post ? Number(post[config.amountField]) : 0;
  const rateLabel = isTutoring && !isRequest ? getRateTypeLabel(post?.rate_type) : '';
  const modeLabel = MODES.find((option) => option.value === post?.mode)?.label || '';

  const whatsappUrl = post?.owner?.whatsapp
    ? buildWhatsAppUrl(
        post.owner.whatsapp,
        isRequest
          ? buildRequestHelpMessage(post)
          : buildListingInquiryMessage(post, post.owner.full_name),
      )
    : null;

  const canContact = Boolean(!isOwner && !isClosed && isApproved);
  const canHelp = Boolean(canContact && isRequest && profile?.is_verified && whatsappUrl);
  const needsVerification = Boolean(canContact && isRequest && !profile?.is_verified);

  const handleStatusToggle = async () => {
    if (!post || actionLoading) return;
    const nextStatus = isClosed ? config.activeStatus : config.closedStatus;
    setActionLoading('status');

    const { data, error: updateError } = await supabase
      .from(config.table)
      .update({ status: nextStatus })
      .eq('id', post.id)
      .eq('user_id', user.id)
      .select('id, status')
      .single();

    if (updateError) {
      console.error('Status update failed:', updateError);
      toast.error('Could not update the status', getErrorMessage(updateError));
      setActionLoading(null);
      return;
    }

    setPost((current) => ({ ...current, status: data.status }));
    setActionLoading(null);
    if (nextStatus === config.closedStatus) {
      toast.success(
        isRequest ? 'Request marked as fulfilled' : 'Listing marked as sold',
        isRequest
          ? 'It has moved off the public Wanted Board. You can reopen it any time.'
          : 'It has moved off the public Marketplace. You can reopen it any time.',
      );
    } else {
      toast.success(isRequest ? 'Request reopened' : 'Listing reopened', 'It is live on CampusBazaar again.');
    }
  };

  const handleDelete = async () => {
    if (!post || actionLoading) return;
    setActionLoading('delete');

    const { error: deleteError } = await supabase
      .from(config.table)
      .delete()
      .eq('id', post.id)
      .eq('user_id', user.id);

    if (deleteError) {
      console.error('Delete failed:', deleteError);
      toast.error('Could not delete this post', getErrorMessage(deleteError));
      setActionLoading(null);
      setConfirmOpen(false);
      return;
    }

    const imagePath = storagePathFromPublicUrl(post.image_url, LISTING_IMAGE_BUCKET);
    if (imagePath) {
      supabase
        .storage
        .from(LISTING_IMAGE_BUCKET)
        .remove([imagePath])
        .catch(() => {});
    }

    toast.success(isRequest ? 'Request deleted' : 'Listing deleted', 'It has been removed from CampusBazaar.');
    navigate(config.backTo, { replace: true });
  };

  if (loading) {
    return <DetailSkeleton />;
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <ErrorState
          title="We could not open this post"
          description={error}
          onRetry={() => loadPost(false)}
        />
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
        <EmptyState
          icon={FileQuestion}
          title="This post is no longer available"
          description="It may have been sold, fulfilled or removed by its owner. There are plenty of other students on campus — take a look at what’s live."
          action={
            <>
              <Link to={config.backTo} className={btnPrimary}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {config.backLabel}
              </Link>
              <Link to="/create" className={btnSecondary}>
                Post something instead
              </Link>
            </>
          }
        />
      </div>
    );
  }

  const owner = post.owner || {};
  const ratingCount = Number(owner.rating_count || 0);
  const ratingAverage = Number(owner.rating_average || 0);
  const ownerMeta = [owner.department, owner.semester].filter(Boolean).join(' · ');

  const contactLabel = freeNote
    ? 'I Have Notes (WhatsApp)'
    : isRequest
      ? 'I Can Help (WhatsApp)'
      : 'Chat on WhatsApp';

  const primaryCta = (() => {
    if (isOwner) return null;

    if (!isApproved) {
      return (
        <button type="button" disabled className={cn(btnSecondary, 'w-full')}>
          {isRejected ? 'Not approved by admin' : 'Awaiting admin approval'}
        </button>
      );
    }

    if (isClosed) {
      return (
        <button type="button" disabled className={cn(btnSecondary, 'w-full')}>
          {isRequest ? 'This request is fulfilled' : 'This item is sold'}
        </button>
      );
    }

    if (isRequest && needsVerification) {
      return (
        <Link to="/profile#verification" className={cn(btnSecondary, 'w-full')}>
          Verify to Help
        </Link>
      );
    }

    if ((isRequest && canHelp) || (!isRequest && canContact && whatsappUrl)) {
      return (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(btnWhatsApp, 'w-full')}
        >
          {contactLabel}
        </a>
      );
    }

    return (
      <button type="button" disabled className={cn(btnWhatsApp, 'w-full')}>
        WhatsApp unavailable
      </button>
    );
  })();

  const stickyCta = (() => {
    if (isOwner || isClosed || !isApproved) return null;

    if (isRequest && needsVerification) {
      return (
        <Link to="/profile#verification" className={cn(btnSecondary, 'min-h-[44px] px-3.5 py-2 text-xs')}>
          Verify to Help
        </Link>
      );
    }

    if ((isRequest && canHelp) || (!isRequest && whatsappUrl)) {
      return (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(btnWhatsApp, 'min-h-[44px] px-3.5 py-2 text-xs')}
        >
          {contactLabel}
        </a>
      );
    }

    return (
      <button
        type="button"
        disabled
        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-ink-100 px-3.5 text-xs font-extrabold text-ink-500"
      >
        WhatsApp unavailable
      </button>
    );
  })();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-40 pt-4 sm:px-6 sm:pt-5 md:pb-12 lg:px-8">
      <Link
        to={config.backTo}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2 py-1.5 -ml-2 text-sm font-bold text-ink-500 transition hover:bg-white hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
        {config.backLabel}
      </Link>

      {!isApproved ? (
        <div
          role="status"
          className={cn(
            'mt-4 flex items-start gap-3 rounded-2xl border p-4 sm:p-5',
            isRejected ? 'border-rose-200 bg-rose-50' : 'border-saffron-200/80 bg-saffron-50',
          )}
        >
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
              isRejected ? 'bg-rose-100 text-rose-700' : 'bg-saffron-100 text-saffron-800',
            )}
          >
            {isRejected ? (
              <XCircle className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            ) : (
              <Clock3 className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <p
              className={cn(
                'text-[13px] font-extrabold leading-6',
                isRejected ? 'text-rose-900' : 'text-saffron-900',
              )}
            >
              {isRejected ? `This ${postNoun} was not approved` : 'Waiting for admin approval'}
            </p>
            <p
              className={cn(
                'mt-0.5 text-xs leading-5',
                isRejected ? 'text-rose-800/80' : 'text-saffron-800/80',
              )}
            >
              {isRejected
                ? `An admin reviewed this ${postNoun} and chose not to publish it. It is hidden from other students.`
                : `Your ${postNoun} is visible only to you and admins right now. It will appear on ${
                    isRequest ? 'the Wanted Board' : 'the Marketplace'
                  } as soon as an admin approves it.`}
            </p>
            {isRejected && post.moderation_note ? (
              <p className="mt-2 rounded-xl bg-white/80 px-3 py-2 text-xs font-semibold leading-5 text-rose-900 ring-1 ring-inset ring-rose-100">
                Admin note: “{post.moderation_note}”
              </p>
            ) : null}
            {isRejected ? (
              <p className="mt-2 text-[11px] leading-5 text-rose-800/80">
                Delete this {postNoun} and submit a new one with the changes if you’d like to try
                again.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-6 sm:mt-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        {/* Top-left: media + title + price */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {showMedia ? (
            <div
              className={cn(
                'relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-card sm:aspect-[16/10]',
                isClosed && 'ring-4 ring-ink-900/5',
              )}
            >
              <PostImage src={post.image_url} alt={post.title} category={post.category} />

              {isClosed ? (
                <span className="absolute left-3 top-3 inline-flex items-center rounded-md bg-ink-950 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white shadow-sm sm:left-4 sm:top-4">
                  {isRequest ? 'Fulfilled' : 'Sold'}
                </span>
              ) : null}
            </div>
          ) : isTutoring ? (
            <div className="relative overflow-hidden rounded-3xl border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-saffron-50/70 p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar
                  name={owner.full_name}
                  seed={owner.id}
                  size="xl"
                  className="shadow-card ring-4 ring-white"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
                    Peer tutor
                  </p>
                  <p className="mt-1 text-xl font-extrabold tracking-tight text-ink-900">
                    {owner.full_name || 'CampusBazaar tutor'}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-ink-500">
                    {ownerMeta || `${post.university} student`}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <StarRating value={ratingAverage} size="md" showValue={ratingCount > 0} />
                    <span className="text-[11px] font-medium text-ink-400">
                      {ratingCount > 0
                        ? `(${ratingCount} review${ratingCount === 1 ? '' : 's'})`
                        : 'No reviews yet'}
                    </span>
                    {owner.is_verified ? (
                      <span className="inline-flex items-center rounded-md bg-brand-100 px-1.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.08em] text-brand-800">
                        Verified student
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              {post.offers_free_demo ? (
                <div className="mt-4 flex items-center gap-2 rounded-lg border border-saffron-300/70 bg-white/70 px-3 py-2">
                  <span className="h-2 w-2 shrink-0 rounded-[2px] bg-saffron-500" aria-hidden="true" />
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-saffron-900">
                    Free 15-min demo available
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className={cn(showMedia || isTutoring ? 'mt-5' : 'mt-0')}>
            <div className="flex flex-wrap items-center gap-2">
              {!isApproved ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset',
                    moderationMeta.tone,
                  )}
                >
                  <span
                    className={cn('h-1.5 w-1.5 rounded-full', moderationMeta.dot)}
                    aria-hidden="true"
                  />
                  {moderationMeta.label}
                </span>
              ) : null}
              <span className={cn(chipClass, meta.chip, 'px-2.5 py-1.5 text-[10px]')}>
                {category || 'Campus post'}
              </span>
              <UniversityBadge university={post.university} className="px-2.5 py-1.5 text-[10px]" />
              {owner.is_verified ? (
                <VerifiedBadge verified className="px-2.5 py-1.5 text-[10px]" />
              ) : null}
              <TopContributorBadge
                contributorPoints={owner.contributor_points}
                className="px-2.5 py-1.5 text-[10px]"
              />
              {isClosed ? (
                <span className="inline-flex items-center rounded-md bg-ink-900 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] leading-none text-white">
                  {config.closedLabel}
                </span>
              ) : null}
            </div>

            <h1 className="mt-3 text-[1.65rem] font-extrabold leading-[1.14] tracking-[-0.035em] text-ink-900 sm:text-[2rem] lg:text-[2.15rem]">
              {post.title}
            </h1>

            <div className="mt-3.5 flex flex-wrap items-end gap-x-3.5 gap-y-2">
              {freeNote ? (
                <span className="inline-flex items-center gap-2 rounded-lg bg-brand-50 px-3.5 py-2 text-sm font-extrabold text-brand-800 ring-1 ring-inset ring-brand-200/70">
                  100% Free · Free Note Request
                </span>
              ) : (
                <div className="flex flex-wrap items-baseline gap-x-1.5">
                  {isRequest ? (
                    <span className="mr-0.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-400">
                      Budget
                    </span>
                  ) : null}
                  <span className="text-[1.9rem] font-extrabold leading-none tracking-tight text-ink-900 sm:text-[2.1rem]">
                    {formatPKR(amount)}
                  </span>
                  {rateLabel ? (
                    <span className="text-sm font-semibold text-ink-500">· {rateLabel.toLowerCase()}</span>
                  ) : null}
                </div>
              )}
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-400">
                Posted {formatRelativeTime(post.created_at)}
              </span>
            </div>
          </div>
        </div>

        {/* Owner / contact card — top on mobile, sticky on desktop */}
        <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="space-y-4 lg:sticky lg:top-24">
            <div className={cn(cardClass, 'overflow-hidden')}>
              <div className="border-b border-ink-50 bg-gradient-to-br from-cream-100 via-cream-50 to-white p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
                    {isRequest ? 'Posted by' : 'Seller'}
                  </p>
                  <span className="text-[11px] font-medium text-ink-400">
                    Joined {formatFullDate(owner.created_at)}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3.5">
                  <Avatar name={owner.full_name} seed={owner.id} size="lg" />
                  <div className="min-w-0">
                    <Link
                      to={`/students/${owner.id}`}
                      className="block truncate text-base font-extrabold tracking-tight text-ink-900 transition hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-md"
                    >
                      {owner.full_name || 'CampusBazaar student'}
                    </Link>
                    <p className="mt-0.5 truncate text-xs font-medium text-ink-500">
                      {ownerMeta || `${post.university} student`}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <VerifiedBadge verified={owner.is_verified} />
                      <TopContributorBadge contributorPoints={owner.contributor_points} />
                      <UniversityBadge university={owner.university || post.university} />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-white p-3 ring-1 ring-ink-100">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <StarRating value={ratingAverage} size="md" showValue={ratingCount > 0} />
                    <span className="text-[11px] font-medium text-ink-400">
                      {ratingCount > 0
                        ? `(${ratingCount} review${ratingCount === 1 ? '' : 's'})`
                        : 'No reviews yet'}
                    </span>
                  </div>
                  <Link
                    to={`/students/${owner.id}`}
                    className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    View profile
                  </Link>
                </div>
              </div>

              <div className="p-5">
                {isOwner ? (
                  <div className="rounded-2xl border-l-2 border-brand-500 bg-cream-100/80 p-4">
                    <p className="text-xs leading-5 text-ink-600">
                      <span className="font-extrabold text-ink-800">This is your post.</span>{' '}
                      {isApproved
                        ? `Other students see this contact card with your WhatsApp button. Use the manage panel below to mark it ${
                            isRequest ? 'fulfilled' : 'sold'
                          } or delete it.`
                        : isRejected
                          ? 'It is hidden from other students after an admin review. Delete it and submit a new one if you want to try again.'
                          : 'It is not public yet — only you and admins can see it. Once an admin approves it, other students will see this contact card and be able to reach you.'}
                    </p>
                  </div>
                ) : (
                  <>
                    {primaryCta}
                    {isRequest && needsVerification ? (
                      <p className="mt-2.5 text-[11px] leading-5 text-ink-400">
                        Only verified students can send “{freeNote ? 'I Have Notes' : 'I Can Help'}”
                        messages. Verify your Student ID in Profile — it takes less than a minute.
                      </p>
                    ) : isClosed ? (
                      <p className="mt-2.5 text-[11px] leading-5 text-ink-400">
                        {isRequest
                          ? 'The student has marked this request as fulfilled.'
                          : 'The seller has marked this item as sold.'}
                      </p>
                    ) : !isApproved ? (
                      <p className="mt-2.5 text-[11px] leading-5 text-ink-400">
                        Only the owner and admins can see this {postNoun} until it is approved.
                      </p>
                    ) : (
                      <p className="mt-2.5 text-[11px] leading-5 text-ink-400">
                        Opens WhatsApp with a ready-to-send message about this{' '}
                        {isRequest ? 'request' : 'listing'}. Agree on details in chat before
                        meeting.
                      </p>
                    )}
                  </>
                )}

                <ul className="mt-4 space-y-2 border-t border-ink-50 pt-4 text-[11px] leading-5 text-ink-500">
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-brand-500" aria-hidden="true" />
                    {isRequest
                      ? 'Verified students reply directly — no middleman or commission.'
                      : 'Message directly on WhatsApp with the title and price pre-filled.'}
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-brand-500" aria-hidden="true" />
                    {isPhysical
                      ? 'Inspect the item in person at a safe campus spot before paying.'
                      : 'Agree on the scope, schedule and payment terms before starting.'}
                  </li>
                </ul>
              </div>
            </div>

            <div className="hidden rounded-2xl border border-ink-100 bg-white/70 p-4 lg:block">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-400">
                CampusBazaar tip
              </p>
              <p className="mt-1.5 text-xs leading-5 text-ink-500">
                {isRequest
                  ? 'Are you also looking for something? Post it on the Wanted Board and let verified peers come to you.'
                  : 'Can’t find what you need on the Marketplace? Post a request on the Wanted Board.'}
              </p>
              <Link
                to="/create?type=request"
                className="mt-2 inline-flex min-h-[32px] items-center gap-1 rounded-md text-xs font-extrabold text-brand-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Post a request
              </Link>
            </div>
          </div>
        </aside>

        {/* Bottom-left: safety, details, owner controls, reviews */}
        <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-2">
          {isPhysical ? (
            <div className="flex items-start gap-3 rounded-2xl border border-saffron-200/80 bg-saffron-50 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-saffron-100 text-saffron-800">
                <ShieldAlert className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[13px] font-bold leading-6 text-saffron-900">
                  Safety Tip: Meet at safe campus spots (Canteen, Library, Admin Block) for
                  hand-to-hand exchange.
                </p>
                <p className="mt-1 text-[11px] leading-5 text-saffron-800/70">
                  Inspect items before paying. Never share OTPs or send advance payments to
                  someone you haven’t met.
                </p>
              </div>
            </div>
          ) : null}

          {isOwner ? (
            <div className={cn(cardClass, 'p-5')}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
                    Owner controls
                  </p>
                  <h2 className="mt-1 text-base font-extrabold tracking-tight text-ink-900">
                    Manage your {isRequest ? 'request' : 'listing'}
                  </h2>
                  <p className="mt-1 max-w-lg text-xs leading-5 text-ink-500">
                    {!isApproved
                      ? isRejected
                        ? `This ${postNoun} was rejected by an admin and is hidden from other students. Delete it and submit a new one with the changes.`
                        : `This ${postNoun} is waiting for admin approval and is hidden from other students. You can delete it any time before or after review.`
                      : isClosed
                        ? isRequest
                          ? 'This request is fulfilled and hidden from the public Wanted Board. Reopen it if you still need help.'
                          : 'This listing is marked as sold and hidden from the public Marketplace. Reopen it if the deal falls through.'
                        : isRequest
                          ? 'Once you’ve found help, mark it as fulfilled so it leaves the Wanted Board.'
                          : 'Once you’ve handed it over, mark it as sold so it leaves the Marketplace feed.'}
                  </p>
                </div>
                {!isApproved ? (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset',
                      moderationMeta.tone,
                    )}
                  >
                    <span
                      className={cn('h-1.5 w-1.5 rounded-full', moderationMeta.dot)}
                      aria-hidden="true"
                    />
                    {moderationMeta.label}
                  </span>
                ) : (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em]',
                      isClosed
                        ? 'bg-ink-100 text-ink-600'
                        : 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200/70',
                    )}
                  >
                    <span
                      className={cn('h-1.5 w-1.5 rounded-full', isClosed ? 'bg-ink-400' : 'bg-brand-500')}
                      aria-hidden="true"
                    />
                    {isClosed ? config.closedLabel : config.openLabel}
                  </span>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                {isApproved ? (
                  <button
                    type="button"
                    onClick={handleStatusToggle}
                    disabled={Boolean(actionLoading)}
                    className={cn(isClosed ? btnPrimary : btnSecondary, 'sm:w-auto')}
                  >
                    {actionLoading === 'status' ? (
                      <Spinner />
                    ) : isClosed ? (
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    {actionLoading === 'status'
                      ? 'Updating…'
                      : isClosed
                        ? isRequest
                          ? 'Reopen request'
                          : 'Reopen listing'
                        : isRequest
                          ? 'Mark as Fulfilled'
                          : 'Mark as Sold'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  disabled={Boolean(actionLoading)}
                  className={cn(btnDangerSoft, 'sm:w-auto')}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete {isRequest ? 'request' : 'listing'}
                </button>
              </div>
            </div>
          ) : null}

          <div className={cn(cardClass, 'p-5 sm:p-6')}>
            <h2 className="text-base font-extrabold tracking-tight text-ink-900">
              {isRequest ? 'What they need' : 'Description'}
            </h2>
            <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-ink-600 sm:text-[15px]">
              {post.description}
            </p>
          </div>

          {isTutoring ? (
            <div className="overflow-hidden rounded-3xl border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-saffron-50/50 shadow-card">
              <div className="border-b border-brand-100/70 px-5 py-4 sm:px-6">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
                  Peer Tutoring
                </p>
                <h2 className="mt-0.5 text-base font-extrabold tracking-tight text-ink-900">
                  {isRequest ? 'Tutor preferences' : 'Tutoring details'}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6">
                <div className="sm:col-span-2">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    {isRequest ? 'Subjects needed' : 'Subjects taught'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {subjects.length > 0 ? (
                      subjects.map((subject) => (
                        <span
                          key={subject}
                          className="inline-flex items-center rounded-xl bg-white px-2.5 py-1.5 text-xs font-bold text-brand-800 shadow-sm ring-1 ring-inset ring-brand-200/70"
                        >
                          {subject}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-ink-500">Not specified</span>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-white/80 p-4 ring-1 ring-inset ring-ink-100">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    {isRequest ? 'Preferred rate type' : 'Rate type'}
                  </p>
                  <p className="mt-1.5 text-sm font-extrabold text-ink-900">
                    {getRateTypeLabel(post.rate_type) || 'Not specified'}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/80 p-4 ring-1 ring-inset ring-ink-100">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    {isRequest ? 'Preferred mode' : 'Mode'}
                  </p>
                  <p className="mt-1.5 text-sm font-extrabold text-ink-900">
                    {modeLabel || 'Not specified'}
                  </p>
                </div>

                {!isRequest ? (
                  <div className="rounded-2xl bg-white/80 p-4 ring-1 ring-inset ring-ink-100 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                          Free 15-min Demo
                        </p>
                        <p className="mt-1.5 text-sm font-extrabold text-ink-900">
                          {post.offers_free_demo
                            ? 'Yes — try a session before booking'
                            : 'Not offered for this listing'}
                        </p>
                      </div>
                      {post.offers_free_demo ? (
                        <span className="inline-flex items-center rounded-md bg-saffron-400 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-ink-950">
                          Demo available
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          <ReviewSection targetUser={owner} onChanged={() => loadPost(true)} />
        </div>
      </div>

      {/* Mobile sticky action bar, sitting just above the bottom navigation */}
      {stickyCta ? (
        <div className="fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-30 border-t border-ink-100 bg-white/95 px-4 py-2.5 shadow-[0_-12px_30px_-20px_rgba(9,35,26,0.35)] backdrop-blur-xl md:hidden">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="min-w-0">
              {freeNote ? (
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-brand-600">
                  Free note request
                </p>
              ) : isRequest ? (
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-ink-400">
                  Budget
                </p>
              ) : null}
              <p className="truncate text-lg font-extrabold leading-tight tracking-tight text-ink-900">
                {freeNote ? (
                  '100% Free'
                ) : (
                  <>
                    {formatPKR(amount)}
                    {rateLabel ? (
                      <span className="ml-1 text-[11px] font-semibold text-ink-500">
                        / {rateLabel.toLowerCase()}
                      </span>
                    ) : null}
                  </>
                )}
              </p>
            </div>
            <div className="shrink-0">{stickyCta}</div>
          </div>
        </div>
      ) : null}

      {isOwner ? (
        <ConfirmDialog
          open={confirmOpen}
          title={`Delete this ${isRequest ? 'request' : 'listing'}?`}
          description={`“${post.title}” will be permanently removed from CampusBazaar${
            post.image_url ? ', along with its photo' : ''
          }. This cannot be undone.`}
          confirmLabel={`Delete ${isRequest ? 'request' : 'listing'}`}
          cancelLabel="Keep it"
          tone="danger"
          loading={actionLoading === 'delete'}
          onConfirm={handleDelete}
          onCancel={() => {
            if (actionLoading !== 'delete') setConfirmOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
