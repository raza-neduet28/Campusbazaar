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
          'h-[58px] cursor-pointer pb-1.5 pl-3.5 pr-3 pt-5 text-[13px] font-bold',
        )}
      >
        {children}
      </select>
    </label>
  );
}
