import { Link } from 'react-router-dom';
import { getCategoryMeta } from '../lib/categoryMeta';
import { getCategoryLabel } from '../lib/constants';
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
import TopContributorBadge from './TopContributorBadge';
import UniversityBadge from './UniversityBadge';
import VerifiedBadge from './VerifiedBadge';

export default function RequestCard({ request, currentProfile, preview = false }) {
  const owner = request.owner || {};
  const meta = getCategoryMeta(request.category);
  const categoryLabel = getCategoryLabel(request.category) || 'Category';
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
      <span className={cn(btnWhatsAppSoft, 'w-full !font-normal sm:w-auto')}>
        {helpLabel}
      </span>
    );
  } else if (isOwner) {
    action = (
      <Link
        to={`/requests/${request.id}`}
        className={cn(btnSecondary, 'w-full !font-normal sm:w-auto')}
      >
        View request
      </Link>
    );
  } else if (canHelp && whatsappUrl) {
    action = (
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(btnWhatsApp, 'w-full !font-normal sm:w-auto')}
      >
        {helpLabel}
      </a>
    );
  } else if (needsVerification) {
    action = (
      <Link
        to="/profile#verification"
        className={cn(btnSecondary, 'w-full !font-normal sm:w-auto')}
      >
        Verify to Help
      </Link>
    );
  } else {
    action = (
      <button
        type="button"
        disabled
        className={cn(btnWhatsApp, 'w-full !font-normal sm:w-auto')}
      >
        {isOpen ? 'WhatsApp unavailable' : 'Request closed'}
      </button>
    );
  }

  return (
    <article
      className={cn(
        'flex h-full flex-col rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-5',
        preview
          ? 'pointer-events-none'
          : 'transition duration-300 hover:-translate-y-0.5 hover:border-brand-200/80 hover:shadow-card-hover',
      )}
    >
      <div className="flex items-start gap-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={cn(chipClass, meta.chip, '!font-normal')}>{categoryLabel}</span>
            <UniversityBadge university={request.university} className="!font-normal" />
            {!isOpen && !preview ? (
              <span className="inline-flex items-center rounded-md bg-ink-100 px-2 py-1 text-[10px] font-normal uppercase leading-none tracking-[0.08em] text-ink-600">
                Fulfilled
              </span>
            ) : null}
          </div>

          {preview ? (
            <h3 className="mt-2 text-[15px] font-bold leading-snug tracking-[-0.01em] text-ink-900">
              {request.title || 'Your request title will appear here'}
            </h3>
          ) : (
            <Link
              to={`/requests/${request.id}`}
              className="mt-2 block rounded-sm text-[15px] font-bold leading-snug tracking-[-0.01em] text-ink-900 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {request.title}
            </Link>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            {freeNote ? (
              <span className="inline-flex items-center rounded-md border-l-2 border-brand-500 bg-brand-50 px-2.5 py-1 text-[10px] font-normal uppercase tracking-[0.08em] text-brand-800">
                Free note request
              </span>
            ) : (
              <span className="inline-flex items-baseline gap-1.5 rounded-md border-l-2 border-saffron-500 bg-saffron-50 px-2.5 py-1 font-open-sans text-[10px] font-normal uppercase tracking-[0.08em] text-saffron-800">
                Budget
                <span className="text-sm font-bold normal-case tracking-tight text-saffron-900">
                  {formatPKR(request.budget)}
                </span>
              </span>
            )}
            {tutoring && request.rate_type ? (
              <span className="text-[11px] font-normal text-ink-500">
                {getRateTypeLabel(request.rate_type)}
              </span>
            ) : null}
            <span className="font-open-sans text-[11px] font-normal text-ink-400">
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
              className="inline-flex items-center rounded-md border border-brand-100 bg-brand-50/70 px-2 py-1 text-[11px] font-normal text-brand-800"
            >
              {subject}
            </span>
          ))}
        </div>
      ) : null}

      {needsVerification ? (
        <p className="mt-3 border-l-2 border-ink-200 pl-2.5 text-[11px] leading-5 text-ink-400">
          Only verified students can send a WhatsApp reply. Verify your Student ID to help.
        </p>
      ) : null}

      <div className="mt-auto pt-4">
        <div className="flex flex-col gap-3 border-t border-ink-50 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-xs font-normal text-ink-800">
                  {owner.full_name || 'CampusBazaar student'}
                </span>
                <VerifiedBadge
                  verified={owner.is_verified}
                  compact
                  className="shrink-0 !font-normal"
                />
                <TopContributorBadge
                  contributorPoints={owner.contributor_points}
                  compact
                  className="shrink-0 !font-normal"
                />
              </div>
              <p className="mt-0.5 font-open-sans text-[11px] text-ink-400">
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
