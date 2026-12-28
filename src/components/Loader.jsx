import { LoaderCircle } from 'lucide-react';
import { cn } from '../lib/helpers';
import Logo from './Logo';

export function Spinner({ className }) {
  return (
    <LoaderCircle
      className={cn('h-4 w-4 animate-spin', className)}
      strokeWidth={2.4}
      aria-hidden="true"
    />
  );
}

export default function PageLoader({ label = 'Loading CampusBazaar…' }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-5 bg-cream-100 px-6">
      <Logo />
      <div className="flex items-center gap-2 rounded-full border border-ink-100 bg-white px-4 py-2 text-xs font-semibold text-ink-500 shadow-card">
        <Spinner className="text-brand-600" />
        {label}
      </div>
    </div>
  );
}
