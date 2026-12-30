import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import api, { AUTH_EVENT, getToken } from '../lib/api';
import { getErrorMessage } from '../lib/helpers';

const AuthContext = createContext(null);

function sessionFromResponse(data) {
  return {
    user: data?.user ?? null,
    profile: data?.profile ?? null,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const profileRequestRef = useRef(0);
  const authRequestRef = useRef(0);

  /**
   * Load the session (JWT from localStorage) and the latest profile from the
   * API. The JWT is the source of truth; an expired/invalid token is cleared by
   * the API client and simply results in a signed-out state.
   */
  const restoreSession = useCallback(async ({ silent = false } = {}) => {
    const requestId = authRequestRef.current + 1;
    authRequestRef.current = requestId;

    if (!getToken()) {
      if (authRequestRef.current === requestId) {
        setUser(null);
        setProfile(null);
        setProfileError(null);
        setProfileLoading(false);
        setInitializing(false);
      }
      return null;
    }

    if (!silent) {
      setProfileLoading(true);
      setProfileError(null);
    }

    try {
      const data = await api.auth.me();
      if (authRequestRef.current !== requestId) return null;
      const session = sessionFromResponse(data);
      setUser(session.user);
      setProfile(session.profile);
      setProfileError(null);
      return session;
    } catch (error) {
      if (authRequestRef.current !== requestId) return null;
      // 401s already cleared the stored token; other failures (offline etc.)
      // keep the token so the student can retry.
      if (error?.status === 401 || !getToken()) {
        setUser(null);
        setProfile(null);
      }
      if (!silent) {
        setProfileError(getErrorMessage(error, 'We could not load your profile.'));
      }
      return null;
    } finally {
      if (authRequestRef.current === requestId) {
        setProfileLoading(false);
        setInitializing(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    restoreSession().then((session) => {
      if (!active) return;
      if (session) {
        setUser(session.user);
        setProfile(session.profile);
      }
      setInitializing(false);
    });

    const onAuthChange = () => {
      if (!active) return;
      if (!getToken()) {
        authRequestRef.current += 1;
        setUser(null);
        setProfile(null);
        setProfileError(null);
        setProfileLoading(false);
        setInitializing(false);
        return;
      }
      restoreSession({ silent: true });
    };

    const onStorage = (event) => {
      if (event.key === 'campusbazaar.auth.token') onAuthChange();
    };
    window.addEventListener(AUTH_EVENT, onAuthChange);
    window.addEventListener('storage', onStorage);

    return () => {
      active = false;
      window.removeEventListener(AUTH_EVENT, onAuthChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [restoreSession]);

  /**
   * Adopt the session returned by login / signup / reset-password. Called by
   * the Auth page right after a successful API call so the app updates without
   * waiting for a token event round-trip.
   */
  const signInWithSession = useCallback((data) => {
    authRequestRef.current += 1;
    const session = sessionFromResponse(data);
    setUser(session.user);
    setProfile(session.profile);
    setProfileError(null);
    setProfileLoading(false);
    setInitializing(false);
    return session;
  }, []);

  /** Silently refresh the current profile after edits, uploads or reviews. */
  const refreshProfile = useCallback(async () => {
    if (!getToken()) return null;
    const requestId = profileRequestRef.current + 1;
    profileRequestRef.current = requestId;
    try {
      const fresh = await api.profiles.me();
      if (profileRequestRef.current === requestId) {
        setProfile(fresh);
      }
      return fresh;
    } catch (error) {
      if (error?.status === 401) {
        setUser(null);
        setProfile(null);
      }
      return null;
    }
  }, []);

  /** Retry button for the profile error screen. */
  const reloadProfile = useCallback(async () => {
    const session = await restoreSession({ silent: false });
    return session?.profile ?? null;
  }, [restoreSession]);

  const signOut = useCallback(async () => {
    authRequestRef.current += 1;
    profileRequestRef.current += 1;
    await api.auth.signOut().catch(() => {});
    setUser(null);
    setProfile(null);
    setProfileError(null);
    setProfileLoading(false);
  }, []);

  const loading =
    initializing ||
    profileLoading ||
    (Boolean(user) && !profile && !profileError);

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      initializing,
      profileLoading,
      profileError,
      signInWithSession,
      refreshProfile,
      reloadProfile,
      signOut,
      isAdmin: Boolean(profile?.is_admin),
      isVerified: Boolean(profile?.is_verified),
    }),
    [
      user,
      profile,
      loading,
      initializing,
      profileLoading,
      profileError,
      signInWithSession,
      refreshProfile,
      reloadProfile,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
