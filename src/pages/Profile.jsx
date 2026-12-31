import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  ExternalLink,
  FileText,
  LibraryBig,
  LockKeyhole,
  LogOut,
  Mail,
  Megaphone,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  UploadCloud,
  UserRound,
  XCircle,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import ListingCard from '../components/ListingCard';
import { Spinner } from '../components/Loader';
import ReviewSection from '../components/ReviewSection';
import { ProfileSkeleton, Skeleton } from '../components/Skeletons';
import StarRating from '../components/StarRating';
import TopContributorBadge from '../components/TopContributorBadge';
import VerifiedBadge from '../components/VerifiedBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getCategoryMeta, getResourceTypeMeta } from '../lib/categoryMeta';
import {
  ALLOWED_IMAGE_TYPES,
  CONTRIBUTOR_POINTS_PER_UPLOAD,
  ID_CARD_BUCKET,
  LISTING_IMAGE_BUCKET,
  MAX_IMAGE_BYTES,
  RESOURCE_BUCKET,
  SEMESTERS,
  TOP_CONTRIBUTOR_THRESHOLD,
  UNIVERSITIES,
  UNIVERSITY_NAMES,
} from '../lib/constants';
import {
  cn,
  formatFullDate,
  formatPakInput,
  formatPKR,
  formatRelativeTime,
  getContributorPoints,
  getErrorMessage,
  getFirstName,
  getModerationMeta,
  getModerationStatus,
  isValidPakMobile,
  pointsToNextBadge,
  semesterLabel,
  storagePathFromPublicUrl,
  toCanonicalPakPhone,
} from '../lib/helpers';
import {
  btnPrimary,
  btnSecondary,
  cardClass,
  errorTextClass,
  helpClass,
  inputClass,
  inputErrorClass,
  labelClass,
  selectClass,
} from '../lib/styles';
import { supabase } from '../lib/supabase';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const OWN_LISTING_FIELDS =
  'id, user_id, title, category, university, price, image_url, rate_type, status, moderation_status, moderation_note, moderated_at, created_at';
const OWN_REQUEST_FIELDS =
  'id, user_id, title, category, university, budget, image_url, rate_type, request_kind, status, moderation_status, moderation_note, moderated_at, created_at';
const PUBLIC_LISTING_FIELDS =
  'id, user_id, title, category, university, price, image_url, rate_type, offers_free_demo, status, created_at';
const RESOURCE_FIELDS =
  'id, title, description, university, department, semester, course_name, resource_type, file_or_link_url, is_external_link, downloads_count, uploaded_by, moderation_status, moderation_note, moderated_at, created_at';
const OWN_RESOURCE_FIELDS = RESOURCE_FIELDS;
const PUBLIC_RESOURCE_FIELDS = RESOURCE_FIELDS;
// Deliberately excludes email, WhatsApp, Student ID path and admin flags.
const PUBLIC_PROFILE_FIELDS =
  'id, full_name, university, department, semester, is_verified, rating_average, rating_count, contributor_points, created_at';

const VERIFICATION_META = {
  none: {
    icon: ShieldCheck,
    title: 'Not verified yet',
    label: 'Unverified',
    panel: 'border-ink-100 bg-cream-100/70',
    iconWrap: 'bg-white text-ink-600 ring-ink-200',
    pill: 'bg-ink-100 text-ink-600',
  },
  pending: {
    icon: Clock3,
    title: 'Student ID under review',
    label: 'Pending',
    panel: 'border-saffron-200/80 bg-saffron-50',
    iconWrap: 'bg-white text-saffron-700 ring-saffron-200',
    pill: 'bg-saffron-100 text-saffron-800',
  },
  approved: {
    icon: BadgeCheck,
    title: 'You are a Verified Student',
    label: 'Approved',
    panel: 'border-brand-200/80 bg-brand-50',
    iconWrap: 'bg-white text-brand-700 ring-brand-200',
    pill: 'bg-brand-100 text-brand-800',
  },
  rejected: {
    icon: XCircle,
    title: 'Verification needs another try',
    label: 'Rejected',
    panel: 'border-rose-200/80 bg-rose-50',
    iconWrap: 'bg-white text-rose-600 ring-rose-200',
    pill: 'bg-rose-100 text-rose-700',
  },
};

function makeStorageFileName(ext) {
  let token = '';
  try {
    token = crypto.randomUUID();
  } catch {
    token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
  return `${token}.${ext}`;
}

function removeStoredFile(bucket, path) {
  if (!path) return;
  Promise.resolve(supabase.storage.from(bucket).remove([path])).catch(() => {});
}

function extensionFor(file) {
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  return 'jpg';
}

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className={errorTextClass} role="alert">
      {message}
    </p>
  );
}

/* ------------------------------- Hero ------------------------------------ */

