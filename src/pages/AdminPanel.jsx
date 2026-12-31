import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  Clock3,
  FileText,
  GraduationCap,
  LockKeyhole,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import { Spinner } from '../components/Loader';
import { AdminListSkeleton, Skeleton } from '../components/Skeletons';
import UniversityBadge from '../components/UniversityBadge';
import { useAuth } from '../context/AuthContext';
import AdminContentApprovals from './AdminContentApprovals';
import { useToast } from '../context/ToastContext';
import { ID_CARD_BUCKET, UNIVERSITY_NAMES } from '../lib/constants';
import {
  cn,
  displayWhatsapp,
  formatFullDate,
  formatRelativeTime,
  getErrorMessage,
  getFirstName,
} from '../lib/helpers';
import {
  btnDanger,
  btnSecondary,
  errorTextClass,
  inputErrorClass,
  labelClass,
  textareaClass,
} from '../lib/styles';
import { supabase } from '../lib/supabase';

const ADMIN_SELECT = `
  id,
  email,
  full_name,
  university,
  department,
  semester,
  whatsapp,
  is_verified,
  verification_status,
  verification_method,
  id_card_path,
  verification_rejection_reason,
  verified_at,
  is_admin,
  onboarding_completed,
  rating_average,
  rating_count,
  created_at,
  updated_at
`;

const TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Verified' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All students' },
];

const STATUS_META = {
  none: {
    icon: Clock3,
    label: 'Not submitted',
    pill: 'bg-ink-100 text-ink-600',
  },
  pending: {
    icon: Clock3,
    label: 'Pending review',
    pill: 'bg-saffron-100 text-saffron-800',
  },
  approved: {
    icon: BadgeCheck,
    label: 'Verified',
    pill: 'bg-brand-50 text-brand-700',
  },
  rejected: {
    icon: XCircle,
    label: 'Rejected',
    pill: 'bg-rose-100 text-rose-700',
  },
};

const METHOD_LABELS = {
  edu_email: 'University email (.edu.pk)',
  student_id: 'Student ID review',
  none: 'Not started',
};

const EMPTY_COPY = {
  pending: {
    icon: Clock3,
    title: 'No Student IDs waiting',
    description:
      'You’re all caught up. New Student ID uploads from students using personal email addresses will land here for review.',
  },
  approved: {
    icon: BadgeCheck,
    title: 'No verified students yet',
    description:
      'Approve a pending Student ID — or invite classmates to sign up with their .edu.pk university email for instant verification.',
    tone: 'brand',
  },
  rejected: {
    icon: XCircle,
    title: 'No rejected Student IDs',
    description:
      'Rejected uploads appear here together with the reason you shared, so you can approve a student if they fix their photo.',
    tone: 'saffron',
  },
  all: {
    icon: GraduationCap,
    title: 'No students on CampusBazaar yet',
    description:
      'Once students create their accounts they will show up here with their university, verification status and ID uploads.',
  },
};

/* --------------------------- Reject dialog ------------------------------- */

