import { ChevronDown } from 'lucide-react';
import { cn } from '../lib/helpers';
import { selectClass } from '../lib/styles';

/**
 * Native <select> with a floating label — familiar on mobile, keyboard
 * accessible, and large enough for comfortable touch targets.
 */
export default function FilterSelect({ label, value, onChange, children, className }) {
  return (
    <label className={cn('relative block', className)}>
      <span className="pointer-events-none absolute left-3.5 top-2 z-10 text-[9px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
        {label}
      </span>
      <select
        value={value}
        onChange={onChange}
        className={cn(
          selectClass,
          'h-[58px] cursor-pointer pb-1.5 pl-3.5 pr-9 pt-5 text-[13px] font-bold',
        )}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
        strokeWidth={2.2}
        aria-hidden="true"
      />
    </label>
  );
}
