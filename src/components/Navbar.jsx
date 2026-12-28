import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  LibraryBig,
  LogOut,
  Megaphone,
  Plus,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cn, getErrorMessage } from '../lib/helpers';
import { btnPrimary, pageContainer } from '../lib/styles';
import Avatar from './Avatar';
import InstallButton from './InstallButton';
import Logo from './Logo';

const navLinkClass = ({ isActive }) =>
  cn(
    'inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[13px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 xl:gap-2 xl:px-3.5 xl:text-sm',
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
    <header className="sticky top-0 z-40 hidden border-b border-ink-100/80 bg-cream-100/85 backdrop-blur-xl md:block">
      <div className={cn(pageContainer, 'flex h-[72px] items-center justify-between gap-2 xl:gap-4')}>
        <Link
          to="/"
          className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label="CampusBazaar home"
        >
          <Logo />
        </Link>

        <nav className="flex items-center gap-0.5 xl:gap-1" aria-label="Primary navigation">
          <NavLink to="/" end className={navLinkClass}>
            <Store className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} aria-hidden="true" />
            Marketplace
          </NavLink>
          <NavLink to="/tutors" className={navLinkClass}>
            <GraduationCap className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} aria-hidden="true" />
            Tutors
          </NavLink>
          <NavLink to="/vault" className={navLinkClass}>
            <LibraryBig className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} aria-hidden="true" />
            Study Vault
          </NavLink>
          <NavLink to="/requests" className={navLinkClass}>
            <Megaphone className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} aria-hidden="true" />
            Requests
          </NavLink>
          {isAdmin ? (
            <NavLink to="/admin" className={navLinkClass}>
              <ShieldCheck className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} aria-hidden="true" />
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
            <Plus className="h-4 w-4" strokeWidth={2.8} aria-hidden="true" />
            Post
          </Link>

          <Link
            to="/profile"
            className="group flex items-center gap-2.5 rounded-xl py-1 pl-2 pr-2 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 xl:pr-3"
            aria-label="Open your profile"
          >
            <Avatar name={profile?.full_name} seed={profile?.id} size="sm" />
            <span className="hidden max-w-[130px] flex-col leading-tight xl:flex">
              <span className="truncate text-xs font-extrabold text-ink-900 group-hover:text-brand-700">
                {profile?.full_name || 'Student'}
              </span>
              <span className="truncate text-[10px] font-semibold text-ink-400">
                {profile?.university || 'CampusBazaar'}
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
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
  const { profile, isAdmin } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100/70 bg-cream-100/85 backdrop-blur-xl md:hidden">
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-brand-700 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              aria-label="Open admin verification panel"
              title="Admin panel"
            >
              <ShieldCheck className="h-[19px] w-[19px]" strokeWidth={2.2} aria-hidden="true" />
            </Link>
          ) : null}
          <Link
            to="/profile"
            className="ml-0.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            aria-label="Open your profile"
            title="Profile"
          >
            <Avatar name={profile?.full_name} seed={profile?.id} size="sm" />
          </Link>
        </div>
      </div>
    </header>
  );
}
