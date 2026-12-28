/** Shared Tailwind class recipes so buttons, inputs and cards stay consistent. */

export const inputClass =
  'w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-sm text-ink-900 shadow-sm transition placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500';

export const inputErrorClass =
  'border-rose-300 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/10';

export const selectClass = `${inputClass} cursor-pointer appearance-none pr-10`;

export const textareaClass = `${inputClass} min-h-[120px] resize-y leading-6`;

export const labelClass = 'mb-1.5 block text-[13px] font-semibold text-ink-700';

export const helpClass = 'mt-1.5 text-xs leading-5 text-ink-400';

export const errorTextClass = 'mt-1.5 flex items-start gap-1 text-xs font-medium text-rose-600';

export const btnPrimary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100';

export const btnSecondary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-bold text-ink-700 shadow-sm transition hover:border-ink-300 hover:bg-ink-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100';

export const btnGhost =
  'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-600 transition hover:bg-ink-50 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50';

export const btnDanger =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60';

export const btnDangerSoft =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60';

export const btnWhatsApp =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1d9e57] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#17864a] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d9e57] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100';

export const btnWhatsAppSoft =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#1d9e57]/25 bg-[#eaf8f0] px-4 py-2.5 text-sm font-bold text-[#146c3b] transition hover:bg-[#daf3e4] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d9e57] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100';

export const cardClass = 'rounded-2xl border border-ink-100 bg-white shadow-card';

export const chipClass =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold leading-none ring-1 ring-inset';

export const pageContainer = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';
