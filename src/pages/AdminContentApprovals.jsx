import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Check,
  Clock3,
  ExternalLink,
  FileText,
  LibraryBig,
  Megaphone,
  RefreshCw,
  Search,
  ShoppingBag,
  X,
  XCircle,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import { Spinner } from '../components/Loader';
import { AdminListSkeleton } from '../components/Skeletons';
import { useToast } from '../context/ToastContext';
import {
  cn,
  formatPKR,
  formatRelativeTime,
  getErrorMessage,
  getFirstName,
  getModerationMeta,
  getModerationStatus,
  semesterLabel,
} from '../lib/helpers';
import {
  btnDanger,
  btnSecondary,
  errorTextClass,
  inputClass,
  inputErrorClass,
  labelClass,
  textareaClass,
} from '../lib/styles';
import { supabase } from '../lib/supabase';

const OWNER_SELECT = `
  id,
  full_name,
  university,
  email,
  is_verified
`;

const CONTENT_SOURCES = [
  {
    kind: 'listing',
    table: 'listings',
    select: `id, user_id, title, description, category, university, price, image_url,
      subjects_taught, rate_type, mode, offers_free_demo, status,
      moderation_status, moderation_note, moderated_at, moderated_by, created_at, updated_at,
      owner:profiles!listings_user_id_fkey (${OWNER_SELECT})`,
  },
  {
    kind: 'request',
    table: 'requests',
    select: `id, user_id, title, description, category, university, budget, image_url,
      subjects_taught, rate_type, mode, request_kind, status,
      moderation_status, moderation_note, moderated_at, moderated_by, created_at, updated_at,
      owner:profiles!requests_user_id_fkey (${OWNER_SELECT})`,
  },
  {
    kind: 'resource',
    table: 'resources',
    select: `id, uploaded_by, title, description, university, department, semester,
      course_name, resource_type, file_or_link_url, is_external_link, downloads_count,
      moderation_status, moderation_note, moderated_at, moderated_by, created_at, updated_at,
      owner:profiles!resources_uploaded_by_fkey (${OWNER_SELECT})`,
  },
];

const KIND_META = {
  listing: {
    label: 'Listing',
    icon: ShoppingBag,
    tone: 'bg-brand-50 text-brand-700 ring-brand-200/80',
  },
  request: {
    label: 'Request',
    icon: Megaphone,
    tone: 'bg-saffron-50 text-saffron-800 ring-saffron-200/80',
  },
  resource: {
    label: 'Resource',
    icon: LibraryBig,
    tone: 'bg-sky-50 text-sky-700 ring-sky-200/80',
  },
};

const STATUS_TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All posts' },
];

const TYPE_FILTERS = [
  { id: 'all', label: 'All types' },
  { id: 'listing', label: 'Listings' },
  { id: 'request', label: 'Requests' },
  { id: 'resource', label: 'Resources' },
];

const EMPTY_COPY = {
  pending: {
    icon: Clock3,
    title: 'No posts waiting for approval',
    description:
      'You’re all caught up. New listings, requests and Study Vault resources from students will appear here for review before they go live.',
  },
  approved: {
    icon: BadgeCheck,
    title: 'No approved posts yet',
    description:
      'Approve a pending post and it will show up here as live on CampusBazaar.',
    tone: 'brand',
  },
  rejected: {
    icon: XCircle,
    title: 'No rejected posts',
    description:
      'Posts you reject appear here together with the reason you shared, so you can approve one later if the student fixes it.',
    tone: 'saffron',
  },
  all: {
    icon: FileText,
    title: 'No posts on CampusBazaar yet',
    description:
      'Once students post listings, requests or Study Vault resources they will all show up here with their approval status.',
  },
};

/* --------------------------- Reject dialog ------------------------------- */

