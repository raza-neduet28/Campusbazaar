import { useId } from 'react';
import { cn } from '../lib/helpers';

export default function Logo({ variant = 'light', compact = false, className }) {
  const gradientId = useId();
  const dark = variant === 'dark';

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg
        viewBox="0 0 64 64"
        className="h-9 w-9 shrink-0 drop-shadow-[0_4px_10px_rgba(9,35,26,0.25)] sm:h-10 sm:w-10"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2c9367" />
            <stop offset="1" stopColor="#0d3f2d" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill={`url(#${gradientId})`} />
        <circle cx="55" cy="7" r="17" fill="#ffffff" opacity="0.07" />
        <circle cx="2" cy="58" r="15" fill="#ffffff" opacity="0.05" />
        <path
          d="M8.5 20.5c7-2.6 14-1.3 21 2.8v25.2c-7-4.2-14-4.8-21-3.1V20.5z"
          fill="#eef9f3"
        />
        <path
          d="M55.5 20.5c-7-2.6-14-1.3-21 2.8v25.2c7-4.2 14-4.8 21-3.1V20.5z"
          fill="#ffffff"
        />
        <path d="M44.2 21.6l4-1v14.2l-2-2-2 2V21.6z" fill="#fbb424" />
        <path d="M32.4 24.2v25.2" stroke="#0d3f2d" strokeWidth="1.4" opacity="0.28" />
        <path
          d="M50.2 11.2l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1z"
          fill="#ffffff"
          opacity="0.72"
        />
      </svg>

      <span className="flex flex-col justify-center">
        <span
          className={cn(
            'text-[1.16rem] font-extrabold leading-none tracking-[-0.03em] sm:text-xl',
            dark ? 'text-white' : 'text-ink-900',
          )}
        >
          Campus
          <span className={dark ? 'text-saffron-300' : 'text-brand-600'}>Bazaar</span>
        </span>
        {!compact ? (
          <span
            className={cn(
              'mt-1 hidden text-[9px] font-bold uppercase leading-none tracking-[0.2em] sm:block',
              dark ? 'text-white/45' : 'text-ink-400',
            )}
          >
            Karachi student network
          </span>
        ) : null}
      </span>
    </span>
  );
}
