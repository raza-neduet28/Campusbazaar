import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock3, LockKeyhole, MessageCircle, Sparkles } from 'lucide-react';
import { getCategoryMeta } from '../lib/categoryMeta';
import {
  buildRequestHelpMessage,
  buildWhatsAppUrl,
  cn,
  formatPKR,
  formatRelativeTime,
  getRateTypeLabel,
  isFreeNoteRequest,
  isTutoringCategory,
  splitSubjects,
} from '../lib/helpers';
import {
  btnSecondary,
  btnWhatsApp,
  btnWhatsAppSoft,
  chipClass,
} from '../lib/styles';
import Avatar from './Avatar';
import TopContributorBadge from './TopContributorBadge';
import UniversityBadge from './UniversityBadge';
import VerifiedBadge from './VerifiedBadge';

export default function RequestCard({ request, currentProfile, preview = false }) {
  const owner = request.owner || {};
  const meta = getCategoryMeta(request.category);
  const categoryLabel = request.category || 'Category';
  const Icon = meta.icon;
  const tutoring = isTutoringCategory(request.category);
  const freeNote = isFreeNoteRequest(request);
  const helpLabel = freeNote ? 'I Have Notes (WhatsApp)' : 'I Can Help (WhatsApp)';
  const subjects = tutoring ? splitSubjects(request.subjects_taught).slice(0, 3) : [];
  const isOwner = !preview && currentProfile?.id === request.user_id;
  const isOpen = request.status === 'open';
  const canHelp = !preview && !isOwner && isOpen && Boolean(currentProfile?.is_verified);
  const whatsappUrl =
    canHelp && owner.whatsapp
      ? buildWhatsAppUrl(owner.whatsapp, buildRequestHelpMessage({ ...request, owner }))
      : null;
  const needsVerification = !preview && !isOwner && !currentProfile?.is_verified;

  let action = null;
  if (preview) {
    action = (
      <span className={cn(btnWhatsAppSoft, 'w-full sm:w-auto')}>
        <MessageCircle className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
        {helpLabel}
      </span>
    );
  } else if (isOwner) {
    action = (
      <Link to={`/requests/${request.id}`} className={cn(btnSecondary, 'w-full sm:w-auto')}>
        View request
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    );
  } else if (canHelp && whatsappUrl) {
    action = (
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(btnWhatsApp, 'w-full sm:w-auto')}
      >
        <MessageCircle className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
        {helpLabel}
      </a>
    );
  } else if (needsVerification) {
    action = (
      <Link to="/profile#verification" className={cn(btnSecondary, 'w-full sm:w-auto')}>
        <LockKeyhole className="h-4 w-4" aria-hidden="true" />
        Verify to Help
      </Link>
    );
  } else {
    action = (
      <button type="button" disabled className={cn(btnWhatsApp, 'w-full sm:w-auto')}>
        <MessageCircle className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
        {isOpen ? 'WhatsApp unavailable' : 'Request closed'}
      </button>
    );
  }

  return (
    <article
      className={cn(
        'flex h-full flex-col rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition duration-300 sm:p-5',
        !preview && 'hover:-translate-y-0.5 hover:border-brand-200/80 hover:shadow-card-hover',
        preview && 'pointer-events-none',
      )}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={cn(
            'relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br text-white shadow-sm',
            meta.art,
          )}
          aria-hidden="true"
        >
          <span className="absolute -right-2 -top-2 h-7 w-7 rounded-full bg-white/15" />
          <Icon className="relative h-5 w-5" strokeWidth={2} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={cn(chipClass, meta.chip)}>{categoryLabel}</span>
            <UniversityBadge university={request.university} />
            {!isOpen && !preview ? (
              <span className="inline-flex items-center rounded-full bg-ink-100 px-2.5 py-1 text-[10px] font-bold leading-none text-ink-600">
                Fulfilled
              </span>
            ) : null}
          </div>

          {preview ? (
            <h3 className="mt-2 text-[15px] font-extrabold leading-snug tracking-[-0.01em] text-ink-900">
              {request.title || 'Your request title will appear here'}
            </h3>
          ) : (
            <Link
              to={`/requests/${request.id}`}
              className="mt-2 block rounded-sm text-[15px] font-extrabold leading-snug tracking-[-0.01em] text-ink-900 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {request.title}
            </Link>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            {freeNote ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-brand-800 ring-1 ring-inset ring-brand-200/70">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Free note request
              </span>
            ) : (
              <span className="inline-flex items-baseline gap-1.5 rounded-lg bg-saffron-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-saffron-800 ring-1 ring-inset ring-saffron-200/70">
                Budget
                <span className="text-sm font-extrabold normal-case tracking-tight text-saffron-900">
                  {formatPKR(request.budget)}
                </span>
              </span>
            )}
            {tutoring && request.rate_type ? (
              <span className="text-[11px] font-semibold text-ink-500">
                {getRateTypeLabel(request.rate_type)}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 text-[11px] text-ink-400">
              <Clock3 className="h-3 w-3" aria-hidden="true" />
              {formatRelativeTime(request.created_at) || 'Just now'}
            </span>
          </div>
        </div>
      </div>

      {request.description ? (
        <p className="mt-3.5 line-clamp-3 text-sm leading-6 text-ink-600">{request.description}</p>
      ) : null}

      {subjects.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {subjects.map((subject) => (
            <span
              key={subject}
              className="inline-flex items-center rounded-lg bg-brand-50 px-2 py-1 text-[11px] font-semibold text-brand-800"
            >
              {subject}
            </span>
          ))}
        </div>
      ) : null}

      {needsVerification ? (
        <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-5 text-ink-400">
          <LockKeyhole className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          Only verified students can send a WhatsApp reply. Verify your Student ID to help.
        </p>
      ) : null}

      <div className="mt-auto pt-4">
        <div className="flex flex-col gap-3 border-t border-ink-50 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar name={owner.full_name} seed={owner.id || owner.full_name} size="sm" />
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-xs font-bold text-ink-800">
                  {owner.full_name || 'CampusBazaar student'}
                </span>
                <VerifiedBadge verified={owner.is_verified} compact className="shrink-0 px-1.5 py-1" />
                <TopContributorBadge contributorPoints={owner.contributor_points} compact className="shrink-0" />
              </div>
              <p className="mt-0.5 text-[11px] text-ink-400">
                {owner.university || request.university} student
              </p>
            </div>
          </div>
          {action}
        </div>
      </div>
    </article>
  );
}