function ProfileHero({ student, isOwn, stats = [] }) {
  const ratingAverage = Number(student?.rating_average || 0);
  const ratingCount = Number(student?.rating_count || 0);
  const metaParts = [student?.department, student?.semester].filter(Boolean);

  return (
    <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 p-5 text-white shadow-[0_24px_60px_-30px_rgba(9,35,26,0.65)] sm:p-7 lg:p-8">
      <div
        className="absolute inset-0 -z-10 opacity-[0.14]"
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
        className="absolute -bottom-32 -left-20 -z-10 h-72 w-72 rounded-full bg-emerald-300/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
        <Avatar name={student?.full_name} seed={student?.id} size="xl" />

        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-saffron-200">
            {isOwn ? 'Your student profile' : 'Student profile'}
          </p>
          <h1 className="mt-1.5 break-words text-[1.75rem] font-extrabold leading-[1.1] tracking-[-0.035em] sm:text-[2.1rem]">
            {student?.full_name || 'CampusBazaar student'}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <VerifiedBadge verified={student?.is_verified} showUnverified />
            <TopContributorBadge contributorPoints={student?.contributor_points} />
            <span className="inline-flex items-center rounded-lg bg-white px-2.5 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] text-brand-800">
              {student?.university || 'Other'}
            </span>
            {student?.university ? (
              <span className="hidden text-[11px] font-medium text-white/55 sm:inline">
                {UNIVERSITY_NAMES[student.university] || student.university}
              </span>
            ) : null}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/70">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
              <span className="font-semibold">
                {metaParts.length > 0 ? metaParts.join(' · ') : 'Karachi student'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
              Member since {formatFullDate(student?.created_at) || 'recently'}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <StarRating value={ratingAverage} size="md" />
            <span className="text-xs font-extrabold text-white">
              {ratingCount > 0 ? ratingAverage.toFixed(1) : 'New'}
            </span>
            <span className="text-[11px] font-medium text-white/55">
              {ratingCount > 0
                ? `from ${ratingCount} student review${ratingCount === 1 ? '' : 's'}`
                : 'no reviews yet'}
            </span>
          </div>
        </div>
      </div>

      {stats.length > 0 ? (
        <div
          className={cn(
            'mt-6 grid max-w-xl gap-2.5',
            stats.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'max-w-lg grid-cols-3',
          )}
        >
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/10 bg-white/[0.08] px-3.5 py-3 backdrop-blur-sm"
            >
              <p className="text-lg font-extrabold leading-none tracking-tight">{stat.value}</p>
              <p className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white/50">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/* --------------------------- Verification -------------------------------- */

function VerificationCard({ profile }) {
  const { user, refreshProfile } = useAuth();
  const toast = useToast();
  const [idFile, setIdFile] = useState(null);
  const [idPreview, setIdPreview] = useState('');
  const [idError, setIdError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!idFile) {
      setIdPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(idFile);
    setIdPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [idFile]);

  const status = profile?.verification_status || 'none';
  const method = profile?.verification_method || 'none';
  const isEdu = method === 'edu_email';
  const emailIsEdu = /\.edu\.pk$/i.test(profile?.email || '');
  const verified = Boolean(profile?.is_verified);
  const meta = VERIFICATION_META[status] || VERIFICATION_META.none;
  const StatusIcon = meta.icon;
  const canSubmitId = !verified && status !== 'approved' && !isEdu;

  const acceptIdFile = (file) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      const message = 'Use a JPG, PNG or WebP photo of your Student ID.';
      setIdError(message);
      toast.error('Unsupported file format', message);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      const message = 'The Student ID photo must be smaller than 5 MB.';
      setIdError(message);
      toast.error('Photo is too large', message);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setIdFile(file);
    setIdError('');
  };

  const handleFileChange = (event) => {
    acceptIdFile(event.target.files?.[0]);
  };

  const removeSelectedFile = () => {
    setIdFile(null);
    setIdError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!idFile) {
      setIdError('Choose a photo of your Student ID first.');
      return;
    }

    setSubmitting(true);
    setIdError('');
    let uploadedPath = null;

    try {
      const path = `${user.id}/${makeStorageFileName(extensionFor(idFile))}`;
      const { error: uploadError } = await supabase.storage
        .from(ID_CARD_BUCKET)
        .upload(path, idFile, {
          cacheControl: '3600',
          upsert: false,
          contentType: idFile.type,
        });
      if (uploadError) throw uploadError;
      uploadedPath = path;

      const { error: rpcError } = await supabase.rpc('submit_student_id', {
        p_storage_path: path,
      });
      if (rpcError) throw rpcError;

      const previousPath =
        profile?.id_card_path && profile.id_card_path !== path ? profile.id_card_path : null;
      await refreshProfile();
      if (previousPath) removeStoredFile(ID_CARD_BUCKET, previousPath);

      setIdFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      toast.success(
        'Student ID submitted',
        'An admin will review it shortly — your Verified Student badge unlocks once approved.',
      );
    } catch (error) {
      console.error('Student ID submission failed:', error);
      if (uploadedPath) removeStoredFile(ID_CARD_BUCKET, uploadedPath);
      const message = getErrorMessage(
        error,
        'Could not submit your Student ID. Please try again.',
      );
      setIdError(message);
      toast.error('Could not submit your Student ID', message);
    } finally {
      setSubmitting(false);
    }
  };

  let description = null;
  if (status === 'approved') {
    description = isEdu ? (
      <>
        Your <span className="font-bold text-ink-800">.edu.pk</span> university email verified
        this account automatically. Your Verified Student badge is active on your profile and
        every post you share.
      </>
    ) : (
      <>
        Your Student ID was reviewed and approved by a CampusBazaar admin. Your Verified
        Student badge is active on your profile and every post you share.
      </>
    );
  } else if (status === 'pending') {
    description = (
      <>
        Your Student ID has been submitted and is waiting for an admin to review it. You can
        still browse and post while it’s pending, but replying to Wanted Board requests unlocks
        once you’re approved.
      </>
    );
  } else if (status === 'rejected') {
    description = (
      <>
        An admin couldn’t verify your last Student ID upload. Check the reason below, then
        submit a clearer photo to try again.
      </>
    );
  } else if (emailIsEdu) {
    description = (
      <>
        You signed up with a <span className="font-bold text-ink-800">.edu.pk</span> email, so
        verification should be automatic. If your badge is missing, submit a Student ID photo
        below and an admin will sort it out.
      </>
    );
  } else {
    description = (
      <>
        You signed up with a personal email, so your profile isn’t verified yet. Add your
        Student ID below to unlock the Verified Student badge and WhatsApp replies on the
        Wanted Board.
      </>
    );
  }

  return (
    <section
      id="verification"
      aria-labelledby="verification-heading"
      className={cn(cardClass, 'scroll-mt-24 overflow-hidden')}
    >
      <div className="flex items-center gap-3 border-b border-ink-50 p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <ShieldCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
            Trust & safety
          </p>
          <h2
            id="verification-heading"
            className="mt-0.5 text-base font-extrabold tracking-tight text-ink-900"
          >
            Student verification
          </h2>
        </div>
      </div>

      <div className="p-5">
        <div className={cn('rounded-2xl border p-4', meta.panel)}>
          <div className="flex items-start gap-3">
            <span
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset',
                meta.iconWrap,
              )}
            >
              <StatusIcon className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-extrabold text-ink-900">{meta.title}</p>
                <span
                  className={cn(
                    'rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em]',
                    meta.pill,
                  )}
                >
                  {meta.label}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-ink-600">{description}</p>
              {status === 'approved' && profile?.verified_at ? (
                <p className="mt-1.5 text-[11px] font-semibold text-brand-700">
                  Verified on {formatFullDate(profile.verified_at)}
                </p>
              ) : null}
              {status === 'rejected' ? (
                <div className="mt-2.5 rounded-xl bg-white/80 px-3 py-2.5 ring-1 ring-inset ring-rose-100">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-rose-500">
                    Admin’s reason
                  </p>
                  <p className="mt-1 text-xs font-semibold leading-5 text-rose-800">
                    {profile?.verification_rejection_reason ||
                      'The uploaded Student ID could not be verified.'}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {!verified ? (
          <ul className="mt-4 space-y-2 rounded-2xl bg-cream-100/70 p-3.5 text-xs leading-5 text-ink-600">
            <li className="flex items-start gap-2.5">
              <BadgeCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <span>
                <span className="font-bold text-ink-800">Verified Student badge</span> on your
                profile, listings and requests.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <MessageCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <span>
                <span className="font-bold text-ink-800">Reply to Wanted Board requests</span>{' '}
                with one-tap WhatsApp messages.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Star
                className="mt-0.5 h-4 w-4 shrink-0 text-saffron-500"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <span>
                <span className="font-bold text-ink-800">More trust on campus</span> when
                classmates check who they’re meeting.
              </span>
            </li>
          </ul>
        ) : null}

        {canSubmitId ? (
          <form onSubmit={handleSubmit} className="mt-4" noValidate>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-ink-800">
                {status === 'none' ? 'Upload your Student ID' : 'Submit a new Student ID'}
              </p>
              <span className="text-[10px] font-bold uppercase tracking-wide text-ink-400">
                JPG, PNG or WebP · max 5 MB
              </span>
            </div>

            <input
              ref={fileInputRef}
              id="student-id-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={submitting}
              className="sr-only"
            />

            {idPreview ? (
              <div className="mt-2.5 overflow-hidden rounded-2xl border border-ink-100 bg-cream-50">
                <div className="flex max-h-60 items-center justify-center overflow-hidden bg-ink-950/90">
                  <img
                    src={idPreview}
                    alt="Selected Student ID preview"
                    className="max-h-60 w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-ink-800">
                      {idFile?.name || 'Student ID photo'}
                    </p>
                    <p className="text-[11px] text-ink-400">
                      {formatFileSize(idFile?.size)} · ready to submit
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="student-id-file"
                      className={cn(
                        btnSecondary,
                        'min-h-[36px] cursor-pointer px-3 py-1.5 text-xs',
                      )}
                    >
                      Change
                    </label>
                    <button
                      type="button"
                      onClick={removeSelectedFile}
                      disabled={submitting}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <label
                htmlFor="student-id-file"
                className={cn(
                  'mt-2.5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2',
                  idError
                    ? 'border-rose-300 bg-rose-50/50 hover:border-rose-400'
                    : 'border-ink-200 bg-cream-50/70 hover:border-brand-300 hover:bg-brand-50/40',
                )}
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-sm ring-1 ring-ink-100">
                  <UploadCloud className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="mt-2.5 text-sm font-extrabold text-ink-800">
                  Tap to upload your Student ID
                </span>
                <span className="mt-1 text-[11px] leading-5 text-ink-400">
                  Make sure your name, university and photo are readable.
                </span>
              </label>
            )}

            <FieldError id="student-id-error" message={idError} />

            <button
              type="submit"
              disabled={submitting || !idFile}
              className={cn(btnPrimary, 'mt-3 w-full')}
            >
              {submitting ? (
                <Spinner />
              ) : (
                <UploadCloud className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              )}
              {submitting
                ? 'Submitting for review…'
                : status === 'pending'
                  ? 'Submit replacement ID'
                  : 'Submit Student ID for review'}
            </button>
          </form>
        ) : null}

        <p className="mt-3.5 flex items-start gap-1.5 text-[11px] leading-5 text-ink-400">
          <LockKeyhole
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            strokeWidth={2.1}
            aria-hidden="true"
          />
          {isEdu && status === 'approved'
            ? 'University email accounts are verified automatically — no Student ID is needed.'
            : 'Your Student ID is stored privately. Only you and CampusBazaar admins can view it, and it never appears on your public profile.'}
        </p>
      </div>
    </section>
  );
}

/* --------------------------- Edit profile -------------------------------- */

const EDIT_FIELD_IDS = {
  fullName: 'edit-full-name',
  university: 'edit-university',
  department: 'edit-department',
  semester: 'edit-semester',
  whatsapp: 'edit-whatsapp',
};

function EditProfileCard({ profile }) {
  const { user, refreshProfile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    fullName: profile?.full_name || '',
    university: profile?.university || '',
    department: profile?.department || '',
    semester: profile?.semester || '',
    whatsapp: formatPakInput(profile?.whatsapp || ''),
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const updateField = (field) => (event) => {
    const raw = event.target.value;
    setForm((current) => ({
      ...current,
      [field]: field === 'whatsapp' ? formatPakInput(raw) : raw,
    }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const resetForm = () => {
    setForm({
      fullName: profile?.full_name || '',
      university: profile?.university || '',
      department: profile?.department || '',
      semester: profile?.semester || '',
      whatsapp: formatPakInput(profile?.whatsapp || ''),
    });
    setErrors({});
  };

  const validate = () => {
    const nextErrors = {};
    if (form.fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.';
    if (!UNIVERSITIES.includes(form.university)) nextErrors.university = 'Choose your university.';
    if (form.department.trim().length < 2) {
      nextErrors.department = 'Enter your department or faculty.';
    }
    if (!SEMESTERS.includes(form.semester)) nextErrors.semester = 'Choose your semester.';
    if (!isValidPakMobile(form.whatsapp)) {
      nextErrors.whatsapp = 'Enter a valid Pakistani mobile number, e.g. 300 1234567.';
    }
    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstKey = Object.keys(nextErrors)[0];
      toast.error('Could not save changes', nextErrors[firstKey]);
      const element = document.getElementById(EDIT_FIELD_IDS[firstKey]);
      element?.focus();
      return;
    }

    const payload = {
      full_name: form.fullName.trim(),
      university: form.university,
      department: form.department.trim(),
      semester: form.semester,
      whatsapp: toCanonicalPakPhone(form.whatsapp),
    };

    setSaving(true);
    setErrors({});
    try {
      const { error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', user.id)
        .select('id')
        .single();
      if (error) throw error;

      await refreshProfile();
      setForm({
        fullName: payload.full_name,
        university: payload.university,
        department: payload.department,
        semester: payload.semester,
        whatsapp: formatPakInput(payload.whatsapp),
      });
      toast.success('Profile updated', 'Your classmates will see the new details right away.');
    } catch (error) {
      console.error('Profile update failed:', error);
      toast.error('Could not save changes', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="edit-profile"
      aria-labelledby="edit-profile-heading"
      className={cn(cardClass, 'scroll-mt-24 overflow-hidden')}
    >
      <div className="flex items-center gap-3 border-b border-ink-50 p-5 sm:p-6">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <UserRound className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
            About you
          </p>
          <h2
            id="edit-profile-heading"
            className="mt-0.5 text-base font-extrabold tracking-tight text-ink-900"
          >
            Edit profile details
          </h2>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="edit-full-name" className={labelClass}>
              Full name
            </label>
            <input
              id="edit-full-name"
              type="text"
              autoComplete="name"
              value={form.fullName}
              onChange={updateField('fullName')}
              disabled={saving}
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? 'edit-full-name-error' : undefined}
              className={cn(inputClass, errors.fullName && inputErrorClass)}
            />
            <FieldError id="edit-full-name-error" message={errors.fullName} />
          </div>

          <div>
            <label htmlFor="edit-university" className={labelClass}>
              University
            </label>
            <div className="relative">
              <Building2
                className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-ink-400"
                strokeWidth={2}
                aria-hidden="true"
              />
              <select
                id="edit-university"
                value={form.university}
                onChange={updateField('university')}
                disabled={saving}
                aria-invalid={Boolean(errors.university)}
                aria-describedby={errors.university ? 'edit-university-error' : undefined}
                className={cn(
                  selectClass,
                  'pl-10',
                  !form.university && 'text-ink-400',
                  errors.university && inputErrorClass,
                )}
              >
                <option value="" disabled>
                  Select your university
                </option>
                {UNIVERSITIES.map((university) => (
                  <option key={university} value={university}>
                    {university === 'Other' ? 'Other university / institute' : university}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                strokeWidth={2.2}
                aria-hidden="true"
              />
            </div>
            <FieldError id="edit-university-error" message={errors.university} />
          </div>

          <div>
            <label htmlFor="edit-semester" className={labelClass}>
              Semester
            </label>
            <div className="relative">
              <select
                id="edit-semester"
                value={form.semester}
                onChange={updateField('semester')}
                disabled={saving}
                aria-invalid={Boolean(errors.semester)}
                aria-describedby={errors.semester ? 'edit-semester-error' : undefined}
                className={cn(
                  selectClass,
                  !form.semester && 'text-ink-400',
                  errors.semester && inputErrorClass,
                )}
              >
                <option value="" disabled>
                  Select semester
                </option>
                {SEMESTERS.map((semester) => (
                  <option key={semester} value={semester}>
                    {semester}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                strokeWidth={2.2}
                aria-hidden="true"
              />
            </div>
            <FieldError id="edit-semester-error" message={errors.semester} />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="edit-department" className={labelClass}>
              Department / faculty
            </label>
            <input
              id="edit-department"
              type="text"
              value={form.department}
              onChange={updateField('department')}
              disabled={saving}
              aria-invalid={Boolean(errors.department)}
              aria-describedby={errors.department ? 'edit-department-error' : undefined}
              className={cn(inputClass, errors.department && inputErrorClass)}
            />
            <FieldError id="edit-department-error" message={errors.department} />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="edit-whatsapp" className={labelClass}>
              WhatsApp number
            </label>
            <div
              className={cn(
                'flex items-stretch overflow-hidden rounded-xl border border-ink-200 bg-white shadow-sm transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10',
                errors.whatsapp &&
                  'border-rose-300 focus-within:border-rose-500 focus-within:ring-rose-500/10',
              )}
            >
              <span className="flex select-none items-center gap-1.5 border-r border-ink-100 bg-cream-100 px-3.5 text-sm font-extrabold text-ink-700">
                <Phone className="h-4 w-4 text-ink-400" aria-hidden="true" />
                +92
              </span>
              <input
                id="edit-whatsapp"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="300 1234567"
                value={form.whatsapp}
                onChange={updateField('whatsapp')}
                disabled={saving}
                maxLength={12}
                aria-invalid={Boolean(errors.whatsapp)}
                aria-describedby={
                  errors.whatsapp ? 'edit-whatsapp-error' : 'edit-whatsapp-help'
                }
                className="min-w-0 flex-1 border-0 bg-transparent px-3.5 py-2.5 text-sm font-semibold tracking-wide text-ink-900 placeholder:font-medium placeholder:text-ink-400 focus:outline-none focus:ring-0 disabled:bg-ink-50"
              />
            </div>
            <FieldError id="edit-whatsapp-error" message={errors.whatsapp} />
            {!errors.whatsapp ? (
              <p id="edit-whatsapp-help" className={helpClass}>
                Shown to signed-in students when they tap contact on one of your posts.
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2.5 border-t border-ink-50 pt-5 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={resetForm}
            disabled={saving}
            className={cn(btnSecondary, 'sm:w-auto')}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset
          </button>
          <button type="submit" disabled={saving} className={cn(btnPrimary, 'sm:w-auto')}>
            {saving ? (
              <Spinner />
            ) : (
              <CheckCircle2 className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            )}
            {saving ? 'Saving changes…' : 'Save changes'}
          </button>
        </div>
      </form>
    </section>
  );
}

/* --------------------------- Resource rows -------------------------------- */

function buildResourceOpenUrl(resource) {
  let url = resource?.file_or_link_url || '';
  if (!url) return '';
  if (!resource.is_external_link) {
    const filename =
      String(resource.title || 'study-resource')
        .trim()
        .replace(/[^\w-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'study-resource';
    url = `${url}${url.includes('?') ? '&' : '?'}download=${encodeURIComponent(
      `${filename}.pdf`,
    )}`;
  }
  return /^https?:\/\//i.test(url) ? url : '';
}

/** Opens the file/link and returns the new download count (if the RPC answered). */
async function openStudyResource(resource) {
  const url = buildResourceOpenUrl(resource);
  if (url) window.open(url, '_blank', 'noopener,noreferrer');

  const { data, error } = await supabase.rpc('increment_resource_downloads', {
    p_resource_id: resource.id,
  });
  if (error) {
    console.error('Download counter failed:', error);
    return null;
  }
  return typeof data === 'number' ? data : null;
}

function ResourceListItem({
  resource,
  onOpen,
  onDelete,
  busy = false,
  anyAction = false,
  deleteLabel = 'resource',
}) {
  const meta = getResourceTypeMeta(resource.resource_type);
  const TypeIcon = meta.icon;
  const [opening, setOpening] = useState(false);
  const moderationStatus = getModerationStatus(resource);
  const moderationMeta = getModerationMeta(resource);
  const isApproved = moderationStatus === 'approved';

  const handleOpen = async () => {
    if (opening || !isApproved) return;
    setOpening(true);
    try {
      await onOpen?.(resource);
    } finally {
      setOpening(false);
    }
  };

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cn(
            'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm',
            meta.art,
          )}
          aria-hidden="true"
        >
          <TypeIcon className="relative h-[18px] w-[18px]" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <Link
            to="/vault"
            className="line-clamp-2 rounded-sm text-sm font-extrabold leading-snug tracking-[-0.01em] text-ink-900 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {resource.title}
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
            {!isApproved ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset',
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
            <span
              className={cn(
                'inline-flex items-center rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset',
                meta.chip,
              )}
            >
              {resource.resource_type}
            </span>
            <span className="font-bold text-ink-700">{resource.course_name}</span>
            <span className="font-semibold text-ink-500">
              {resource.university} · {semesterLabel(resource.semester)}
            </span>
            <span className="font-semibold text-ink-500">
              {Number(resource.downloads_count || 0)} download
              {Number(resource.downloads_count) === 1 ? '' : 's'}
            </span>
            <span className="font-bold text-brand-700">100% Free</span>
            <span className="text-ink-400">{formatRelativeTime(resource.created_at)}</span>
          </div>
          {!isApproved ? (
            <p
              className={cn(
                'mt-1.5 text-[11px] leading-5',
                moderationStatus === 'rejected' ? 'text-rose-700' : 'text-ink-500',
              )}
            >
              {moderationStatus === 'rejected' ? (
                <>
                  <span className="font-extrabold">Admin note:</span>{' '}
                  {resource.moderation_note ||
                    'This resource was not approved. Delete it and submit a new one with the changes.'}
                </>
              ) : (
                'Only you and admins can see this until it is approved.'
              )}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-[3.25rem] sm:justify-end sm:pl-0">
        {isApproved ? (
          <button
            type="button"
            onClick={handleOpen}
            disabled={opening || anyAction}
            className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {opening ? (
              <Spinner className="h-3.5 w-3.5" />
            ) : resource.is_external_link ? (
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Open / Download
          </button>
        ) : (
          <span className="inline-flex min-h-[36px] items-center rounded-lg bg-cream-100 px-2.5 py-1.5 text-[11px] font-bold text-ink-500">
            {moderationStatus === 'rejected' ? 'Not approved' : 'Awaiting approval'}
          </span>
        )}

        {onDelete ? (
          <button
            type="button"
            onClick={() => onDelete(resource)}
            disabled={anyAction}
            aria-label={`Delete ${deleteLabel}: ${resource.title}`}
            title={`Delete ${deleteLabel}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/* ----------------------------- My posts ---------------------------------- */

function MyPostsCard({
  posts,
  loading,
  error,
  activeTab,
  onTabChange,
  postAction,
  onToggleStatus,
  onDeleteRequest,
  onOpenResource,
  onRetry,
}) {
  const isListingTab = activeTab === 'listings';
  const isRequestTab = activeTab === 'requests';
  const isResourceTab = activeTab === 'resources';
  const items = isListingTab
    ? posts.listings
    : isRequestTab
      ? posts.requests
      : posts.resources;
  const tabs = [
    { id: 'listings', label: 'Listings', count: posts.listings.length, icon: ShoppingBag },
    { id: 'requests', label: 'Requests', count: posts.requests.length, icon: Megaphone },
    { id: 'resources', label: 'Resources', count: posts.resources.length, icon: LibraryBig },
  ];

  return (
    <section aria-labelledby="my-posts-heading" className={cn(cardClass, 'overflow-hidden')}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-50 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <FileText className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
              Your activity
            </p>
            <h2
              id="my-posts-heading"
              className="mt-0.5 text-base font-extrabold tracking-tight text-ink-900"
            >
              My posts
            </h2>
          </div>
        </div>
        <Link
          to="/create"
          className={cn(btnSecondary, 'min-h-[38px] px-3 py-1.5 text-xs')}
        >
          <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
          New post
        </Link>
      </div>

      <div className="p-5 sm:p-6">
        <div
          role="tablist"
          aria-label="Your listings, requests and resources"
          className="inline-flex rounded-2xl bg-cream-100 p-1"
        >
          {tabs.map((tab) => {
            const TabIcon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onTabChange(tab.id)}
                className={cn(
                  'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                  selected
                    ? 'bg-white text-ink-900 shadow-sm'
                    : 'text-ink-500 hover:text-ink-800',
                )}
              >
                <TabIcon className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                {tab.label}
                <span
                  className={cn(
                    'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold tabular-nums',
                    selected ? 'bg-brand-50 text-brand-700' : 'bg-white text-ink-500',
                  )}
                >
                  {loading ? '…' : tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          {loading ? (
            <div className="divide-y divide-ink-50">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-52 max-w-full" />
                      <Skeleton className="h-3 w-36" />
                    </div>
                  </div>
                  <Skeleton className="h-9 w-44 rounded-xl" />
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState
              title="Could not load your posts"
              description={error}
              onRetry={onRetry}
              retryLabel="Reload my posts"
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={isListingTab ? ShoppingBag : isRequestTab ? Megaphone : LibraryBig}
              title={
                isListingTab
                  ? 'No listings yet'
                  : isRequestTab
                    ? 'No requests yet'
                    : 'No resources shared yet'
              }
              description={
                isListingTab
                  ? 'Have a textbook, lab kit or campus service to offer? Put it on the Marketplace and let your campus find it.'
                  : isRequestTab
                    ? 'Looking for a tutor or a hard-to-find item? Post it on the Wanted Board and let verified students reach out to you.'
                    : `Share notes, past papers, slides or lab manuals in the Study Vault — every approved upload earns +${CONTRIBUTOR_POINTS_PER_UPLOAD} Contributor Karma.`
              }
              action={
                <Link
                  to={
                    isListingTab
                      ? '/create'
                      : isRequestTab
                        ? '/create?type=request'
                        : '/create?type=resource'
                  }
                  className={btnPrimary}
                >
                  {isListingTab ? (
                    <ShoppingBag className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  ) : isRequestTab ? (
                    <Megaphone className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <UploadCloud className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  )}
                  {isListingTab
                    ? 'Post a listing'
                    : isRequestTab
                      ? 'Post a request'
                      : 'Share a free resource'}
                </Link>
              }
              className="py-9 sm:py-10"
            />
          ) : isResourceTab ? (
            <ul className="divide-y divide-ink-50">
              {items.map((resource) => (
                <ResourceListItem
                  key={resource.id}
                  resource={resource}
                  onOpen={onOpenResource}
                  onDelete={(item) => onDeleteRequest('resources', item)}
                  busy={
                    postAction?.key === `resources:${resource.id}` &&
                    postAction?.action === 'delete'
                  }
                  anyAction={Boolean(postAction)}
                />
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-ink-50">
              {items.map((post) => {
                const isListing = isListingTab;
                const isClosed = isListing
                  ? post.status === 'sold'
                  : post.status === 'fulfilled';
                const moderationStatus = getModerationStatus(post);
                const moderationMeta = getModerationMeta(post);
                const isApproved = moderationStatus === 'approved';
                const meta = getCategoryMeta(post.category);
                const CategoryIcon = meta.icon;
                const key = `${activeTab}:${post.id}`;
                const busy = postAction?.key === key;
                const anyAction = Boolean(postAction);
                const detailPath = isListing
                  ? `/listings/${post.id}`
                  : `/requests/${post.id}`;
                const amount = Number(isListing ? post.price : post.budget);
                const isFreeNote = !isListing && post.request_kind === 'free_note';

                return (
                  <li
                    key={post.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={cn(
                          'relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br text-white shadow-sm',
                          meta.art,
                        )}
                        aria-hidden="true"
                      >
                        <CategoryIcon className="relative h-[18px] w-[18px]" strokeWidth={2} />
                      </span>
                      <div className="min-w-0">
                        <Link
                          to={detailPath}
                          className="line-clamp-2 rounded-sm text-sm font-extrabold leading-snug tracking-[-0.01em] text-ink-900 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        >
                          {post.title}
                        </Link>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
                          {!isApproved ? (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset',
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
                                'rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset',
                                isClosed
                                  ? 'bg-ink-100 text-ink-600 ring-ink-200'
                                  : isListing
                                    ? 'bg-brand-50 text-brand-700 ring-brand-200/80'
                                    : 'bg-saffron-50 text-saffron-800 ring-saffron-200/80',
                              )}
                            >
                              {isClosed
                                ? isListing
                                  ? 'Sold'
                                  : 'Fulfilled'
                                : isListing
                                  ? 'Active'
                                  : 'Open'}
                            </span>
                          )}
                          <span
                            className={cn(
                              'font-bold',
                              isFreeNote ? 'text-brand-700' : 'text-ink-700',
                            )}
                          >
                            {isFreeNote ? 'Free Note Request' : formatPKR(amount)}
                          </span>
                          <span className="font-semibold text-ink-500">{post.university}</span>
                          <span className="text-ink-400">
                            {formatRelativeTime(post.created_at)}
                          </span>
                        </div>
                        {!isApproved ? (
                          <p
                            className={cn(
                              'mt-1.5 text-[11px] leading-5',
                              moderationStatus === 'rejected' ? 'text-rose-700' : 'text-ink-500',
                            )}
                          >
                            {moderationStatus === 'rejected' ? (
                              <>
                                <span className="font-extrabold">Admin note:</span>{' '}
                                {post.moderation_note ||
                                  'Not approved. Delete it and submit a new one with the changes.'}
                              </>
                            ) : (
                              'Only you and admins can see this until it is approved.'
                            )}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-[3.25rem] sm:justify-end sm:pl-0">
                      <Link
                        to={detailPath}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-ink-600 transition hover:bg-ink-50 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        View
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>

                      {isApproved ? (
                        <button
                          type="button"
                          onClick={() => onToggleStatus(activeTab, post)}
                          disabled={anyAction}
                          className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-bold text-ink-700 transition hover:border-ink-300 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {busy && postAction?.action === 'status' ? (
                            <Spinner className="h-3.5 w-3.5" />
                          ) : isClosed ? (
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {isClosed
                            ? 'Reopen'
                            : isListing
                              ? 'Mark as sold'
                              : 'Mark as fulfilled'}
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => onDeleteRequest(activeTab, post)}
                        disabled={anyAction}
                        aria-label={`Delete ${isListing ? 'listing' : 'request'}: ${post.title}`}
                        title={`Delete ${isListing ? 'listing' : 'request'}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {busy && postAction?.action === 'delete' ? (
                          <Spinner className="h-3.5 w-3.5" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

/* ----------------------------- Account ----------------------------------- */

function AccountCard({ profile }) {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      toast.success('Signed out', 'See you back on campus soon.');
      navigate('/auth', { replace: true });
    } catch (error) {
      toast.error('Could not sign out', getErrorMessage(error));
      setSigningOut(false);
    }
  };

  return (
    <section className={cn(cardClass, 'p-5')}>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <LockKeyhole className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
            Account
          </p>
          <h2 className="mt-0.5 text-base font-extrabold tracking-tight text-ink-900">
            Private details
          </h2>
        </div>
      </div>

      <dl className="mt-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-ink-400">
              Sign-in email
            </dt>
            <dd className="break-all text-xs font-bold text-ink-800">
              {profile?.email || user?.email || '—'}
            </dd>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-ink-400">
              Member since
            </dt>
            <dd className="text-xs font-bold text-ink-800">
              {formatFullDate(profile?.created_at) || '—'}
            </dd>
          </div>
        </div>
      </dl>

      <p className="mt-4 rounded-xl bg-cream-100 px-3 py-2.5 text-[11px] leading-5 text-ink-500">
        Your email is never shown on your public profile. WhatsApp only appears when someone
        taps contact on one of your posts.
      </p>

      {profile?.is_admin ? (
        <Link to="/admin" className={cn(btnSecondary, 'mt-3 w-full')}>
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Open admin panel
        </Link>
      ) : null}

      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className={cn(btnSecondary, 'mt-2 w-full')}
      >
        {signingOut ? (
          <Spinner />
        ) : (
          <LogOut className="h-4 w-4" aria-hidden="true" />
        )}
        {signingOut ? 'Signing out…' : 'Sign out'}
      </button>
    </section>
  );
}

/* ---------------------------- Own profile -------------------------------- */

function OwnProfile() {
  const { user, profile, refreshProfile } = useAuth();
  const toast = useToast();

  const [posts, setPosts] = useState({ listings: [], requests: [], resources: [] });
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState(null);
  const [postTab, setPostTab] = useState('listings');
  const [postAction, setPostAction] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const postsRequestRef = useRef(0);

  const loadPosts = useCallback(
    async ({ silent = false } = {}) => {
      if (!user?.id) return;
      const requestId = postsRequestRef.current + 1;
      postsRequestRef.current = requestId;

      if (!silent) {
        setPostsLoading(true);
        setPostsError(null);
      }

      const [listingsResult, requestsResult, resourcesResult] = await Promise.all([
        supabase
          .from('listings')
          .select(OWN_LISTING_FIELDS)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('requests')
          .select(OWN_REQUEST_FIELDS)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('resources')
          .select(OWN_RESOURCE_FIELDS)
          .eq('uploaded_by', user.id)
          .order('created_at', { ascending: false })
          .limit(100),
      ]);

      if (postsRequestRef.current !== requestId) return;

      const failure = listingsResult.error || requestsResult.error || resourcesResult.error;
      if (failure) {
        console.error('Own posts fetch failed:', failure);
        if (!silent) {
          setPostsError(getErrorMessage(failure, 'Could not load your posts right now.'));
          setPosts({ listings: [], requests: [], resources: [] });
          setPostsLoading(false);
        }
        return;
      }

      setPosts({
        listings: listingsResult.data || [],
        requests: requestsResult.data || [],
        resources: resourcesResult.data || [],
      });
      setPostsError(null);
      setPostsLoading(false);
    },
    [user?.id],
  );

  useEffect(() => {
    loadPosts();
    return () => {
      postsRequestRef.current += 1;
    };
  }, [loadPosts]);

  const handleToggleStatus = async (kind, post) => {
    if (postAction || !post) return;
    if (getModerationStatus(post) !== 'approved') return;
    const isListing = kind === 'listings';
    const table = isListing ? 'listings' : 'requests';
    const nextStatus = isListing
      ? post.status === 'active'
        ? 'sold'
        : 'active'
      : post.status === 'open'
        ? 'fulfilled'
        : 'open';
    const closing = isListing ? nextStatus === 'sold' : nextStatus === 'fulfilled';

    setPostAction({ key: `${kind}:${post.id}`, action: 'status' });
    const { data, error } = await supabase
      .from(table)
      .update({ status: nextStatus })
      .eq('id', post.id)
      .eq('user_id', user.id)
      .select('id, status')
      .single();

    if (error) {
      console.error('Post status update failed:', error);
      toast.error('Could not update your post', getErrorMessage(error));
      setPostAction(null);
      return;
    }

    setPosts((current) => ({
      ...current,
      [kind]: current[kind].map((item) =>
        item.id === post.id ? { ...item, status: data.status } : item,
      ),
    }));
    setPostAction(null);

    if (closing) {
      toast.success(
        isListing ? 'Listing marked as sold' : 'Request marked as fulfilled',
        isListing
          ? 'It’s now hidden from the Marketplace. You can reopen it any time.'
          : 'It’s now hidden from the Wanted Board. You can reopen it any time.',
      );
    } else {
      toast.success(
        isListing ? 'Listing reopened' : 'Request reopened',
        'It’s live on CampusBazaar again.',
      );
    }
  };

  const handleOpenResource = async (resource) => {
    if (!resource) return;
    if (getModerationStatus(resource) !== 'approved') return;
    const downloads = await openStudyResource(resource);
    if (downloads === null) return;
    setPosts((current) => ({
      ...current,
      resources: current.resources.map((item) =>
        item.id === resource.id ? { ...item, downloads_count: downloads } : item,
      ),
    }));
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || postAction) return;
    const { kind, post } = deleteTarget;
    const isListing = kind === 'listings';
    const isResource = kind === 'resources';
    const table = isListing ? 'listings' : isResource ? 'resources' : 'requests';
    const ownerColumn = isResource ? 'uploaded_by' : 'user_id';
    const noun = isListing ? 'listing' : isResource ? 'resource' : 'request';

    setPostAction({ key: `${kind}:${post.id}`, action: 'delete' });
    const { error } = await supabase
      .from(table)
      .delete()
      .eq('id', post.id)
      .eq(ownerColumn, user.id);

    if (error) {
      console.error('Post delete failed:', error);
      toast.error(`Could not delete your ${noun}`, getErrorMessage(error));
      setPostAction(null);
      setDeleteTarget(null);
      return;
    }

    if (isResource) {
      if (!post.is_external_link) {
        const pdfPath = storagePathFromPublicUrl(post.file_or_link_url, RESOURCE_BUCKET);
        if (pdfPath) removeStoredFile(RESOURCE_BUCKET, pdfPath);
      }
      if (refreshProfile) {
        Promise.resolve(refreshProfile()).catch(() => {});
      }
    } else {
      const imagePath = storagePathFromPublicUrl(post.image_url, LISTING_IMAGE_BUCKET);
      if (imagePath) removeStoredFile(LISTING_IMAGE_BUCKET, imagePath);
    }

    setPosts((current) => ({
      ...current,
      [kind]: current[kind].filter((item) => item.id !== post.id),
    }));
    setPostAction(null);
    setDeleteTarget(null);
    toast.success(
      `${noun.charAt(0).toUpperCase()}${noun.slice(1)} deleted`,
      isResource
        ? 'It has been removed from the Study Vault and its Contributor Karma was adjusted.'
        : 'It has been removed from CampusBazaar.',
    );
  };

  const handleReviewChanged = useCallback(() => {
    refreshProfile();
  }, [refreshProfile]);

  const activeListingCount = posts.listings.filter(
    (item) => item.status === 'active' && getModerationStatus(item) === 'approved',
  ).length;
  const openRequestCount = posts.requests.filter(
    (item) => item.status === 'open' && getModerationStatus(item) === 'approved',
  ).length;
  const stats = [
    {
      label: 'Posts',
      value: postsLoading || postsError ? '—' : posts.listings.length + posts.requests.length,
    },
    {
      label: 'Live now',
      value: postsLoading || postsError ? '—' : activeListingCount + openRequestCount,
    },
    {
      label: 'Resources',
      value: postsLoading || postsError ? '—' : posts.resources.length,
    },
    { label: 'Karma', value: getContributorPoints(profile) },
  ];

  const deleteKind = deleteTarget?.kind || 'listings';
  const deleteNoun =
    deleteKind === 'listings' ? 'listing' : deleteKind === 'resources' ? 'resource' : 'request';
  const deleteFileNote =
    deleteKind === 'resources'
      ? deleteTarget?.post?.is_external_link
        ? ''
        : ', along with its uploaded PDF'
      : deleteTarget?.post?.image_url
        ? ', along with its photo'
        : '';
  const deleteBusy =
    Boolean(deleteTarget) &&
    postAction?.action === 'delete' &&
    postAction?.key === `${deleteTarget?.kind}:${deleteTarget?.post?.id}`;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-4 sm:px-6 sm:pt-6 lg:px-8">
      <ProfileHero student={profile} isOwn stats={stats} />

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <EditProfileCard profile={profile} />
        </div>

        <aside className="min-w-0 space-y-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <VerificationCard profile={profile} />
          <AccountCard profile={profile} />
        </aside>

        <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
          <MyPostsCard
            posts={posts}
            loading={postsLoading}
            error={postsError}
            activeTab={postTab}
            onTabChange={setPostTab}
            postAction={postAction}
            onToggleStatus={handleToggleStatus}
            onDeleteRequest={(kind, post) => {
              if (postAction) return;
              setDeleteTarget({ kind, post });
            }}
            onOpenResource={handleOpenResource}
            onRetry={() => loadPosts()}
          />
          <ReviewSection targetUser={profile} onChanged={handleReviewChanged} />
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete this ${deleteNoun}?`}
        description={
          deleteTarget
            ? `“${deleteTarget.post.title}” will be permanently removed from CampusBazaar${deleteFileNote}. This cannot be undone.`
            : ''
        }
        confirmLabel={`Delete ${deleteNoun}`}
        cancelLabel="Keep it"
        tone="danger"
        loading={deleteBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!postAction) setDeleteTarget(null);
        }}
      />
    </div>
  );
}

/* --------------------------- Public profile ------------------------------- */

function PublicProfile({ id }) {
  const validId = UUID_PATTERN.test(id || '');
  const requestRef = useRef(0);
  const [student, setStudent] = useState(null);
  const [listings, setListings] = useState([]);
  const [listingsError, setListingsError] = useState(null);
  const [resources, setResources] = useState([]);
  const [resourcesError, setResourcesError] = useState(null);
  const [loading, setLoading] = useState(validId);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(!validId);

  const loadStudent = useCallback(
    async ({ silent = false } = {}) => {
      if (!validId) return;
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;

      if (silent) {
        const { data, error: refreshError } = await supabase
          .from('profiles')
          .select(PUBLIC_PROFILE_FIELDS)
          .eq('id', id)
          .maybeSingle();
        if (requestRef.current !== requestId) return;
        if (!refreshError && data) setStudent(data);
        return;
      }

      setLoading(true);
      setError(null);
      setNotFound(false);
      setListingsError(null);
      setResourcesError(null);

      const [profileResult, listingsResult, resourcesResult] = await Promise.all([
        supabase.from('profiles').select(PUBLIC_PROFILE_FIELDS).eq('id', id).maybeSingle(),
        supabase
          .from('listings')
          .select(PUBLIC_LISTING_FIELDS)
          .eq('user_id', id)
          .eq('status', 'active')
          .eq('moderation_status', 'approved')
          .order('created_at', { ascending: false })
          .limit(24),
        supabase
          .from('resources')
          .select(PUBLIC_RESOURCE_FIELDS)
          .eq('uploaded_by', id)
          .eq('moderation_status', 'approved')
          .order('created_at', { ascending: false })
          .limit(24),
      ]);

      if (requestRef.current !== requestId) return;

      if (profileResult.error) {
        console.error('Public profile fetch failed:', profileResult.error);
        setError(getErrorMessage(profileResult.error, 'Could not load this student profile.'));
        setStudent(null);
        setLoading(false);
        return;
      }

      if (!profileResult.data) {
        setNotFound(true);
        setStudent(null);
        setListings([]);
        setResources([]);
        setLoading(false);
        return;
      }

      setStudent(profileResult.data);
      if (listingsResult.error) {
        console.error('Public listings fetch failed:', listingsResult.error);
        setListings([]);
        setListingsError(getErrorMessage(listingsResult.error, 'Could not load listings.'));
      } else {
        setListings(listingsResult.data || []);
        setListingsError(null);
      }
      if (resourcesResult.error) {
        console.error('Public resources fetch failed:', resourcesResult.error);
        setResources([]);
        setResourcesError(
          getErrorMessage(resourcesResult.error, 'Could not load study resources.'),
        );
      } else {
        setResources(resourcesResult.data || []);
        setResourcesError(null);
      }
      setLoading(false);
    },
    [id, validId],
  );

  const handleOpenResource = async (resource) => {
    if (!resource) return;
    const downloads = await openStudyResource(resource);
    if (downloads === null) return;
    setResources((current) =>
      current.map((item) =>
        item.id === resource.id ? { ...item, downloads_count: downloads } : item,
      ),
    );
  };

  useEffect(() => {
    if (!validId) return undefined;
    loadStudent();
    return () => {
      requestRef.current += 1;
    };
  }, [validId, loadStudent]);

  if (!validId || notFound) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
        <EmptyState
          icon={UserRound}
          title="Student profile not found"
          description="This profile link may be outdated, or the student may no longer be on CampusBazaar. Try the Marketplace, Study Vault or Wanted Board instead."
          action={
            <>
              <Link to="/" className={btnPrimary}>
                Browse Marketplace
              </Link>
              <Link to="/vault" className={btnSecondary}>
                Open Study Vault
              </Link>
              <Link to="/requests" className={btnSecondary}>
                Open Wanted Board
              </Link>
            </>
          }
        />
      </div>
    );
  }

  if (loading) {
    return <ProfileSkeleton />;
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <ErrorState
          title="We could not open this profile"
          description={error}
          onRetry={() => loadStudent()}
        />
      </div>
    );
  }

  if (!student) {
    return <ProfileSkeleton />;
  }

  const firstName = getFirstName(student.full_name);
  const karmaPoints = getContributorPoints(student);
  const karmaRemaining = pointsToNextBadge(student);
  const stats = [
    { label: 'Live listings', value: listings.length },
    { label: 'Resources', value: resources.length },
    { label: 'Karma', value: karmaPoints },
    {
      label: 'Reviews',
      value: Number(student.rating_count || 0),
    },
  ];

  const aboutRows = [
    {
      label: 'University',
      value: UNIVERSITY_NAMES[student.university] || student.university || 'Not shared',
    },
    { label: 'Department', value: student.department || 'Not shared' },
    { label: 'Semester', value: student.semester || 'Not shared' },
    { label: 'Member since', value: formatFullDate(student.created_at) || 'Recently' },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-4 sm:px-6 sm:pt-6 lg:px-8">
      <ProfileHero student={student} stats={stats} />

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="public-listings-heading" className="min-w-0">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="public-listings-heading"
                  className="text-lg font-extrabold tracking-tight text-ink-900 sm:text-xl"
                >
                  {firstName}’s active listings
                </h2>
                <p className="mt-0.5 text-xs font-medium text-ink-400">
                  {listings.length > 0
                    ? `${listings.length} item${listings.length === 1 ? '' : 's'} live on the Marketplace`
                    : 'Nothing listed for sale right now'}
                </p>
              </div>
            </div>

            {listingsError ? (
              <ErrorState
                title="Listings could not load"
                description={listingsError}
                onRetry={() => loadStudent()}
              />
            ) : listings.length === 0 ? (
              <EmptyState
                icon={ShoppingBag}
                title={`${firstName} has nothing listed right now`}
                description="Check back soon, or browse everything else students are passing on across Karachi’s campuses."
                action={
                  <Link to="/" className={btnPrimary}>
                    Browse Marketplace
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {listings.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={{ ...listing, owner: student }}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="public-resources-heading" className="min-w-0">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="public-resources-heading"
                  className="text-lg font-extrabold tracking-tight text-ink-900 sm:text-xl"
                >
                  {firstName}’s free study resources
                </h2>
                <p className="mt-0.5 text-xs font-medium text-ink-400">
                  {resources.length > 0
                    ? `${resources.length} resource${resources.length === 1 ? '' : 's'} shared in the Study Vault · 100% free`
                    : 'No free resources shared yet'}
                </p>
              </div>
            </div>

            {resourcesError ? (
              <ErrorState
                title="Study resources could not load"
                description={resourcesError}
                onRetry={() => loadStudent()}
              />
            ) : resources.length === 0 ? (
              <EmptyState
                icon={LibraryBig}
                title={`${firstName} hasn’t shared resources yet`}
                description="Every note, past paper and slide deck in the Study Vault is shared by students like you. Browse what’s already there."
                action={
                  <Link to="/vault" className={btnSecondary}>
                    Open Study Vault
                  </Link>
                }
              />
            ) : (
              <div className={cn(cardClass, 'px-4 py-2 sm:px-5')}>
                <ul className="divide-y divide-ink-50">
                  {resources.map((resource) => (
                    <ResourceListItem
                      key={resource.id}
                      resource={resource}
                      onOpen={handleOpenResource}
                    />
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        <aside className={cn(cardClass, 'overflow-hidden')}>
          <div className="border-b border-ink-50 bg-gradient-to-br from-cream-100 via-cream-50 to-white p-5">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
              About
            </p>
            <h2 className="mt-0.5 text-base font-extrabold tracking-tight text-ink-900">
              Student snapshot
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <VerifiedBadge verified={student.is_verified} showUnverified />
              <TopContributorBadge contributorPoints={student.contributor_points} />
            </div>
            <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-ink-500">
              <Award className="h-3.5 w-3.5 shrink-0 text-saffron-600" aria-hidden="true" />
              {karmaPoints} Contributor Karma
              {karmaRemaining > 0
                ? ` · ${karmaRemaining} more point${karmaRemaining === 1 ? '' : 's'} to Top Contributor`
                : ' · Top Contributor'}
            </p>
          </div>

          <div className="p-5">
            <dl className="space-y-3.5">
              {aboutRows.map((row) => (
                <div key={row.label}>
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-ink-400">
                    {row.label}
                  </dt>
                  <dd className="mt-0.5 text-sm font-bold leading-5 text-ink-800">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-cream-100 px-3.5 py-3">
              <MessageCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                strokeWidth={2.1}
                aria-hidden="true"
              />
              <p className="text-[11px] leading-5 text-ink-500">
                {listings.length > 0 ? (
                  <>
                    <span className="font-bold text-ink-700">How to reach {firstName}:</span>{' '}
                    open one of their active listings and tap Chat on WhatsApp for a
                    ready-to-send intro.
                  </>
                ) : (
                  <>
                    <span className="font-bold text-ink-700">No live listings:</span> there’s no
                    public contact button while {firstName} has nothing on the Marketplace.
                  </>
                )}
              </p>
            </div>
          </div>
        </aside>
      </div>

      <ReviewSection
        targetUser={student}
        onChanged={() => loadStudent({ silent: true })}
        className="mt-6"
      />
    </div>
  );
}

/* -------------------------------- Route ---------------------------------- */

export default function Profile() {
  const { id } = useParams();
  const { user } = useAuth();

  if (!id) {
    return <OwnProfile />;
  }

  if (user && id === user.id) {
    return <Navigate to="/profile" replace />;
  }

  return <PublicProfile key={id} id={id} />;
}
