import { useEffect, useState } from 'react';
import { getCategoryMeta } from '../lib/categoryMeta';
import { cn } from '../lib/helpers';

/**
 * Designed fallback artwork shown when a post has no photo. Each category gets
 * its own palette and icon so cards remain recognizable without imagery.
 */
export function CategoryArt({ category, className, iconClassName }) {
  const meta = getCategoryMeta(category);
  const Icon = meta.icon;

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
      <div className="absolute bottom-5 left-5 h-7 w-7 rounded-lg border border-white/20 bg-white/10 rotate-12" />
      <div className="relative flex h-20 w-20 items-center justify-center rounded-[1.6rem] border border-white/25 bg-white/15 shadow-[0_16px_35px_-18px_rgba(0,0,0,0.6)] backdrop-blur-sm">
        <Icon
          className={cn('h-10 w-10 text-white drop-shadow-sm', iconClassName)}
          strokeWidth={1.8}
        />
      </div>
    </div>
  );
}

/**
 * Renders a post photo or falls back to category artwork if it is missing or
 * fails to load (e.g. offline or a deleted storage object).
 */
export function PostImage({ src, alt, category, className, iconClassName }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return <CategoryArt category={category} className={className} iconClassName={iconClassName} />;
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
