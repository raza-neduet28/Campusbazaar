import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref') &&
    supabaseAnonKey !== 'your-anon-public-key',
);

// The fallback values only exist so that importing this module never throws
// when the app is rendered behind the friendly "Setup required" screen.
const clientUrl = isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co';
const clientKey = isSupabaseConfigured ? supabaseAnonKey : 'placeholder-anon-key';

export const supabase = createClient(clientUrl, clientKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
});

// ---------------------------------------------------------------------------
// Password-recovery tracking
// ---------------------------------------------------------------------------
// Supabase emits PASSWORD_RECOVERY only once, right after a reset link is
// exchanged for a session. Registering this listener at module load (before
// React mounts) makes sure we never miss it, and the pending flag lets the
// Auth page open straight into "choose a new password" mode even if it mounts
// after the event has already fired.
let passwordRecoveryPending = false;
const passwordRecoveryListeners = new Set();

supabase.auth.onAuthStateChange((event) => {
  if (event !== 'PASSWORD_RECOVERY') return;
  passwordRecoveryPending = true;
  passwordRecoveryListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // A UI listener failing should never break the auth callback.
    }
  });
});

export function isPasswordRecoveryPending() {
  return passwordRecoveryPending;
}

export function clearPasswordRecovery() {
  passwordRecoveryPending = false;
}

/** Subscribe to recovery-mode changes. Calls `listener` immediately once. */
export function subscribeToPasswordRecovery(listener) {
  passwordRecoveryListeners.add(listener);
  listener();
  return () => {
    passwordRecoveryListeners.delete(listener);
  };
}
