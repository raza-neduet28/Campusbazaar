import { Link } from 'react-router-dom';
import { Compass, Home, Megaphone, Plus, SearchX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { btnPrimary, btnSecondary } from '../lib/styles';

export default function NotFound() {
  const { user } = useAuth();
  const signedIn = Boolean(user);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 py-12 text-center sm:px-6 sm:py-20">
      <div className="relative">
        <div
          className="absolute inset-0 -z-10 scale-150 rounded-full bg-saffron-200/50 blur-3xl"
          aria-hidden="true"
        />
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-600 to-brand-900 text-white shadow-[0_18px_40px_-18px_rgba(24,94,67,0.7)]">
          <SearchX className="h-9 w-9" strokeWidth={1.9} aria-hidden="true" />
        </div>
      </div>

      <p className="mt-6 text-[11px] font-extrabold uppercase tracking-[0.2em] text-brand-600">
        Error 404
      </p>
      <h1 className="mt-2 text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink-900 sm:text-[2.6rem]">
        This stall isn’t on the bazaar map.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-ink-500 sm:text-[15px]">
        The page you’re looking for may have been sold, fulfilled, renamed or never existed.
        Let’s get you back to something useful on campus.
      </p>

      {signedIn ? (
        <>
          <div className="mt-7 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
            <Link to="/" className={btnPrimary}>
              <Compass className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              Browse Marketplace
            </Link>
            <Link to="/requests" className={btnSecondary}>
              <Megaphone className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              Open Wanted Board
            </Link>
            <Link to="/create" className={btnSecondary}>
              <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
              Post something
            </Link>
          </div>

          <div className="mt-10 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-3">
            <Link
              to="/"
              className="group rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Compass className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-extrabold text-ink-900 group-hover:text-brand-700">
                Marketplace
              </p>
              <p className="mt-0.5 text-xs leading-5 text-ink-500">
                Textbooks, calculators, lab kits and campus services near you.
              </p>
            </Link>
            <Link
              to="/requests"
              className="group rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-saffron-50 text-saffron-700">
                <Megaphone className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-extrabold text-ink-900 group-hover:text-brand-700">
                Wanted Board
              </p>
              <p className="mt-0.5 text-xs leading-5 text-ink-500">
                Answer requests from verified students with one-tap WhatsApp.
              </p>
            </Link>
            <Link
              to="/profile"
              className="group rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-100 text-ink-700">
                <Home className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-extrabold text-ink-900 group-hover:text-brand-700">
                Your profile
              </p>
              <p className="mt-0.5 text-xs leading-5 text-ink-500">
                Manage your posts, reviews and Student ID verification.
              </p>
            </Link>
          </div>
        </>
      ) : (
        <Link to="/auth" className={`${btnPrimary} mt-7`}>
          <Home className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          Go to sign in
        </Link>
      )}
    </div>
  );
}
