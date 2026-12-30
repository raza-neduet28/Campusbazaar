import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LockKeyhole,
  Mail,
  MailCheck,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../lib/api';
import { cn, getErrorMessage } from '../lib/helpers';
import {
  btnPrimary,
  errorTextClass,
  inputClass,
  inputErrorClass,
  labelClass,
} from '../lib/styles';
import Logo from '../components/Logo';
import { Spinner } from '../components/Loader';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function friendlyAuthError(message) {
  const raw = String(message || '').trim();
  const lower = raw.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email or password is incorrect. Please try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email first — check your inbox for the verification link.';
  }
  if (lower.includes('already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('password should be at least')) {
    return 'Password is too short. Use at least 8 characters.';
  }
  if (lower.includes('different from the old password') || lower.includes('should be different')) {
    return 'Choose a password that is different from your current one.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
    return 'Enter a valid email address.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network error. Check your internet connection and try again.';
  }
  return raw || 'Something went wrong. Please try again.';
}

const HIGHLIGHTS = [
  {
    icon: BadgeCheck,
    title: 'Verified student trust',
    text: 'Instant verification with a .edu.pk email, or a quick Student ID check.',
  },
  {
    icon: MessageCircle,
    title: 'Direct WhatsApp connect',
    text: 'Message buyers, sellers and tutors with a ready-to-send campus intro.',
  },
  {
    icon: GraduationCap,
    title: 'Try before you book',
    text: 'Peer tutors offer a free 15-minute demo so you can find the right fit.',
  },
];

function AuthInput({ icon: Icon, rightSlot, error, ...props }) {
  return (
    <div className="relative">
      {Icon ? (
        <Icon
          className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400"
          strokeWidth={2}
          aria-hidden="true"
        />
      ) : null}
      <input
        {...props}
        className={cn(inputClass, Icon && 'pl-10', rightSlot && 'pr-11', error && inputErrorClass)}
      />
      {rightSlot ? (
        <div className="absolute inset-y-0 right-1.5 flex items-center">{rightSlot}</div>
      ) : null}
    </div>
  );
}

function readResetTokenFromUrl() {
  const query = new URLSearchParams(window.location.search);
  return query.get('reset_token') || '';
}

