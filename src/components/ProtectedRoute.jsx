import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { btnPrimary } from '../lib/styles';
import ErrorState from './ErrorState';
import Logo from './Logo';
import PageLoader from './Loader';

function AccessDenied() {
  return (
    <div className="flex min-h-[65vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-ink-100 bg-white p-7 text-center shadow-card">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
          <ShieldAlert className="h-7 w-7" strokeWidth={1.9} aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-xl font-extrabold tracking-tight text-ink-900">Admins only</h1>
        <p className="mt-2 text-sm leading-6 text-ink-500">
          This verification desk is restricted to CampusBazaar administrators. If you believe
          you should have access, ask the project owner to promote your account.
        </p>
        <Link to="/" className={`${btnPrimary} mt-6`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to campus
        </Link>
      </div>
    </div>
  );
}

export function ProfileErrorScreen({ message, onRetry }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-cream-100 px-4 py-10">
      <Logo />
      <div className="w-full max-w-lg">
        <ErrorState
          title="We could not load your student profile"
          description={message || 'Check your connection and try again. Your account is safe.'}
          onRetry={onRetry}
          retryLabel="Reload profile"
        />
      </div>
    </div>
  );
}

/**
 * Guards student-only routes.
 *  - requireOnboarding (default): redirects incomplete profiles to /onboarding.
 *  - requireAdmin: renders an access-denied screen for non-admin students.
 */
export default function ProtectedRoute({
  children,
  requireOnboarding = true,
  requireAdmin = false,
}) {
  const { user, profile, loading, profileError, reloadProfile } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader label="Checking your student account…" />;
  }

  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/auth" replace state={{ from }} />;
  }

  if (profileError) {
    return <ProfileErrorScreen message={profileError} onRetry={reloadProfile} />;
  }

  if (!profile) {
    return <PageLoader label="Loading your student profile…" />;
  }

  if (requireOnboarding && !profile.onboarding_completed) {
    return <Navigate to="/onboarding" replace />;
  }

  if (requireAdmin && !profile.is_admin) {
    return <AccessDenied />;
  }

  return children;
}
