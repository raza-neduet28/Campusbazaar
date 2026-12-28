import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Download,
  ExternalLink,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { getResourceTypeMeta } from '../lib/categoryMeta';
import {
  buildResourceTutorMessage,
  buildWhatsAppUrl,
  cn,
  formatNumber,
  formatPKR,
  getFirstName,
  getRateTypeLabel,
  semesterLabel,
} from '../lib/helpers';
import { btnPrimary, btnWhatsApp, cardClass } from '../lib/styles';
import Avatar from './Avatar';
import { Spinner } from './Loader';
import TopContributorBadge from './TopContributorBadge';
import VerifiedBadge from './VerifiedBadge';

/**
 * A Study Vault resource row. Rendered as an academic folder entry rather than
 * a product card, with an expandable Free-to-Paid bridge underneath once the
 * student opens or downloads the resource.
 */
export default function ResourceCard({
  resource,
  isActive = false,
  bridge = null,
  bridgeLoading = false,
  onOpen,
  onClose,
}) {
  const uploader = resource.uploader || {};
  const typeMeta = getResourceTypeMeta(resource.resource_type);
  const TypeIcon = typeMeta.icon;
  const uploaderName = uploader.full_name || 'CampusBazaar student';
  const uploaderFirstName = getFirstName(uploaderName);
  const verifiedLabel = uploader.is_verified ? ', Verified' : '';
  const whatsappUrl = bridge
    ? buildWhatsAppUrl(
        uploader.whatsapp,
        buildResourceTutorMessage(resource, uploaderName),
      )
    : null;

  return (
    <article
      id={`resource-${resource.id}`}
      className={cn(
        cardClass,
        'overflow-hidden transition duration-300',
        isActive
          ? 'border-brand-300 shadow-card-hover ring-2 ring-brand-500/15'
          : 'hover:border-brand-200/80 hover:shadow-card-hover',
      )}
    >
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
        <div
          className={cn(
            'flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm',
            typeMeta.art,
          )}
          aria-hidden="true"
        >
          <TypeIcon className="h-6 w-6" strokeWidth={2.2} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ring-1 ring-inset',
                typeMeta.chip,
              )}
            >
              <TypeIcon className="h-3 w-3" aria-hidden="true" />
              {resource.resource_type}
            </span>
            <span className="inline-flex items-center rounded-full bg-ink-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-ink-700 ring-1 ring-inset ring-ink-200/70">
              {resource.university}
            </span>
            <span className="inline-flex items-center rounded-full bg-cream-100 px-2.5 py-1 text-[10px] font-bold text-ink-600">
              {semesterLabel(resource.semester)}
            </span>
            <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-brand-800 ring-1 ring-inset ring-brand-200/70">
              100% Free
            </span>
          </div>

          <h3 className="mt-2.5 text-[16px] font-extrabold leading-snug tracking-[-0.01em] text-ink-900 sm:text-[17px]">
            {resource.title}
          </h3>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-ink-600">
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-brand-600" strokeWidth={2.2} aria-hidden="true" />
              {resource.course_name}
            </span>
            <span className="text-ink-300" aria-hidden="true">
              ·
            </span>
            <span>{resource.department}</span>
          </div>

          {resource.description ? (
            <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-ink-500">
              {resource.description}
            </p>
          ) : null}

          <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-ink-50 pt-3">
            <Avatar name={uploaderName} seed={uploader.id || uploaderName} size="xs" />
            {uploader.id ? (
              <Link
                to={`/students/${uploader.id}`}
                className="truncate text-xs font-extrabold text-ink-700 transition hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {uploaderName}
              </Link>
            ) : (
              <span className="truncate text-xs font-extrabold text-ink-700">
                {uploaderName}
              </span>
            )}
            <VerifiedBadge verified={uploader.is_verified} compact className="shrink-0" />
            <TopContributorBadge
              contributorPoints={uploader.contributor_points}
              compact
              className="shrink-0"
            />
            <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold text-ink-400">
              <Download className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
              {formatNumber(resource.downloads_count)} download
              {Number(resource.downloads_count) === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:w-[168px] sm:items-end">
          <button
            type="button"
            onClick={() => onOpen?.(resource)}
            className={cn(btnPrimary, 'w-full px-3.5 text-[13px]')}
          >
            {resource.is_external_link ? (
              <ExternalLink className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
            )}
            Open / Download
          </button>
          <span className="text-center text-[10px] font-semibold text-ink-400 sm:text-right">
            {resource.is_external_link ? 'Opens external link' : 'PDF · free forever'}
          </span>
        </div>
      </div>

      {isActive && (bridgeLoading || bridge) ? (
        <div className="relative border-t border-saffron-200/70 bg-gradient-to-br from-saffron-50 via-amber-50 to-brand-50 px-4 py-4 sm:px-5 sm:py-5">
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 transition hover:bg-white/70 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              aria-label="Dismiss tutor suggestion"
            >
              <X className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            </button>
          ) : null}

          {bridgeLoading ? (
            <div className="flex items-center gap-2.5 pr-8 text-xs font-bold text-saffron-900">
              <Spinner className="h-4 w-4 text-saffron-700" />
              Checking if {uploaderFirstName} offers tutoring for {resource.course_name}…
            </div>
          ) : (
            <div className="pr-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-saffron-800 ring-1 ring-inset ring-saffron-300/70">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Need a little extra help?
              </span>

              <p className="mt-2.5 text-[13px] font-semibold leading-6 text-ink-700 sm:text-sm">
                Uploaded by{' '}
                <Link
                  to={`/students/${uploader.id}`}
                  className="font-extrabold text-ink-900 underline decoration-saffron-400 decoration-2 underline-offset-2 hover:text-brand-700"
                >
                  {uploaderName}
                </Link>{' '}
                ({uploader.university || resource.university}
                {verifiedLabel}) — Need help understanding {resource.course_name}?
              </p>
              <p className="mt-1 text-[15px] font-extrabold leading-snug tracking-tight text-ink-900 sm:text-base">
                Book a 1-on-1 Session or Crash Course with {uploaderFirstName}
              </p>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  to={`/listings/${bridge.id}`}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                >
                  Book with {uploaderFirstName}
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                </Link>
                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={btnWhatsApp}
                  >
                    <MessageCircle className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
                    Ask on WhatsApp
                  </a>
                ) : null}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-ink-500">
                <span className="font-extrabold text-ink-700">{bridge.title}</span>
                <span aria-hidden="true">·</span>
                <span>{formatPKR(bridge.price)}</span>
                {bridge.rate_type ? (
                  <span>· {getRateTypeLabel(bridge.rate_type)}</span>
                ) : null}
                {bridge.offers_free_demo ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-saffron-400 px-2 py-0.5 text-[10px] font-extrabold text-ink-950">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Free 15-min Demo
                  </span>
                ) : null}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </article>
  );
}
