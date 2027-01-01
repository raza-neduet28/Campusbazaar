import { useEffect, useState } from 'react';
import { getCategoryMeta } from '../lib/categoryMeta';
import { getCategoryLabel } from '../lib/constants';
import { cn } from '../lib/helpers';

function categoryMonogram(category) {
  const words = String(category || 'Campus')
    .replace(/&/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'CB';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/**
 * Fallback artwork shown when a post has no photo (legacy rows). Uses a bold
 * typographic monogram instead of a generic icon so it still looks designed.
 */
export function CategoryArt({ category, className }) {
  const meta = getCategoryMeta(category);
  const monogram = categoryMonogram(category);

  return (
    <div
      className={cn(
        'relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br',
        meta.art,
        className,
      )}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.55) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      />
      <div className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
      <div className="absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-black/20 blur-2xl" />
      <div className="absolute right-5 top-5 h-14 w-14 rounded-full border border-white/20" />
      <div className="absolute bottom-5 left-5 h-7 w-7 rotate-12 rounded-lg border border-white/20 bg-white/10" />
      <div className="relative flex flex-col items-center gap-1.5">
        <span className="font-sans text-5xl font-extrabold leading-none tracking-[-0.06em] text-white drop-shadow-[0_8px_18px_rgba(0,0,0,0.35)] sm:text-6xl">
          {monogram}
        </span>
        <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/80">
          {getCategoryLabel(category) || 'Campus'}
        </span>
      </div>
    </div>
  );
}

/**
 * Renders a post photo or falls back to category artwork if it is missing or
 * fails to load (e.g. offline or a deleted storage object).
 */
export function PostImage({ src, alt, category, className }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return <CategoryArt category={category} className={className} />;
  }

  return (
    <img
      src={src}
      alt={alt || category}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={cn('h-full w-full object-cover', className)}
    />
  );
}

export default CategoryArt;
