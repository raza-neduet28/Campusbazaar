import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { btnPrimary, btnSecondary } from '../lib/styles';

export default function NotFound() {
  const { user } = useAuth();
  const signedIn = Boolean(user);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 py-12 text-center sm:px-6 sm:py-20">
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
              Browse Marketplace
            </Link>
            <Link to="/requests" className={btnSecondary}>
              Open Wanted Board
            </Link>
            <Link to="/create" className={btnSecondary}>
              Post something
            </Link>
          </div>

          <div className="mt-10 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-3">
            <Link
              to="/"
              className="group rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <p className="text-sm font-extrabold text-ink-900 group-hover:text-brand-700">
                Marketplace
              </p>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                Textbooks, calculators, lab kits and campus services near you.
              </p>
            </Link>
            <Link
              to="/requests"
              className="group rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <p className="text-sm font-extrabold text-ink-900 group-hover:text-brand-700">
                Wanted Board
              </p>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                Answer requests from verified students with one-tap WhatsApp.
              </p>
            </Link>
            <Link
              to="/profile"
              className="group rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <p className="text-sm font-extrabold text-ink-900 group-hover:text-brand-700">
                Your profile
              </p>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                Manage your posts, reviews and Student ID verification.
              </p>
            </Link>
          </div>
        </>
      ) : (
        <Link to="/auth" className={`${btnPrimary} mt-7`}>
          Go to sign in
        </Link>
      )}
    </div>
  );
}
