import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { clearPasswordRecovery, supabase } from '../lib/supabase';
import { apiGetMyProfile, isApiEnabled } from '../lib/api';
import { getErrorMessage } from '../lib/helpers';

const AuthContext = createContext(null);

/**
 * Returns the signed-in student's profile row. The database trigger normally
 * creates it on signup; this fallback keeps the app usable if a row is missing.
 */
async function fetchOrCreateProfile(authUser) {
  if (isApiEnabled) {
    // FastAPI loads (or safely creates) the signed-in student's profile.
    const { data, error } = await apiGetMyProfile();
    if (error) throw error;
    if (data) return data;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (error) throw error;
  if (data) return data;

  const email = String(authUser.email || '').toLowerCase();
  const metadataName = String(authUser.user_metadata?.full_name || '').trim();
  const fallbackName = metadataName || email.split('@')[0] || 'Student';

  const { data: created, error: insertError } = await supabase
    .from('profiles')
    .insert({
      id: authUser.id,
      email,
      full_name: fallbackName.slice(0, 100),
    })
    .select('*')
    .single();

  if (!insertError && created) return created;

  // A trigger or a concurrent request may have created the row between our
  // select and insert. Try reading it once more before surfacing the error.
  const { data: retried, error: retryError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (!retryError && retried) return retried;
  throw insertError || retryError || new Error('Could not load your profile.');
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const profileRequestRef = useRef(0);

  // 1. Keep the Supabase auth user in sync with the session.
  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.session?.user ?? null);
        setInitializing(false);
      })
      .catch(() => {
        if (!active) return;
        setInitializing(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setInitializing(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const loadProfile = useCallback(async (authUser, { silent = false } = {}) => {
    const requestId = profileRequestRef.current + 1;
    profileRequestRef.current = requestId;

    if (!silent) {
      setProfileLoading(true);
      setProfileError(null);
    }

    try {
      const data = await fetchOrCreateProfile(authUser);
      if (profileRequestRef.current === requestId) {
        setProfile(data);
        setProfileError(null);
      }
      return data;
    } catch (error) {
      console.error('Profile load failed:', error);
      if (!silent && profileRequestRef.current === requestId) {
        setProfile(null);
        setProfileError(getErrorMessage(error, 'We could not load your profile.'));
      }
      return null;
    } finally {
      if (profileRequestRef.current === requestId) {
        setProfileLoading(false);
      }
    }
  }, []);

  // 2. Load the profile whenever the auth user changes.
  useEffect(() => {
    if (!user?.id) {
      profileRequestRef.current += 1;
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }

    setProfile(null);
    loadProfile(user, { silent: false });
  }, [user?.id, loadProfile]);

  /** Silently refresh the current profile after edits, uploads or reviews. */
  const refreshProfile = useCallback(async () => {
    if (!user) return null;
    return loadProfile(user, { silent: true });
  }, [user, loadProfile]);

  /** Retry button for the profile error screen. */
  const reloadProfile = useCallback(async () => {
    if (!user) return null;
    return loadProfile(user, { silent: false });
  }, [user, loadProfile]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    clearPasswordRecovery();
    setUser(null);
    setProfile(null);
    setProfileError(null);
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