function ContentRejectDialog({ item, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef(null);
  const submittingRef = useRef(false);
  submittingRef.current = submitting;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => textareaRef.current?.focus(), 40);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submittingRef.current) onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setError('Write a short reason (at least 5 characters) so the student knows what to fix.');
      textareaRef.current?.focus();
      return;
    }

    setError('');
    setSubmitting(true);
    const result = await onConfirm(trimmed);
    if (!result?.ok) {
      setError(result?.message || 'Could not reject this post. Please try again.');
      setSubmitting(false);
    }
  };

  const kindMeta = KIND_META[item.kind] || KIND_META.listing;
  const kindLabel = kindMeta.label.toLowerCase();
  const firstName = getFirstName(item.owner?.full_name);

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-ink-950/45 p-4 backdrop-blur-sm sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="content-reject-title"
        aria-describedby="content-reject-description"
        className="relative w-full max-w-md animate-scale-in rounded-3xl border border-white/60 bg-white p-6 shadow-[0_30px_80px_-20px_rgba(9,35,26,0.5)]"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-400 transition hover:bg-ink-50 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50"
          aria-label="Close dialog"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>

        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-100">
          <XCircle className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
        </div>

        <h2
          id="content-reject-title"
          className="mt-4 pr-8 text-lg font-extrabold tracking-tight text-ink-900"
        >
          Reject this {kindLabel}?
        </h2>
        <p id="content-reject-description" className="mt-2 text-sm leading-6 text-ink-500">
          “{item.title}” will stay hidden from other students, and {firstName} will see your
          reason on this {kindLabel} in My posts.
        </p>

        <form onSubmit={handleSubmit} className="mt-4" noValidate>
          <label htmlFor="content-reject-reason" className={labelClass}>
            Reason for rejection
          </label>
          <textarea
            ref={textareaRef}
            id="content-reject-reason"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (error) setError('');
            }}
            maxLength={300}
            rows={4}
            disabled={submitting}
            placeholder="e.g. The photo is blurry or unrelated to the item — please upload a clear photo of what you’re selling."
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'content-reject-reason-error' : 'content-reject-reason-help'}
            className={cn(textareaClass, 'min-h-[112px]', error && inputErrorClass)}
          />
          <div className="mt-1.5 flex items-start justify-between gap-3">
            {error ? (
              <p
                id="content-reject-reason-error"
                className={cn(errorTextClass, 'mt-0')}
                role="alert"
              >
                {error}
              </p>
            ) : (
              <p id="content-reject-reason-help" className="text-[11px] leading-5 text-ink-400">
                This exact reason is shown to the student who posted it.
              </p>
            )}
            <span className="shrink-0 text-[11px] font-semibold tabular-nums text-ink-400">
              {reason.length}/300
            </span>
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className={cn(btnSecondary, 'w-full sm:w-auto')}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={cn(btnDanger, 'w-full sm:w-auto')}
            >
              {submitting ? (
                <Spinner />
              ) : (
                <XCircle className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting ? 'Rejecting…' : `Reject ${kindLabel}`}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

/* ---------------------------- Content card ------------------------------- */

function ContentCard({ item, busy, anyBusy, onApprove, onReject }) {
  const kindMeta = KIND_META[item.kind] || KIND_META.listing;
  const KindIcon = kindMeta.icon;
  const status = item.moderation_status;
  const statusMeta = getModerationMeta({ moderation_status: status });
  const owner = item.owner || {};
  const isResource = item.kind === 'resource';
  const detailPath =
    item.kind === 'listing'
      ? `/listings/${item.id}`
      : item.kind === 'request'
        ? `/requests/${item.id}`
        : null;
  const approving = busy?.key === item.key && busy?.action === 'approved';
  const rejecting = busy?.key === item.key && busy?.action === 'rejected';

  let highlight = '';
  if (item.kind === 'listing') {
    highlight = formatPKR(item.price);
  } else if (item.kind === 'request') {
    highlight =
      item.request_kind === 'free_note'
        ? '100% Free · Free Note Request'
        : `Budget ${formatPKR(item.budget)}`;
  } else {
    highlight = `${item.resource_type} · ${item.course_name} · ${semesterLabel(item.semester)}`;
  }

  const closedLabel =
    item.kind === 'listing'
      ? item.status === 'sold'
        ? 'Marked sold'
        : null
      : item.kind === 'request'
        ? item.status === 'fulfilled'
          ? 'Marked fulfilled'
          : null
        : null;

  return (
    <article className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* Preview tile */}
        {!isResource && item.image_url ? (
          <img
            src={item.image_url}
            alt=""
            loading="lazy"
            className="h-20 w-20 shrink-0 rounded-xl border border-ink-100 bg-cream-100 object-cover sm:h-24 sm:w-24"
          />
        ) : (
          <span
            className={cn(
              'flex h-20 w-20 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset sm:h-24 sm:w-24',
              kindMeta.tone,
            )}
            aria-hidden="true"
          >
            <KindIcon className="h-7 w-7" strokeWidth={1.9} />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset',
                kindMeta.tone,
              )}
            >
              <KindIcon className="h-3 w-3" aria-hidden="true" />
              {kindMeta.label}
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset',
                statusMeta.tone,
              )}
            >
              <span
                className={cn('h-1.5 w-1.5 rounded-full', statusMeta.dot)}
                aria-hidden="true"
              />
              {statusMeta.label}
            </span>
            {item.category ? (
              <span className="inline-flex items-center rounded-md bg-ink-50 px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] text-ink-600 ring-1 ring-inset ring-ink-100">
                {item.category}
              </span>
            ) : null}
            {closedLabel ? (
              <span className="inline-flex items-center rounded-md bg-ink-100 px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] text-ink-600">
                {closedLabel}
              </span>
            ) : null}
            <span className="text-[11px] font-medium text-ink-400">
              Submitted {formatRelativeTime(item.created_at)}
            </span>
          </div>

          <h3 className="mt-2 text-base font-extrabold leading-snug tracking-tight text-ink-900">
            {detailPath ? (
              <Link
                to={detailPath}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm underline-offset-2 transition hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {item.title}
              </Link>
            ) : (
              item.title
            )}
          </h3>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="font-extrabold text-ink-800">{highlight}</span>
            {isResource ? (
              <a
                href={item.file_or_link_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-brand-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Open {item.is_external_link ? 'link' : 'PDF'}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
            {item.university ? (
              <span className="font-semibold text-ink-500">{item.university}</span>
            ) : null}
            {isResource ? (
              <span className="font-semibold text-ink-500">
                {item.department} · {semesterLabel(item.semester)}
              </span>
            ) : null}
          </div>

          <p
            className="mt-2 line-clamp-3 whitespace-pre-line break-words text-xs leading-5 text-ink-600"
            title={item.description}
          >
            {item.description || 'No description provided.'}
          </p>

          {item.subjects_taught ? (
            <p className="mt-1.5 text-[11px] leading-5 text-ink-500">
              <span className="font-bold text-ink-700">Subjects:</span> {item.subjects_taught}
            </p>
          ) : null}

          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-500">
            <Avatar name={owner.full_name} seed={owner.id || item.user_id} size="xs" />
            <Link
              to={`/students/${item.user_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-ink-700 underline-offset-2 hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {owner.full_name || 'CampusBazaar student'}
            </Link>
            <span aria-hidden="true">·</span>
            <span>{owner.university || item.university || 'University not shared'}</span>
            {owner.email ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="break-all">{owner.email}</span>
              </>
            ) : null}
          </div>

          {status === 'rejected' ? (
            <div className="mt-2.5 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs leading-5 text-rose-800 ring-1 ring-inset ring-rose-100">
              <span className="font-extrabold">Rejection reason:</span>{' '}
              {item.moderation_note || 'No reason recorded.'}
              {item.moderated_at ? (
                <span className="text-rose-600/70">
                  {' '}
                  · {formatRelativeTime(item.moderated_at)}
                </span>
              ) : null}
            </div>
          ) : null}
          {status === 'approved' && item.moderated_at ? (
            <p className="mt-2 text-[11px] font-medium text-ink-400">
              Approved {formatRelativeTime(item.moderated_at)}
            </p>
          ) : null}
        </div>

        {/* Moderation actions */}
        <div className="flex w-full shrink-0 flex-row gap-2 lg:w-36 lg:flex-col">
          {status !== 'approved' ? (
            <button
              type="button"
              onClick={() => onApprove(item)}
              disabled={anyBusy}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 lg:w-full lg:flex-none"
            >
              {approving ? (
                <Spinner />
              ) : (
                <Check className="h-4 w-4" strokeWidth={2.8} aria-hidden="true" />
              )}
              {approving ? 'Approving…' : status === 'rejected' ? 'Approve anyway' : 'Approve'}
            </button>
          ) : null}
          {status !== 'rejected' ? (
            <button
              type="button"
              onClick={() => onReject(item)}
              disabled={anyBusy}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 lg:w-full lg:flex-none"
            >
              {rejecting ? (
                <Spinner />
              ) : (
                <XCircle className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              )}
              {rejecting ? 'Rejecting…' : status === 'approved' ? 'Reject / hide' : 'Reject'}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/* -------------------------- Content approvals ---------------------------- */

export default function AdminContentApprovals({ adminProfile, onPendingChange }) {
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [statusTab, setStatusTab] = useState('pending');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const requestRef = useRef(0);

  const loadItems = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setError(null);
      }

      const results = await Promise.all(
        CONTENT_SOURCES.map((source) =>
          supabase
            .from(source.table)
            .select(source.select)
            .order('created_at', { ascending: false })
            .limit(200),
        ),
      );

      if (requestRef.current !== requestId) return;

      const failure = results.find((result) => result.error)?.error;
      if (failure) {
        console.error('Admin content fetch failed:', failure);
        const message = getErrorMessage(failure, 'Could not load posts for review.');
        if (silent) {
          toast.error('Could not refresh the approval queue', message);
        } else {
          setError(message);
          setItems([]);
        }
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const combined = [];
      results.forEach((result, index) => {
        const source = CONTENT_SOURCES[index];
        (result.data || []).forEach((row) => {
          combined.push({
            ...row,
            kind: source.kind,
            table: source.table,
            user_id: row.user_id || row.uploaded_by,
            moderation_status: getModerationStatus(row),
            key: `${source.kind}:${row.id}`,
          });
        });
      });

      setItems(combined);
      setError(null);
      setLoading(false);
      setRefreshing(false);
    },
    [toast],
  );

  useEffect(() => {
    loadItems();
    return () => {
      requestRef.current += 1;
    };
  }, [loadItems]);

  const counts = useMemo(() => {
    const next = { pending: 0, approved: 0, rejected: 0, total: items.length };
    items.forEach((item) => {
      if (Object.prototype.hasOwnProperty.call(next, item.moderation_status)) {
        next[item.moderation_status] += 1;
      }
    });
    return next;
  }, [items]);

  useEffect(() => {
    onPendingChange?.(counts.pending);
  }, [counts.pending, onPendingChange]);

  const visibleItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (statusTab !== 'all' && item.moderation_status !== statusTab) return false;
      if (typeFilter !== 'all' && item.kind !== typeFilter) return false;
      if (!term) return true;
      return [
        item.title,
        item.category,
        item.course_name,
        item.department,
        item.owner?.full_name,
        item.owner?.email,
        item.university,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });

    const timeOf = (value) => {
      const parsed = Date.parse(value || '');
      return Number.isNaN(parsed) ? 0 : parsed;
    };

    return [...list].sort((a, b) =>
      statusTab === 'pending'
        ? timeOf(a.created_at) - timeOf(b.created_at)
        : timeOf(b.created_at) - timeOf(a.created_at),
    );
  }, [items, statusTab, typeFilter, search]);

  const handleModerate = async (item, nextStatus, note = null) => {
    if (busy || !item) return { ok: false, message: 'Another review is still saving.' };
    setBusy({ key: item.key, action: nextStatus });

    const payload = {
      moderation_status: nextStatus,
      moderation_note: nextStatus === 'rejected' ? note : null,
      moderated_at: new Date().toISOString(),
      moderated_by: adminProfile?.id || null,
    };

    const { data, error: updateError } = await supabase
      .from(item.table)
      .update(payload)
      .eq('id', item.id)
      .select('id, moderation_status, moderation_note, moderated_at, moderated_by')
      .single();

    if (updateError) {
      console.error('Content moderation update failed:', updateError);
      const message = getErrorMessage(updateError, 'Could not update this post.');
      toast.error('Could not update this post', message);
      setBusy(null);
      return { ok: false, message };
    }

    setItems((current) =>
      current.map((row) =>
        row.key === item.key
          ? {
              ...row,
              ...data,
              moderation_status: getModerationStatus(data),
            }
          : row,
      ),
    );
    setBusy(null);

    const kindMeta = KIND_META[item.kind] || KIND_META.listing;
    const kindLabel = kindMeta.label.toLowerCase();
    const ownerName = getFirstName(item.owner?.full_name);

    if (nextStatus === 'approved') {
      const destination =
        item.kind === 'listing'
          ? 'the Marketplace'
          : item.kind === 'request'
            ? 'the Wanted Board'
            : 'the Study Vault';
      toast.success(
        `${kindMeta.label} approved`,
        item.kind === 'resource'
          ? `It is now live in ${destination}, and ${ownerName} earned +10 Contributor Karma.`
          : `It is now live on ${destination}.`,
      );
    } else {
      toast.success(
        `${kindMeta.label} rejected`,
        `${ownerName} will see your reason on this ${kindLabel} in My posts. It stays hidden from other students.`,
      );
    }
    return { ok: true };
  };

  const handleApprove = async (item) => {
    await handleModerate(item, 'approved');
  };

  const closeRejectDialog = useCallback(() => {
    setRejectTarget(null);
  }, []);

  const handleRejectConfirm = async (reason) => {
    if (!rejectTarget) return { ok: false, message: 'No post selected.' };
    const result = await handleModerate(rejectTarget, 'rejected', reason);
    if (result?.ok) setRejectTarget(null);
    return result;
  };

  const statCards = [
    {
      id: 'pending',
      label: 'Pending approval',
      hint: 'Waiting for review',
      value: counts.pending,
      icon: Clock3,
      wrap: 'bg-saffron-50 text-saffron-700 ring-saffron-200/70',
    },
    {
      id: 'approved',
      label: 'Approved',
      hint: 'Live on CampusBazaar',
      value: counts.approved,
      icon: BadgeCheck,
      wrap: 'bg-brand-50 text-brand-700 ring-brand-200/70',
    },
    {
      id: 'rejected',
      label: 'Rejected',
      hint: 'Hidden from students',
      value: counts.rejected,
      icon: XCircle,
      wrap: 'bg-rose-50 text-rose-600 ring-rose-200/70',
    },
    {
      id: 'all',
      label: 'All posts',
      hint: `${counts.pending} still need review`,
      value: counts.total,
      icon: FileText,
      wrap: 'bg-ink-100 text-ink-700 ring-ink-200',
    },
  ];

  const emptyCopy = EMPTY_COPY[statusTab] || EMPTY_COPY.all;
  const hasFilters = typeFilter !== 'all' || search.trim() !== '';

  return (
    <div className="mt-5 sm:mt-6">
      {loading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-card"
              >
                <span className="h-11 w-11 shrink-0 animate-pulse rounded-2xl bg-ink-100" />
                <span className="space-y-2">
                  <span className="block h-6 w-10 animate-pulse rounded bg-ink-100" />
                  <span className="block h-3 w-24 animate-pulse rounded bg-ink-100" />
                </span>
              </div>
            ))}
          </div>
          <AdminListSkeleton count={4} />
        </div>
      ) : error ? (
        <ErrorState
          title="The approval queue could not load"
          description={error}
          onRetry={() => loadItems()}
          retryLabel="Reload queue"
        />
      ) : (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {statCards.map((card) => {
              const CardIcon = card.icon;
              const selected = statusTab === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setStatusTab(card.id)}
                  aria-pressed={selected}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border bg-white p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                    selected ? 'border-brand-300 ring-2 ring-brand-100' : 'border-ink-100',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset',
                      card.wrap,
                    )}
                  >
                    <CardIcon className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-2xl font-extrabold leading-none tracking-tight text-ink-900">
                      {card.value}
                    </span>
                    <span className="mt-1.5 block text-xs font-extrabold leading-tight text-ink-700">
                      {card.label}
                    </span>
                    <span className="mt-0.5 hidden text-[10px] font-medium leading-tight text-ink-400 sm:block">
                      {card.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Status tabs + search + refresh */}
          <div className="mt-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div
              role="tablist"
              aria-label="Filter posts by approval status"
              className="inline-flex max-w-full self-start overflow-x-auto rounded-2xl border border-ink-100 bg-white p-1 shadow-card"
            >
              {STATUS_TABS.map((item) => {
                const selected = statusTab === item.id;
                const count = item.id === 'all' ? counts.total : counts[item.id] ?? 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setStatusTab(item.id)}
                    className={cn(
                      'inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                      selected
                        ? 'bg-ink-900 text-white shadow-sm'
                        : 'text-ink-500 hover:bg-cream-100 hover:text-ink-900',
                    )}
                  >
                    {item.label}
                    <span
                      className={cn(
                        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold tabular-nums',
                        selected ? 'bg-white/15 text-white' : 'bg-ink-100 text-ink-600',
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search title, student, course…"
                  aria-label="Search posts for review"
                  className={cn(inputClass, 'min-h-[44px] pl-9')}
                />
              </div>
              <button
                type="button"
                onClick={() => loadItems({ silent: true })}
                disabled={loading || refreshing}
                className={cn(btnSecondary, 'min-h-[44px] shrink-0 px-3.5 py-2 text-xs')}
              >
                <RefreshCw
                  className={cn('h-4 w-4', refreshing && 'animate-spin')}
                  strokeWidth={2.3}
                  aria-hidden="true"
                />
                {refreshing ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by post type">
              {TYPE_FILTERS.map((type) => {
                const selected = typeFilter === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setTypeFilter(type.id)}
                    className={cn(
                      'inline-flex min-h-[36px] items-center rounded-xl px-3 py-1.5 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                      selected
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'border border-ink-100 bg-white text-ink-600 hover:bg-cream-100 hover:text-ink-900',
                    )}
                  >
                    {type.label}
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-medium text-ink-400">
              Showing <span className="font-extrabold text-ink-700">{visibleItems.length}</span>{' '}
              {visibleItems.length === 1 ? 'post' : 'posts'}
            </p>
          </div>

          {/* Queue */}
          <div className="mt-4">
            {visibleItems.length === 0 ? (
              hasFilters ? (
                <EmptyState
                  icon={Search}
                  title="No posts match these filters"
                  description="Try a different search term or switch the post type back to All types."
                  tone="brand"
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setTypeFilter('all');
                      }}
                      className={btnSecondary}
                    >
                      Clear filters
                    </button>
                  }
                />
              ) : (
                <EmptyState
                  icon={emptyCopy.icon}
                  title={emptyCopy.title}
                  description={emptyCopy.description}
                  tone={emptyCopy.tone || 'brand'}
                />
              )
            ) : (
              <div className="space-y-3">
                {visibleItems.map((item) => (
                  <ContentCard
                    key={item.key}
                    item={item}
                    busy={busy}
                    anyBusy={Boolean(busy)}
                    onApprove={handleApprove}
                    onReject={(target) => {
                      if (!busy) setRejectTarget(target);
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {rejectTarget ? (
        <ContentRejectDialog
          item={rejectTarget}
          onClose={closeRejectDialog}
          onConfirm={handleRejectConfirm}
        />
      ) : null}
    </div>
  );
}
