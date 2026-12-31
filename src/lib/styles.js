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

const btnBase =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0 disabled:active:shadow-none disabled:active:scale-100';

/**
 * Tactile, layered buttons: a subtle vertical gradient, a top inner highlight
 * and a two-layer drop shadow. Hover lifts them 1px, press pushes them back in.
 */
export const btnPrimary =
  `${btnBase} bg-gradient-to-b from-brand-500 to-brand-700 text-white ring-1 ring-inset ring-brand-800/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_4px_rgba(9,35,26,0.3),0_8px_16px_-8px_rgba(9,35,26,0.65)] hover:-translate-y-px hover:from-brand-400 hover:to-brand-600 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_4px_8px_rgba(9,35,26,0.28),0_12px_22px_-10px_rgba(9,35,26,0.7)] active:translate-y-px active:shadow-[inset_0_2px_4px_rgba(9,35,26,0.35)] focus-visible:ring-brand-500`;

export const btnSecondary =
  `${btnBase} border border-ink-200 bg-gradient-to-b from-white to-ink-100 text-ink-800 shadow-[inset_0_1px_0_#ffffff,0_2px_4px_rgba(16,24,20,0.1),0_6px_12px_-8px_rgba(16,24,20,0.35)] hover:-translate-y-px hover:border-ink-300 hover:from-white hover:to-ink-50 hover:text-ink-900 hover:shadow-[inset_0_1px_0_#ffffff,0_4px_8px_rgba(16,24,20,0.1),0_10px_18px_-10px_rgba(16,24,20,0.4)] active:translate-y-px active:shadow-[inset_0_2px_4px_rgba(16,24,20,0.14)] focus-visible:ring-brand-500`;

export const btnGhost =
  'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-600 transition hover:bg-ink-100/70 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50';

export const btnDanger =
  `${btnBase} bg-gradient-to-b from-rose-500 to-rose-700 text-white ring-1 ring-inset ring-rose-800/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.26),0_2px_4px_rgba(120,20,40,0.28),0_8px_16px_-8px_rgba(120,20,40,0.6)] hover:-translate-y-px hover:from-rose-400 hover:to-rose-600 active:translate-y-px active:shadow-[inset_0_2px_4px_rgba(120,20,40,0.35)] focus-visible:ring-rose-500`;

export const btnDangerSoft =
  `${btnBase} border border-rose-200 bg-gradient-to-b from-rose-50 to-rose-100 text-rose-700 shadow-[inset_0_1px_0_#ffffff,0_2px_4px_rgba(159,18,57,0.1),0_6px_12px_-8px_rgba(159,18,57,0.3)] hover:-translate-y-px hover:border-rose-300 hover:from-rose-50 hover:to-rose-50 active:translate-y-px active:shadow-[inset_0_2px_4px_rgba(159,18,57,0.14)] focus-visible:ring-rose-500`;

export const btnWhatsApp =
  `${btnBase} bg-gradient-to-b from-[#25c26a] to-[#128c4a] text-white ring-1 ring-inset ring-[#0b6b37]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_4px_rgba(11,107,55,0.3),0_8px_16px_-8px_rgba(11,107,55,0.65)] hover:-translate-y-px hover:from-[#22b562] hover:to-[#0f7d42] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_4px_8px_rgba(11,107,55,0.28),0_12px_22px_-10px_rgba(11,107,55,0.7)] active:translate-y-px active:shadow-[inset_0_2px_4px_rgba(11,107,55,0.35)] focus-visible:ring-[#1d9e57]`;

export const btnWhatsAppSoft =
  `${btnBase} border border-[#1d9e57]/30 bg-gradient-to-b from-[#f0fbf4] to-[#dff5e8] text-[#146c3b] shadow-[inset_0_1px_0_#ffffff,0_2px_4px_rgba(20,108,59,0.12),0_6px_12px_-8px_rgba(20,108,59,0.35)] hover:-translate-y-px hover:border-[#1d9e57]/45 hover:from-[#e6f8ed] hover:to-[#d3f0df] active:translate-y-px active:shadow-[inset_0_2px_4px_rgba(20,108,59,0.16)] focus-visible:ring-[#1d9e57]`;

export const cardClass = 'rounded-2xl border border-ink-100 bg-white shadow-card';

/** Squared-off tag/badge recipe (replaces pill-shaped chips). */
export const chipClass =
  'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset';

export const pageContainer = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';
