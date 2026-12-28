import { NavLink } from 'react-router-dom';
import { GraduationCap, LibraryBig, Megaphone, Store } from 'lucide-react';
import { cn } from '../lib/helpers';

function NavItem({ to, icon: Icon, label, end = false }) {
  return (
    <NavLink
      to={to}
      end={end}
      className="group flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              'flex h-8 w-11 items-center justify-center rounded-full transition-colors',
              isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-400 group-hover:text-ink-600',
            )}
          >
            <Icon
              className="h-[21px] w-[21px]"
              strokeWidth={isActive ? 2.6 : 2.1}
              aria-hidden="true"
            />
          </span>
          <span
            className={cn(
              'max-w-full truncate text-[10px] leading-none tracking-[-0.01em] transition-colors',
              isActive ? 'font-extrabold text-brand-800' : 'font-bold text-ink-500',
            )}
          >
            {label}
          </span>
        </>
      )}
    </NavLink>
  );
}

/**
 * Mobile primary navigation: the 4 sections (Marketplace, Tutors, Study Vault,
 * Requests) with + Post docked in the centre. Profile stays in MobileHeader.
 */
export default function BottomNav() {
  return (
    <nav
      aria-label="Mobile primary navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-nav backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid h-[68px] max-w-lg grid-cols-5 items-stretch px-1.5">
        <NavItem to="/" icon={Store} label="Marketplace" end />
        <NavItem to="/tutors" icon={GraduationCap} label="Tutors" />

        <NavLink
          to="/create"
          aria-label="+ Post"
          className="flex items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          {({ isActive }) => (
            <span
              className={cn(
                'inline-flex h-11 -translate-y-1.5 items-center justify-center gap-1 rounded-2xl px-3.5 text-sm font-extrabold tracking-tight shadow-[0_12px_24px_-10px_rgba(24,94,67,0.55)] ring-4 ring-white transition active:scale-95',
                isActive
                  ? 'bg-brand-700 text-white'
                  : 'bg-gradient-to-br from-saffron-300 to-saffron-500 text-ink-950',
              )}
            >
              + Post
            </span>
          )}
        </NavLink>

        <NavItem to="/vault" icon={LibraryBig} label="Study Vault" />
        <NavItem to="/requests" icon={Megaphone} label="Requests" />
      </div>
    </nav>
  );
}
