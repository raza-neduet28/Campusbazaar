import { cn, getInitials } from '../lib/helpers';

const SIZES = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-2xl',
};

const PALETTES = [
  'from-brand-500 to-teal-700',
  'from-sky-500 to-blue-700',
  'from-amber-500 to-orange-700',
  'from-rose-500 to-pink-700',
  'from-violet-500 to-purple-700',
  'from-cyan-500 to-teal-800',
];

function paletteFor(seed) {
  const text = String(seed || 'student');
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) % 9973;
  }
  return PALETTES[hash % PALETTES.length];
}

export default function Avatar({ name, seed, size = 'md', className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full bg-gradient-to-br font-extrabold tracking-wide text-white ring-2 ring-white',
        paletteFor(seed || name),
        SIZES[size] || SIZES.md,
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}