export default function Auth() {
  const { user, signInWithSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const redirectTo = from && from !== '/auth' ? from : '/';

  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [resetSentTo, setResetSentTo] = useState('');
  const [devResetLink, setDevResetLink] = useState('');
  const [resetToken, setResetToken] = useState(() => readResetTokenFromUrl());
  const [recovery, setRecovery] = useState(() => Boolean(readResetTokenFromUrl()));
  const [resending, setResending] = useState(false);

  // The reset email links to /auth?reset_token=… — keep the page on "choose a
  // new password" instead of redirecting to the app.
  useEffect(() => {
    const token = readResetTokenFromUrl();
    if (token) {
      setResetToken(token);
      setRecovery(true);
    }
  }, [location.search]);

  // Surface errors passed back on the URL (legacy confirmation links).
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const query = new URLSearchParams(window.location.search);
    const description = hash.get('error_description') || query.get('error_description');
    const errorCode = hash.get('error_code') || query.get('error_code');
    if (description || errorCode) {
      const text = (description || 'The sign-in link is invalid or has expired. Please try again.')
        .replace(/\+/g, ' ')
        .replace(/\.+$/, '.');
      setBanner({ type: 'error', text });
      setMode('login');
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  if (user && !recovery) {
    return <Navigate to={redirectTo} replace />;
  }

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (banner?.type === 'error') setBanner(null);
  };

  const switchMode = (nextMode) => {
    if (submitting) return;
    setMode(nextMode);
    setErrors({});
    setBanner(null);
    setPendingEmail('');
    setResetSentTo('');
    setDevResetLink('');
  };

  const validate = () => {
    const nextErrors = {};
    const email = form.email.trim().toLowerCase();

    if (!recovery && !EMAIL_PATTERN.test(email)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!isForgot) {
      if (!form.password) {
        nextErrors.password = recovery ? 'Enter a new password.' : 'Enter your password.';
      } else if ((isSignup || recovery) && form.password.length < 8) {
        nextErrors.password = 'Use at least 8 characters for your password.';
      }
    }

    if (isSignup && form.fullName.trim().length < 2) {
      nextErrors.fullName = 'Enter your full name.';
    }
    if ((isSignup || recovery) && form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    const email = form.email.trim().toLowerCase();
    setSubmitting(true);
    setBanner(null);

    try {
      if (recovery) {
        const data = await api.auth.resetPassword({
          token: resetToken,
          password: form.password,
        });
        signInWithSession(data);
        setRecovery(false);
        setResetToken('');
        setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
        window.history.replaceState(null, '', window.location.pathname);
        toast.success('Password updated', 'You are signed in with your new password.');
        navigate(redirectTo, { replace: true });
      } else if (isForgot) {
        const data = await api.auth.forgotPassword(email);
        setResetSentTo(email);
        setDevResetLink(data?.reset_url || '');
      } else if (mode === 'login') {
        const data = await api.auth.login({ email, password: form.password });
        signInWithSession(data);
        toast.success('Welcome back!', 'You are signed in to CampusBazaar.');
        navigate(redirectTo, { replace: true });
      } else {
        const data = await api.auth.signup({
          email,
          password: form.password,
          fullName: form.fullName.trim(),
        });
        signInWithSession(data);
        toast.success('Student account created!', 'Let’s set up your university profile.');
        navigate('/onboarding', { replace: true });
      }
    } catch (error) {
      const message = friendlyAuthError(getErrorMessage(error));
      setBanner({ type: 'error', text: message });
      if (mode === 'signup' && message.toLowerCase().includes('already exists')) {
        setErrors((current) => ({ ...current, email: 'This email is already registered.' }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!pendingEmail) return;
    setResending(true);
    try {
      await api.auth.forgotPassword(pendingEmail);
      toast.success('Email sent again', `Check ${pendingEmail} and your spam folder.`);
    } catch (error) {
      toast.error('Could not resend the email', friendlyAuthError(getErrorMessage(error)));
    } finally {
      setResending(false);
    }
  };

  const handleResendReset = async () => {
    if (!resetSentTo) return;
    setResending(true);
    try {
      const data = await api.auth.forgotPassword(resetSentTo);
      setDevResetLink(data?.reset_url || '');
      toast.success('Reset email sent again', `Check ${resetSentTo} and your spam folder.`);
    } catch (error) {
      toast.error('Could not resend the email', friendlyAuthError(getErrorMessage(error)));
    } finally {
      setResending(false);
    }
  };

  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';
  const isRecovery = recovery;
  const cardEyebrow = isRecovery
    ? 'Account recovery'
    : isForgot
      ? 'Password reset'
      : isSignup
        ? 'New here?'
        : 'Student sign in';
  const cardTitle = isRecovery
    ? 'Choose a new password'
    : isForgot
      ? 'Forgot your password?'
      : isSignup
        ? 'Create your account'
        : 'Welcome back';
  const HeaderIcon = isRecovery || isForgot ? KeyRound : isSignup ? UserRound : LockKeyhole;
  const submitIdleLabel = isRecovery
    ? 'Update password'
    : isForgot
      ? 'Send reset link'
      : isSignup
        ? 'Create student account'
        : 'Sign in to CampusBazaar';
  const submitBusyLabel = isRecovery
    ? 'Updating password…'
    : isForgot
      ? 'Sending link…'
      : isSignup
        ? 'Creating account…'
        : 'Signing in…';

  return (
    <div className="min-h-[100dvh] bg-cream-100 lg:grid lg:grid-cols-[1.04fr_0.96fr]">
      {/* Brand storytelling panel — desktop */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 p-10 lg:flex lg:flex-col xl:p-14">
        <div
          className="absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-saffron-400/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-40 -left-24 h-[26rem] w-[26rem] rounded-full bg-emerald-400/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="absolute right-16 top-24 h-40 w-40 rounded-full border border-white/10"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <Logo variant="dark" />
        </div>

        <div className="relative z-10 my-auto max-w-xl py-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-saffron-200 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Karachi’s student-only network
          </span>
          <h1 className="mt-6 text-[2.65rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-white xl:text-[3.1rem]">
            Your campus.
            <br />
            <span className="text-saffron-300">One bazaar.</span>
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-7 text-white/70">
            Buy and sell textbooks, find lab kits, rent hostel space, and book peer tutors —
            all from students at Karachi’s top universities.
          </p>

          <div className="mt-9 space-y-4">
            {HIGHLIGHTS.map((item) => (
              <div key={item.title} className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-saffron-200">
                  <item.icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-white">{item.title}</p>
                  <p className="mt-0.5 text-[13px] leading-5 text-white/55">{item.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white/80">
                <GraduationCap className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
                Peer tutoring
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-saffron-400 px-2.5 py-1 text-[10px] font-extrabold text-ink-950">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Free 15-min Demo
              </span>
            </div>
            <p className="mt-3 text-sm font-extrabold tracking-tight text-white">
              Calculus II & Linear Algebra — KU Library / Online
            </p>
            <div className="mt-2 flex items-center justify-between">
              <p className="text-lg font-extrabold text-white">
                Rs. 1,200 <span className="text-xs font-semibold text-white/55">/ hour</span>
              </p>
              <div className="flex items-center gap-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-saffron-400 text-[9px] font-extrabold text-ink-950">
                  BA
                </span>
                <span className="text-[11px] font-semibold text-white/70">Bilal · KU</span>
                <BadgeCheck className="h-4 w-4 text-saffron-300" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">
            Built for students at
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {['NED', 'KU', 'SSUET', 'FAST', 'IBA', 'Bahria'].map((university) => (
              <span
                key={university}
                className="rounded-lg border border-white/10 bg-white/[0.07] px-2.5 py-1.5 text-[11px] font-extrabold tracking-wide text-white/75"
              >
                {university}
              </span>
            ))}
          </div>
        </div>
      </aside>

      {/* Form panel */}
      <main className="relative flex min-h-[100dvh] flex-col lg:justify-center lg:px-10 lg:py-12 xl:px-16">
        <div className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 px-5 pb-16 pt-6 lg:hidden">
          <div
            className="absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
            aria-hidden="true"
          />
          <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-saffron-400/20 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <Logo variant="dark" />
            <h1 className="mt-7 max-w-sm text-[1.85rem] font-extrabold leading-[1.12] tracking-[-0.035em] text-white">
              Your campus. <span className="text-saffron-300">One bazaar.</span>
            </h1>
            <p className="mt-2.5 max-w-sm text-sm leading-6 text-white/70">
              Books, kits, hostel space and peer tutors — from verified Karachi students.
            </p>
          </div>
        </div>

        <div className="relative mx-auto -mt-9 w-full max-w-md px-4 pb-10 sm:px-0 lg:mt-0 lg:max-w-[26.5rem] lg:px-0 lg:pb-0">
          <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-[0_24px_70px_-30px_rgba(9,35,26,0.45)] sm:p-7">
            {resetSentTo ? (
              <div className="py-2 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <MailCheck className="h-7 w-7" strokeWidth={1.9} aria-hidden="true" />
                </div>
                <h2 className="mt-5 text-xl font-extrabold tracking-tight text-ink-900">
                  Check your inbox
                </h2>
                <p className="mt-2 text-sm leading-6 text-ink-500">
                  If an account exists for{' '}
                  <span className="font-bold text-ink-800">{resetSentTo}</span>, we sent a
                  secure link to reset your password. Open it in the same browser to choose a
                  new password.
                </p>
                <div className="mt-4 rounded-2xl bg-cream-100 px-4 py-3 text-left text-xs leading-5 text-ink-500">
                  <span className="font-bold text-ink-700">Can’t find it?</span> Check spam or
                  promotions, and make sure the email address is spelled correctly.
                </div>
                {devResetLink ? (
                  <div className="mt-3 rounded-2xl bg-brand-50 px-4 py-3 text-left text-xs leading-5 text-brand-900 ring-1 ring-inset ring-brand-100">
                    <span className="font-bold">Development mode:</span> email delivery is not
                    configured, so use this link directly.{' '}
                    <a
                      href={devResetLink}
                      className="font-bold underline underline-offset-2"
                    >
                      Open reset link
                    </a>
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={handleResendReset}
                  disabled={resending}
                  className={cn(btnPrimary, 'mt-5 w-full')}
                >
                  {resending ? <Spinner /> : <Mail className="h-4 w-4" aria-hidden="true" />}
                  {resending ? 'Sending…' : 'Resend reset email'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetSentTo('');
                    setMode('login');
                    setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
                  }}
                  className="mt-3 inline-flex min-h-[40px] items-center justify-center rounded-xl px-3 text-sm font-bold text-ink-500 transition hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  Back to sign in
                </button>
              </div>
            ) : pendingEmail ? (
              <div className="py-2 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <MailCheck className="h-7 w-7" strokeWidth={1.9} aria-hidden="true" />
                </div>
                <h2 className="mt-5 text-xl font-extrabold tracking-tight text-ink-900">
                  Check your inbox
                </h2>
                <p className="mt-2 text-sm leading-6 text-ink-500">
                  We sent a confirmation link to{' '}
                  <span className="font-bold text-ink-800">{pendingEmail}</span>. Click it to
                  activate your student account — you’ll set up your university details right
                  after.
                </p>
                <div className="mt-4 rounded-2xl bg-cream-100 px-4 py-3 text-left text-xs leading-5 text-ink-500">
                  <span className="font-bold text-ink-700">Can’t find it?</span> Check spam or
                  promotions, and make sure the email address is spelled correctly.
                </div>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className={cn(btnPrimary, 'mt-5 w-full')}
                >
                  {resending ? <Spinner /> : <Mail className="h-4 w-4" aria-hidden="true" />}
                  {resending ? 'Sending…' : 'Resend confirmation email'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingEmail('');
                    setMode('login');
                    setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
                  }}
                  className="mt-3 inline-flex min-h-[40px] items-center justify-center rounded-xl px-3 text-sm font-bold text-ink-500 transition hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  Back to sign in
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-600">
                      {cardEyebrow}
                    </p>
                    <h2 className="mt-1 text-[1.55rem] font-extrabold leading-tight tracking-[-0.03em] text-ink-900">
                      {cardTitle}
                    </h2>
                  </div>
                  <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 sm:flex">
                    <HeaderIcon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                  </span>
                </div>

                {isForgot || isRecovery ? (
                  <p className="mt-3 text-sm leading-6 text-ink-500">
                    {isRecovery
                      ? 'Your reset link worked. Choose a new password for your CampusBazaar account.'
                      : 'Enter the email linked to your account and we’ll send you a secure link to choose a new password.'}
                  </p>
                ) : null}

                {!isForgot && !isRecovery ? (
                <div
                  className="mt-5 grid grid-cols-2 rounded-2xl bg-cream-100 p-1"
                  role="tablist"
                  aria-label="Sign in or sign up"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isSignup}
                    onClick={() => switchMode('login')}
                    className={cn(
                      'min-h-[40px] rounded-xl px-3 py-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                      !isSignup
                        ? 'bg-white text-ink-900 shadow-sm'
                        : 'text-ink-500 hover:text-ink-800',
                    )}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isSignup}
                    onClick={() => switchMode('signup')}
                    className={cn(
                      'min-h-[40px] rounded-xl px-3 py-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                      isSignup
                        ? 'bg-white text-ink-900 shadow-sm'
                        : 'text-ink-500 hover:text-ink-800',
                    )}
                  >
                    Sign up
                  </button>
                </div>
                ) : null}

                {banner ? (
                  <div
                    role="alert"
                    className={cn(
                      'mt-4 flex items-start gap-2.5 rounded-2xl px-3.5 py-3 text-xs font-medium leading-5',
                      banner.type === 'error'
                        ? 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-100'
                        : 'bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-100',
                    )}
                  >
                    {banner.type === 'error' ? (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{banner.text}</span>
                  </div>
                ) : null}

                <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                  {isSignup ? (
                    <div>
                      <label htmlFor="auth-full-name" className={labelClass}>
                        Full name
                      </label>
                      <AuthInput
                        id="auth-full-name"
                        name="fullName"
                        type="text"
                        icon={UserRound}
                        autoComplete="name"
                        placeholder="e.g. Ayesha Siddiqui"
                        value={form.fullName}
                        onChange={updateField('fullName')}
                        error={errors.fullName}
                        aria-invalid={Boolean(errors.fullName)}
                        aria-describedby={errors.fullName ? 'auth-full-name-error' : undefined}
                        disabled={submitting}
                      />
                      {errors.fullName ? (
                        <p id="auth-full-name-error" className={errorTextClass}>
                          {errors.fullName}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {!isRecovery ? (
                  <div>
                    <label htmlFor="auth-email" className={labelClass}>
                      Email address
                    </label>
                    <AuthInput
                      id="auth-email"
                      name="email"
                      type="email"
                      icon={Mail}
                      inputMode="email"
                      autoComplete="email"
                      placeholder="you@university.edu.pk"
                      value={form.email}
                      onChange={updateField('email')}
                      error={errors.email}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? 'auth-email-error' : undefined}
                      disabled={submitting}
                    />
                    {errors.email ? (
                      <p id="auth-email-error" className={errorTextClass}>
                        {errors.email}
                      </p>
                    ) : null}
                  </div>
                  ) : null}

                  {!isForgot ? (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="auth-password" className={labelClass}>
                        {isRecovery ? 'New password' : 'Password'}
                      </label>
                      {!isSignup && !isRecovery ? (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          disabled={submitting}
                          className="-mt-1.5 mb-1.5 rounded-md px-1 text-[11px] font-bold text-brand-700 underline-offset-2 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-60"
                        >
                          Forgot password?
                        </button>
                      ) : null}
                    </div>
                    <AuthInput
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      icon={LockKeyhole}
                      autoComplete={isSignup || isRecovery ? 'new-password' : 'current-password'}
                      placeholder={
                        isSignup || isRecovery ? 'At least 8 characters' : 'Your password'
                      }
                      value={form.password}
                      onChange={updateField('password')}
                      error={errors.password}
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={errors.password ? 'auth-password-error' : undefined}
                      disabled={submitting}
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowPassword((visible) => !visible)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-400 transition hover:bg-ink-50 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          tabIndex={-1}
                        >
                          {showPassword ? (
                            <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                          ) : (
                            <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                          )}
                        </button>
                      }
                    />
                    {errors.password ? (
                      <p id="auth-password-error" className={errorTextClass}>
                        {errors.password}
                      </p>
                    ) : null}
                  </div>
                  ) : null}

                  {isSignup || isRecovery ? (
                    <div>
                      <label htmlFor="auth-confirm-password" className={labelClass}>
                        Confirm {isRecovery ? 'new password' : 'password'}
                      </label>
                      <AuthInput
                        id="auth-confirm-password"
                        name="confirmPassword"
                        type={showConfirm ? 'text' : 'password'}
                        icon={LockKeyhole}
                        autoComplete="new-password"
                        placeholder="Re-enter your password"
                        value={form.confirmPassword}
                        onChange={updateField('confirmPassword')}
                        error={errors.confirmPassword}
                        aria-invalid={Boolean(errors.confirmPassword)}
                        aria-describedby={
                          errors.confirmPassword ? 'auth-confirm-password-error' : undefined
                        }
                        disabled={submitting}
                        rightSlot={
                          <button
                            type="button"
                            onClick={() => setShowConfirm((visible) => !visible)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-400 transition hover:bg-ink-50 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                            aria-label={showConfirm ? 'Hide password' : 'Show password'}
                            tabIndex={-1}
                          >
                            {showConfirm ? (
                              <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                            ) : (
                              <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                            )}
                          </button>
                        }
                      />
                      {errors.confirmPassword ? (
                        <p id="auth-confirm-password-error" className={errorTextClass}>
                          {errors.confirmPassword}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {isSignup ? (
                    <div className="flex items-start gap-2.5 rounded-2xl bg-brand-50/80 px-3.5 py-3 text-xs leading-5 text-brand-900 ring-1 ring-inset ring-brand-100">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                      <span>
                        <span className="font-bold">Get verified instantly</span> with a{' '}
                        <span className="font-bold">.edu.pk</span> university email. Using a
                        personal email? You can upload your Student ID from your profile instead.
                      </span>
                    </div>
                  ) : null}

                  <button type="submit" disabled={submitting} className={cn(btnPrimary, 'w-full')}>
                    {submitting ? <Spinner /> : null}
                    {submitting ? submitBusyLabel : submitIdleLabel}
                    {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
                  </button>
                </form>

                {isRecovery ? null : isForgot ? (
                  <p className="mt-4 text-center text-xs leading-5 text-ink-500">
                    Remembered your password?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="min-h-[32px] rounded-md px-1 font-bold text-brand-700 underline-offset-4 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      Back to sign in
                    </button>
                  </p>
                ) : (
                  <p className="mt-4 text-center text-xs leading-5 text-ink-500">
                    {isSignup ? 'Already have an account?' : 'New to CampusBazaar?'}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode(isSignup ? 'login' : 'signup')}
                      className="min-h-[32px] rounded-md px-1 font-bold text-brand-700 underline-offset-4 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      {isSignup ? 'Sign in instead' : 'Create a student account'}
                    </button>
                  </p>
                )}

              </>
            )}
          </div>

          <p className="mt-5 px-2 text-center text-[11px] leading-5 text-ink-400">
            By continuing, you agree to keep campus meetups safe and respectful.{' '}
            <Link
              to="/"
              className="font-semibold text-ink-600 underline-offset-2 hover:underline"
            >
              CampusBazaar
            </Link>{' '}
            is for Karachi university students.
          </p>
        </div>
      </main>
    </div>
  );
}
