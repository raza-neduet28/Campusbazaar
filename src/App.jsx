import { lazy, Suspense, useEffect } from 'react';
import {
  BrowserRouter,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import BottomNav from './components/BottomNav';
import PageLoader from './components/Loader';
import Navbar, { MobileHeader } from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

// Route-level code splitting keeps the first mobile load small: each page
// (and its icons/forms) only downloads when the student opens it.
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const Auth = lazy(() => import('./pages/Auth'));
const CreatePost = lazy(() => import('./pages/CreatePost'));
const Home = lazy(() => import('./pages/Home'));
const ListingDetail = lazy(() => import('./pages/ListingDetail'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Profile = lazy(() => import('./pages/Profile'));
const Requests = lazy(() => import('./pages/Requests'));
const Tutors = lazy(() => import('./pages/Tutors'));
const Vault = lazy(() => import('./pages/Vault'));

/**
 * Scrolls to the top whenever the route changes. Hash links (for example
 * /profile#verification) are left to the page so it can scroll once its
 * content has rendered.
 */
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

/** Shared chrome for every signed-in, onboarded student page. */
function AppShell() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-cream-100">
      <Navbar />
      <MobileHeader />
      <main className="flex-1 pb-28 md:pb-12">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        {/* Keep router updates synchronous so controls mirrored in local state
            (like the Create Post tabs) switch in one paint instead of briefly
            reverting to the previous URL values during a transition. */}
        <BrowserRouter useTransitions={false}>
          <ScrollToTop />
          <Suspense fallback={<PageLoader />}>
            <Routes>
            {/* Standalone sign-in / sign-up screen (redirects when signed in). */}
            <Route path="/auth" element={<Auth />} />

            {/* Onboarding has its own header and only needs an account + profile. */}
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute requireOnboarding={false}>
                  <Onboarding />
                </ProtectedRoute>
              }
            />

            {/* Signed-in app shell — requires a completed onboarding profile. */}
            <Route
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Home />} />
              <Route path="/tutors" element={<Tutors />} />
              <Route path="/vault" element={<Vault />} />
              <Route path="/requests" element={<Requests />} />
              <Route
                path="/requests/:id"
                element={<ListingDetail kind="request" />}
              />
              <Route path="/create" element={<CreatePost />} />
              <Route path="/listings/:id" element={<ListingDetail kind="listing" />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/students/:id" element={<Profile />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminPanel />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
