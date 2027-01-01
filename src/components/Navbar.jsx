import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cn, getErrorMessage } from '../lib/helpers';
import { btnPrimary, pageContainer } from '../lib/styles';
import InstallButton from './InstallButton';
import Logo from './Logo';

const navLinkClass = ({ isActive }) =>
  cn(
    'inline-flex items-center rounded-xl px-2.5 py-2 font-sans text-[13px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 xl:px-3.5 xl:text-sm',
    isActive
      ? 'bg-brand-50 text-brand-800'
      : 'text-ink-500 hover:bg-white hover:text-ink-900',
  );

export default function Navbar() {
  const { profile, isAdmin, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success('Signed out', 'See you back on campus soon.');
      navigate('/auth', { replace: true });
    } catch (error) {
      toast.error('Could not sign out', getErrorMessage(error));
    }
  };

  return (
    <header className="sticky top-0 z-40 hidden border-b border-ink-100/80 bg-white/90 backdrop-blur-xl md:block">
      <div className={cn(pageContainer, 'flex h-[72px] items-center justify-between gap-2 xl:gap-4')}>
        <Link
          to="/"
          className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label="CampusBazaar home"
        >
          <Logo />
        </Link>

        <nav className="flex items-center gap-0.5 font-bold xl:gap-1" aria-label="Primary navigation">
          <NavLink to="/" end className={navLinkClass}>
            Marketplace
          </NavLink>
          <NavLink to="/tutors" className={navLinkClass}>
            Tutors
          </NavLink>
          <NavLink to="/vault" className={navLinkClass}>
            Study Vault
          </NavLink>
          <NavLink to="/requests" className={navLinkClass}>
            Requests
          </NavLink>
          {isAdmin ? (
            <NavLink to="/admin" className={navLinkClass}>
              Admin
            </NavLink>
          ) : null}
        </nav>

        <div className="flex items-center gap-1 lg:gap-1.5 xl:gap-2.5">
          <div className="hidden xl:block">
            <InstallButton />
          </div>

          <Link
            to="/create"
            className={cn(btnPrimary, 'min-h-[40px] px-3.5 py-2')}
            aria-label="Create a post"
          >
            Post
          </Link>

          <Link
            to="/profile"
            className="group flex items-center rounded-xl px-2 py-1 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label="Open your profile"
          >
            <span className="hidden max-w-[150px] flex-col leading-tight xl:flex">
              <span className="truncate text-xs font-bold text-ink-900 group-hover:text-brand-700">
                {profile?.full_name || 'Student'}
              </span>
              <span className="truncate text-[10px] font-bold text-ink-400">
                {profile?.university || 'CampusBazaar'}
              </span>
            </span>
            <span className="text-xs font-bold text-ink-700 group-hover:text-brand-700 xl:hidden">
              Profile
            </span>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex h-10 items-center justify-center rounded-xl px-2.5 text-xs font-bold text-ink-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

/**
 * Compact app bar shown only on mobile. Primary navigation lives in BottomNav,
 * while Profile is always one tap away on the right.
 */
export function MobileHeader() {
  const { isAdmin } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100/70 bg-white/90 backdrop-blur-xl md:hidden">
      <div className="flex h-16 items-center justify-between gap-2 px-4">
        <Link
          to="/"
          className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label="CampusBazaar home"
        >
          <Logo compact />
        </Link>
        <div className="flex items-center gap-1">
          <InstallButton compact />
          {isAdmin ? (
            <Link
              to="/admin"
              className="inline-flex h-10 items-center justify-center rounded-xl px-2.5 text-xs font-bold text-brand-700 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              Admin
            </Link>
          ) : null}
          <Link
            to="/profile"
            className="inline-flex h-10 items-center justify-center rounded-xl px-2.5 text-xs font-bold text-ink-800 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label="Open your profile"
          >
            Profile
          </Link>
        </div>
      </div>
    </header>
  );
}
