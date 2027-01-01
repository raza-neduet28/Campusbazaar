import { NavLink } from 'react-router-dom';
import { cn } from '../lib/helpers';

function NavItem({ to, label, end = false }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'group flex min-w-0 items-center justify-center rounded-xl px-1 text-center text-[11px] leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
          isActive ? 'font-bold text-brand-800' : 'font-bold text-ink-500 hover:text-ink-800',
        )
      }
    >
      {label}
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
      <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5 items-stretch px-1.5 py-1.5">
        <NavItem to="/" label="Marketplace" end />
        <NavItem to="/tutors" label="Tutors" />

        <NavLink
          to="/create"
          aria-label="+ Post"
          className="flex items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          {({ isActive }) => (
            <span
              className={cn(
                'inline-flex h-10 items-center justify-center rounded-2xl px-3.5 text-sm font-bold tracking-tight shadow-[0_12px_24px_-10px_rgba(24,94,67,0.55)] ring-4 ring-white transition active:scale-95',
                isActive
                  ? 'bg-brand-700 text-white'
                  : 'bg-gradient-to-br from-saffron-300 to-saffron-500 text-ink-950',
              )}
            >
              + Post
            </span>
          )}
        </NavLink>

        <NavItem to="/vault" label="Study Vault" />
        <NavItem to="/requests" label="Requests" />
      </div>
    </nav>
  );
}