function RejectDialog({ student, onClose, onConfirm }) {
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
      setError(result?.message || 'Could not reject this Student ID. Please try again.');
      setSubmitting(false);
    }
  };

  const firstName = getFirstName(student.full_name);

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
        aria-labelledby="reject-dialog-title"
        aria-describedby="reject-dialog-description"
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
          id="reject-dialog-title"
          className="mt-4 pr-8 text-lg font-extrabold tracking-tight text-ink-900"
        >
          Reject {firstName}’s Student ID?
        </h2>
        <p id="reject-dialog-description" className="mt-2 text-sm leading-6 text-ink-500">
          {student.full_name} will stay unverified and see your reason on their profile, along
          with a prompt to upload a clearer photo.
        </p>

        <form onSubmit={handleSubmit} className="mt-4" noValidate>
          <label htmlFor="reject-reason" className={labelClass}>
            Reason for rejection
          </label>
          <textarea
            ref={textareaRef}
            id="reject-reason"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (error) setError('');
            }}
            maxLength={300}
            rows={4}
            disabled={submitting}
            placeholder="e.g. The photo is blurry — please upload a clearer picture showing your name, university and student ID number."
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'reject-reason-error' : 'reject-reason-help'}
            className={cn(
              textareaClass,
              'min-h-[112px]',
              error && inputErrorClass,
            )}
          />
          <div className="mt-1.5 flex items-start justify-between gap-3">
            {error ? (
              <p id="reject-reason-error" className={cn(errorTextClass, 'mt-0')} role="alert">
                {error}
              </p>
            ) : (
              <p id="reject-reason-help" className="text-[11px] leading-5 text-ink-400">
                This exact reason is shown on the student’s profile.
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
              {submitting ? 'Rejecting…' : 'Reject Student ID'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

/* --------------------------- Student card -------------------------------- */

function StudentCard({
  student,
  signedUrl,
  currentAdminId,
  busy,
  anyBusy,
  onApprove,
  onReject,
}) {
  const status = student.verification_status || 'none';
  const statusMeta = STATUS_META[status] || STATUS_META.none;
  const StatusIcon = statusMeta.icon;
  const hasId = Boolean(student.id_card_path);
  const canReview = hasId && (status === 'pending' || status === 'rejected');
  const approving = busy?.id === student.id && busy?.action === 'approve';
  const isSelf = student.id === currentAdminId;
  const methodLabel = METHOD_LABELS[student.verification_method] || 'Not started';
  const metaParts = [student.department, student.semester].filter(Boolean);
  const ratingCount = Number(student.rating_count || 0);
  const ratingAverage = Number(student.rating_average || 0);
  const NoIdIcon = student.verification_method === 'edu_email' ? Mail : FileText;

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-5 lg:flex-row lg:items-start">
      {/* Student ID preview / placeholder */}
      <div className="w-full shrink-0 lg:w-48">
        {hasId ? (
          signedUrl ? (
            <a
              href={signedUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open the full Student ID in a new tab"
              className="group relative block h-44 w-full overflow-hidden rounded-xl bg-ink-100 ring-1 ring-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:h-36 lg:h-32"
            >
              <img
                src={signedUrl}
                alt={`Student ID uploaded by ${student.full_name}`}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-ink-950/90 via-ink-950/50 to-transparent px-3 pb-2 pt-7 text-[10px] font-bold text-white">
                <span>Student ID</span>
                <span className="inline-flex items-center gap-1">
                  Open full
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </span>
            </a>
          ) : (
            <div className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-xl bg-cream-100 p-3 text-center text-[11px] leading-5 text-ink-500 ring-1 ring-inset ring-ink-100 sm:h-36 lg:h-32">
              <LockKeyhole className="h-5 w-5 text-ink-400" aria-hidden="true" />
              <span>ID preview unavailable. Refresh the queue to unlock it.</span>
            </div>
          )
        ) : (
          <div
            className={cn(
              'flex h-44 w-full flex-col items-center justify-center gap-1.5 rounded-xl p-3 text-center ring-1 ring-inset sm:h-36 lg:h-32',
              status === 'approved'
                ? 'bg-brand-50 text-brand-700 ring-brand-100'
                : 'bg-cream-100 text-ink-400 ring-ink-100',
            )}
          >
            <NoIdIcon className="h-6 w-6" strokeWidth={1.9} aria-hidden="true" />
            <span className="text-[11px] font-bold leading-5">
              {status === 'approved'
                ? student.verification_method === 'edu_email'
                  ? 'Verified via .edu.pk email'
                  : 'Verified without an ID on file'
                : 'No Student ID on file'}
            </span>
          </div>
        )}
      </div>

      {/* Student details */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Avatar name={student.full_name} seed={student.id} size="sm" />
          <h3 className="text-base font-extrabold tracking-tight text-ink-900">
            {student.full_name || 'Unnamed student'}
          </h3>
          {isSelf ? (
            <span className="rounded-md bg-brand-600 px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] text-white">
              You
            </span>
          ) : null}
          {student.is_admin && !isSelf ? (
            <span className="rounded-md bg-ink-900 px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] text-white">
              Admin
            </span>
          ) : null}
          <span
            className={cn(
              'inline-flex items-center rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em]',
              statusMeta.pill,
            )}
          >
            {statusMeta.label}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-500">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Mail className="h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
            <span className="break-all font-semibold text-ink-700">
              {student.email || 'No email on file'}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
            <span className="font-semibold text-ink-700">
              {student.whatsapp ? displayWhatsapp(student.whatsapp) : 'No WhatsApp'}
            </span>
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <UniversityBadge university={student.university} />
          {metaParts.length > 0 ? (
            <span className="text-xs font-semibold text-ink-600">{metaParts.join(' · ')}</span>
          ) : null}
          {student.university && UNIVERSITY_NAMES[student.university] ? (
            <span className="hidden text-[11px] text-ink-400 xl:inline">
              {UNIVERSITY_NAMES[student.university]}
            </span>
          ) : null}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-[11px] leading-5 text-ink-500 sm:grid-cols-2">
          <p>
            <span className="font-bold text-ink-700">Method:</span> {methodLabel}
          </p>
          <p>
            <span className="font-bold text-ink-700">Joined:</span>{' '}
            {formatFullDate(student.created_at) || '—'}
          </p>
          <p>
            <span className="font-bold text-ink-700">Onboarding:</span>{' '}
            {student.onboarding_completed ? 'Complete' : 'Not finished'}
          </p>
          <p>
            <span className="font-bold text-ink-700">Rating:</span>{' '}
            {ratingCount > 0
              ? `${ratingAverage.toFixed(1)} from ${ratingCount} review${ratingCount === 1 ? '' : 's'}`
              : 'No reviews yet'}
          </p>
          {student.verified_at ? (
            <p>
              <span className="font-bold text-ink-700">Verified on:</span>{' '}
              {formatFullDate(student.verified_at)}
            </p>
          ) : null}
          {status === 'pending' && student.updated_at ? (
            <p>
              <span className="font-bold text-ink-700">Last updated:</span>{' '}
              {formatRelativeTime(student.updated_at)}
            </p>
          ) : null}
        </div>

        {status === 'rejected' && student.verification_rejection_reason ? (
          <div className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs leading-5 text-rose-800 ring-1 ring-inset ring-rose-100">
            <span className="font-extrabold">Rejection reason:</span>{' '}
            {student.verification_rejection_reason}
          </div>
        ) : null}
      </div>

      {/* Moderation actions */}
      {canReview ? (
        <div className="flex w-full shrink-0 flex-row gap-2 lg:w-36 lg:flex-col">
          <button
            type="button"
            onClick={() => onApprove(student)}
            disabled={anyBusy}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 lg:w-full lg:flex-none"
          >
            {approving ? (
              <Spinner />
            ) : (
              <Check className="h-4 w-4" strokeWidth={2.8} aria-hidden="true" />
            )}
            {approving ? 'Approving…' : 'Approve'}
          </button>
          {status === 'pending' ? (
            <button
              type="button"
              onClick={() => onReject(student)}
              disabled={anyBusy}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 lg:w-full lg:flex-none"
            >
              <XCircle className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              Reject
            </button>
          ) : null}
        </div>
      ) : status === 'pending' || status === 'rejected' ? (
        <div className="w-full shrink-0 rounded-xl bg-cream-100 px-3.5 py-3 text-[11px] font-semibold leading-5 text-ink-500 lg:w-36">
          No Student ID on file to review.
        </div>
      ) : null}
    </article>
  );
}

/* ------------------------------ Admin panel ------------------------------ */

export default function AdminPanel() {
  const { profile: adminProfile } = useAuth();
  const toast = useToast();

  const [profiles, setProfiles] = useState([]);
  const [signedUrls, setSignedUrls] = useState({});
  const [signError, setSignError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('pending');
  const [busy, setBusy] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [section, setSection] = useState('content');
  const [contentPending, setContentPending] = useState(null);
  const requestRef = useRef(0);

  const signIdCards = useCallback(async (rows) => {
    const paths = [...new Set(rows.map((row) => row.id_card_path).filter(Boolean))];
    if (paths.length === 0) return { urls: {}, error: null };

    const { data, error: signFailure } = await supabase.storage
      .from(ID_CARD_BUCKET)
      .createSignedUrls(paths, 60 * 60 * 2);

    if (signFailure) {
      console.warn('Student ID signing failed:', signFailure);
      return {
        urls: {},
        error: getErrorMessage(
          signFailure,
          'Could not create secure preview links for Student IDs.',
        ),
      };
    }

    const urls = {};
    (data || []).forEach((item) => {
      if (item?.path && item?.signedUrl) urls[item.path] = item.signedUrl;
    });
    return { urls, error: null };
  }, []);

  const loadProfiles = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setError(null);
      }

      const { data, error: fetchError } = await supabase
        .from('profiles')
        .select(ADMIN_SELECT)
        .order('created_at', { ascending: false })
        .limit(500);

      if (requestRef.current !== requestId) return;

      if (fetchError) {
        console.error('Admin profiles fetch failed:', fetchError);
        const message = getErrorMessage(fetchError, 'Could not load student profiles.');
        if (silent) {
          toast.error('Could not refresh the queue', message);
        } else {
          setError(message);
          setProfiles([]);
        }
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const rows = data || [];
      const { urls, error: signingProblem } = await signIdCards(rows);
      if (requestRef.current !== requestId) return;

      setProfiles(rows);
      setSignedUrls(urls);
      setSignError(signingProblem);
      setLoading(false);
      setRefreshing(false);
    },
    [signIdCards, toast],
  );

  useEffect(() => {
    loadProfiles();
    return () => {
      requestRef.current += 1;
    };
  }, [loadProfiles]);

  const counts = useMemo(() => {
    const next = { pending: 0, approved: 0, rejected: 0, none: 0, total: profiles.length };
    profiles.forEach((student) => {
      const status = student.verification_status || 'none';
      if (status === 'pending') next.pending += 1;
      else if (status === 'approved') next.approved += 1;
      else if (status === 'rejected') next.rejected += 1;
      else next.none += 1;
    });
    return next;
  }, [profiles]);

  const visibleProfiles = useMemo(() => {
    const list =
      tab === 'all'
        ? profiles
        : profiles.filter((student) => (student.verification_status || 'none') === tab);
    const sorted = [...list];
    const timeOf = (value) => {
      const parsed = Date.parse(value || '');
      return Number.isNaN(parsed) ? 0 : parsed;
    };

    if (tab === 'pending') {
      sorted.sort((a, b) => timeOf(b.updated_at) - timeOf(a.updated_at));
    } else if (tab === 'approved') {
      sorted.sort(
        (a, b) =>
          timeOf(b.verified_at || b.updated_at) - timeOf(a.verified_at || a.updated_at),
      );
    } else {
      sorted.sort((a, b) => timeOf(b.created_at) - timeOf(a.created_at));
    }
    return sorted;
  }, [profiles, tab]);

  const handleApprove = async (student) => {
    if (busy || !student?.id_card_path) return;
    setBusy({ id: student.id, action: 'approve' });

    const { error: rpcError } = await supabase.rpc('review_student_verification', {
      p_user_id: student.id,
      p_approve: true,
      p_reason: null,
    });

    if (rpcError) {
      console.error('Student verification approval failed:', rpcError);
      toast.error('Could not approve this Student ID', getErrorMessage(rpcError));
      setBusy(null);
      return;
    }

    toast.success(
      'Student verified',
      `${getFirstName(student.full_name)} now has the Verified Student badge and can reply to Wanted Board requests.`,
    );
    setBusy(null);
    await loadProfiles({ silent: true });
  };

  const closeRejectDialog = useCallback(() => {
    setRejectTarget(null);
  }, []);

  const handleRejectConfirm = async (reason) => {
    if (!rejectTarget) return { ok: false, message: 'No student selected.' };
    const student = rejectTarget;

    const { error: rpcError } = await supabase.rpc('review_student_verification', {
      p_user_id: student.id,
      p_approve: false,
      p_reason: reason,
    });

    if (rpcError) {
      console.error('Student verification rejection failed:', rpcError);
      const message = getErrorMessage(rpcError, 'Could not reject this Student ID.');
      toast.error('Could not reject this Student ID', message);
      return { ok: false, message };
    }

    toast.success(
      'Verification rejected',
      `The reason will be shown on ${getFirstName(student.full_name)}’s profile so they can fix it.`,
    );
    setRejectTarget(null);
    await loadProfiles({ silent: true });
    return { ok: true };
  };

  const statCards = [
    {
      id: 'pending',
      label: 'Pending review',
      hint: 'Student IDs waiting',
      value: counts.pending,
      icon: Clock3,
      wrap: 'bg-saffron-50 text-saffron-700 ring-saffron-200/70',
    },
    {
      id: 'approved',
      label: 'Verified students',
      hint: 'Badge active on campus',
      value: counts.approved,
      icon: BadgeCheck,
      wrap: 'bg-brand-50 text-brand-700 ring-brand-200/70',
    },
    {
      id: 'rejected',
      label: 'Rejected uploads',
      hint: 'Need a clearer photo',
      value: counts.rejected,
      icon: XCircle,
      wrap: 'bg-rose-50 text-rose-600 ring-rose-200/70',
    },
    {
      id: 'all',
      label: 'Total students',
      hint: `${counts.none} haven’t submitted an ID`,
      value: counts.total,
      icon: GraduationCap,
      wrap: 'bg-ink-100 text-ink-700 ring-ink-200',
    },
  ];

  const emptyCopy = EMPTY_COPY[tab] || EMPTY_COPY.all;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-4 sm:px-6 sm:pt-6 lg:px-8">
      {/* Header */}
      <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-ink-950 via-ink-900 to-brand-900 p-5 text-white shadow-[0_24px_60px_-30px_rgba(9,35,26,0.75)] sm:p-7 lg:p-8">
        <div
          className="absolute inset-0 -z-10 opacity-[0.12]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute -right-24 -top-28 -z-10 h-80 w-80 rounded-full bg-saffron-400/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-32 left-1/3 -z-10 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-md border-l-2 border-saffron-400 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-saffron-200">
              Admin moderation desk
            </span>
            <h1 className="mt-4 text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-[2.4rem]">
              Keep CampusBazaar <span className="text-saffron-300">trusted.</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">
              Approve new listings, requests and Study Vault resources before they go live, and
              verify Student IDs from students using personal email addresses. Approve genuine
              posts and students, or reject anything unclear with a reason they can fix.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden items-center rounded-md border border-white/10 bg-white/[0.07] px-3 py-2 text-[11px] font-bold text-white/65 sm:inline-flex">
              Admin · {getFirstName(adminProfile?.full_name)}
            </span>
            {section === 'students' ? (
              <button
                type="button"
                onClick={() => loadProfiles({ silent: true })}
                disabled={loading || refreshing}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-extrabold text-white backdrop-blur transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw
                  className={cn('h-4 w-4', refreshing && 'animate-spin')}
                  strokeWidth={2.3}
                  aria-hidden="true"
                />
                {refreshing ? 'Refreshing…' : 'Refresh queue'}
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Section switch: content approvals vs. Student ID verification */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 sm:mt-6">
        <div
          role="tablist"
          aria-label="Admin sections"
          className="inline-flex max-w-full overflow-x-auto rounded-2xl border border-ink-100 bg-white p-1 shadow-card"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'content'}
            onClick={() => setSection('content')}
            className={cn(
              'inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              section === 'content'
                ? 'bg-ink-900 text-white shadow-sm'
                : 'text-ink-500 hover:bg-cream-100 hover:text-ink-900',
            )}
          >
            <FileText className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            Content approvals
            <span
              className={cn(
                'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold tabular-nums',
                section === 'content'
                  ? 'bg-saffron-400 text-ink-950'
                  : 'bg-saffron-100 text-saffron-800',
              )}
            >
              {contentPending == null ? '…' : contentPending}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'students'}
            onClick={() => setSection('students')}
            className={cn(
              'inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              section === 'students'
                ? 'bg-ink-900 text-white shadow-sm'
                : 'text-ink-500 hover:bg-cream-100 hover:text-ink-900',
            )}
          >
            <GraduationCap className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            Student verification
            <span
              className={cn(
                'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold tabular-nums',
                section === 'students'
                  ? 'bg-saffron-400 text-ink-950'
                  : 'bg-saffron-100 text-saffron-800',
              )}
            >
              {loading ? '…' : counts.pending}
            </span>
          </button>
        </div>
        <p className="text-xs font-medium text-ink-400">
          {section === 'content'
            ? 'Approve or reject new posts before students can see them.'
            : 'Verify Student IDs so students can reply on the Wanted Board.'}
        </p>
      </div>

      {section === 'content' ? (
        <AdminContentApprovals
          adminProfile={adminProfile}
          onPendingChange={setContentPending}
        />
      ) : loading ? (
        <div className="mt-5 space-y-5 sm:mt-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-card"
              >
                <Skeleton className="h-11 w-11 shrink-0 rounded-2xl" />
                <div className="space-y-2">
                  <Skeleton className="h-6 w-10" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
          <AdminListSkeleton count={4} />
        </div>
      ) : error ? (
        <div className="mt-5 sm:mt-6">
          <ErrorState
            title="The verification queue could not load"
            description={error}
            onRetry={() => loadProfiles()}
            retryLabel="Reload queue"
          />
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 lg:grid-cols-4">
            {statCards.map((card) => {
              const CardIcon = card.icon;
              const selected = tab === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setTab(card.id)}
                  aria-pressed={selected}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border bg-white p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                    selected
                      ? 'border-brand-300 ring-2 ring-brand-100'
                      : 'border-ink-100',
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

          {/* Tabs */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter students by verification status"
              className="inline-flex max-w-full overflow-x-auto rounded-2xl border border-ink-100 bg-white p-1 shadow-card"
            >
              {TABS.map((item) => {
                const selected = tab === item.id;
                const count =
                  item.id === 'all'
                    ? counts.total
                    : counts[item.id] ?? 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setTab(item.id)}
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

            <p className="text-xs font-medium text-ink-400">
              Showing <span className="font-extrabold text-ink-700">{visibleProfiles.length}</span>{' '}
              {tab === 'all'
                ? 'student'
                : tab === 'approved'
                  ? 'verified student'
                  : tab === 'pending'
                    ? 'pending upload'
                    : 'rejected upload'}
              {visibleProfiles.length === 1 ? '' : 's'}
            </p>
          </div>

          {signError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4"
            >
              <LockKeyhole
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                strokeWidth={2.1}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-rose-800">
                  Student ID previews could not be unlocked
                </p>
                <p className="mt-0.5 text-[11px] leading-5 text-rose-700/80">
                  {signError} Tap Refresh queue to try again — Approve and Reject still work
                  without a preview.
                </p>
              </div>
            </div>
          ) : null}

          {/* Queue */}
          <div className="mt-4">
            {visibleProfiles.length === 0 ? (
              <EmptyState
                icon={emptyCopy.icon}
                title={emptyCopy.title}
                description={emptyCopy.description}
                tone={emptyCopy.tone || 'brand'}
              />
            ) : (
              <div className="space-y-3">
                {visibleProfiles.map((student) => (
                  <StudentCard
                    key={student.id}
                    student={student}
                    signedUrl={
                      student.id_card_path ? signedUrls[student.id_card_path] || null : null
                    }
                    currentAdminId={adminProfile?.id}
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

      {section === 'students' && rejectTarget ? (
        <RejectDialog
          student={rejectTarget}
          onClose={closeRejectDialog}
          onConfirm={handleRejectConfirm}
        />
      ) : null}
    </div>
  );
}
