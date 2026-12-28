import { useEffect } from 'react';
import {
  BrowserRouter,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import BottomNav from './components/BottomNav';
import Navbar, { MobileHeader } from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import AdminPanel from './pages/AdminPanel';
import Auth from './pages/Auth';
import CreatePost from './pages/CreatePost';
import Home from './pages/Home';
import ListingDetail from './pages/ListingDetail';
import NotFound from './pages/NotFound';
import Onboarding from './pages/Onboarding';
import Profile from './pages/Profile';
import Requests from './pages/Requests';
import Tutors from './pages/Tutors';
import Vault from './pages/Vault';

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
        <BrowserRouter>
          <ScrollToTop />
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
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
