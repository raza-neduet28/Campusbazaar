import { cn } from '../lib/helpers';
import Logo from './Logo';

export function Spinner({ className }) {
  return (
    <span
      className={cn(
        'inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent',
        className,
      )}
      aria-hidden="true"
    />
  );
}

export default function PageLoader({ label = 'Loading CampusBazaar…' }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-5 bg-white px-6">
      <Logo />
      <div className="flex items-center gap-2 rounded-lg border border-ink-100 bg-white px-4 py-2 text-xs font-semibold text-ink-500 shadow-card">
        <Spinner className="text-brand-600" />
        {label}
      </div>
    </div>
  );
}
