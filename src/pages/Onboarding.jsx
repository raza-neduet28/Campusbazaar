import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  ChevronDown,
  GraduationCap,
  LogOut,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import Logo from '../components/Logo';
import { Spinner } from '../components/Loader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SEMESTERS, UNIVERSITIES, WHATSAPP_PREFIX } from '../lib/constants';
import {
  cn,
  formatPakInput,
  getErrorMessage,
  isValidPakMobile,
  toCanonicalPakPhone,
} from '../lib/helpers';
import {
  btnGhost,
  btnPrimary,
  btnSecondary,
  errorTextClass,
  helpClass,
  inputClass,
  inputErrorClass,
  labelClass,
  selectClass,
} from '../lib/styles';
import { supabase } from '../lib/supabase';

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className={errorTextClass} role="alert">
      {message}
    </p>
  );
}

export default function Onboarding() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    fullName: profile?.full_name || user?.user_metadata?.full_name || '',
    university: profile?.university || '',
    department: profile?.department || '',
    semester: profile?.semester || '',
    whatsapp: formatPakInput(profile?.whatsapp || ''),
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (profile?.onboarding_completed) {
    return <Navigate to="/" replace />;
  }

  const isEduEmail = /\.edu\.pk$/i.test(user?.email || '');
  const emailVerified = Boolean(profile?.is_verified && profile?.verification_method === 'edu_email');

  const updateField = (field) => (event) => {
    const raw = event.target.value;
    setForm((current) => ({
      ...current,
      [field]: field === 'whatsapp' ? formatPakInput(raw) : raw,
    }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validateStepOne = () => {
    const nextErrors = {};
    if (form.fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.';
    if (!UNIVERSITIES.includes(form.university)) {
      nextErrors.university = 'Choose your university.';
    }
    if (form.department.trim().length < 2) {
      nextErrors.department = 'Enter your department or faculty.';
    }
    if (!SEMESTERS.includes(form.semester)) nextErrors.semester = 'Choose your current semester.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateStepTwo = () => {
    const nextErrors = {};
    if (!isValidPakMobile(form.whatsapp)) {
      nextErrors.whatsapp = 'Enter a valid Pakistani mobile number, e.g. 300 1234567.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleContinue = (event) => {
    event.preventDefault();
    if (validateStepOne()) {
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleComplete = async (event) => {
    event.preventDefault();
    if (!validateStepTwo()) return;

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: form.fullName.trim(),
          university: form.university,
          department: form.department.trim(),
          semester: form.semester,
          whatsapp: toCanonicalPakPhone(form.whatsapp),
          onboarding_completed: true,
        })
        .eq('id', user.id);

      if (error) throw error;

      await refreshProfile();
      toast.success(
        'Profile ready!',
        isEduEmail
          ? 'Your .edu.pk email unlocked the Verified Student badge.'
          : 'Welcome to CampusBazaar. Add your Student ID any time to get verified.',
      );
      navigate('/', { replace: true });
    } catch (error) {
      console.error('Onboarding failed:', error);
      toast.error('Could not save your profile', getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/auth', { replace: true });
    } catch (error) {
      toast.error('Could not sign out', getErrorMessage(error));
    }
  };

  return (
    <div className="min-h-[100dvh] bg-cream-100">
      <header className="border-b border-ink-100/80 bg-cream-100/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-4 sm:h-[72px] sm:px-6">
          <Logo />
          <div className="flex items-center gap-1.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-ink-100 bg-white px-3 py-1.5 text-[11px] font-bold text-ink-500 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
              Profile setup
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className={cn(btnGhost, 'min-h-[38px] px-2.5 text-xs')}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-4 pb-12 pt-7 sm:px-6 sm:pt-10">
        <div className="text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-[0_10px_24px_-10px_rgba(24,94,67,0.7)]">
            <GraduationCap className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-[1.7rem] font-extrabold leading-tight tracking-[-0.035em] text-ink-900 sm:text-3xl">
            Set up your student profile
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-500">
            This helps classmates find you by campus and lets them know who they’re dealing
            with. It takes less than a minute.
          </p>
        </div>

        <div className="mt-7">
          <div className="flex items-center gap-3">
            {[1, 2].map((number) => (
              <div key={number} className="flex flex-1 items-center gap-3">
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition',
                    step > number
                      ? 'bg-brand-600 text-white'
                      : step === number
                        ? 'bg-brand-600 text-white ring-4 ring-brand-100'
                        : 'bg-white text-ink-400 ring-1 ring-ink-200',
                  )}
                >
                  {step > number ? <Check className="h-4 w-4" strokeWidth={2.8} aria-hidden="true" /> : number}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'text-[11px] font-extrabold uppercase tracking-[0.12em]',
                      step >= number ? 'text-brand-700' : 'text-ink-400',
                    )}
                  >
                    Step {number} of 2
                  </p>
                  <p
                    className={cn(
                      'truncate text-xs font-bold',
                      step >= number ? 'text-ink-800' : 'text-ink-400',
                    )}
                  >
                    {number === 1 ? 'Academic details' : 'WhatsApp & verification'}
                  </p>
                </div>
                {number === 1 ? (
                  <span
                    className={cn(
                      'hidden h-1 flex-1 rounded-full sm:block',
                      step > 1 ? 'bg-brand-500' : 'bg-ink-200',
                    )}
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 rounded-3xl border border-ink-100 bg-white p-5 shadow-card sm:p-7">
          {step === 1 ? (
            <form onSubmit={handleContinue} noValidate>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <UserRound className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold tracking-tight text-ink-900">
                    Tell us about your studies
                  </h2>
                  <p className="mt-0.5 text-xs leading-5 text-ink-500">
                    Use the same details you’d share with a classmate.
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="onboarding-name" className={labelClass}>
                    Full name
                  </label>
                  <input
                    id="onboarding-name"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g. Ayesha Siddiqui"
                    value={form.fullName}
                    onChange={updateField('fullName')}
                    disabled={submitting}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? 'onboarding-name-error' : undefined}
                    className={cn(inputClass, errors.fullName && inputErrorClass)}
                  />
                  <FieldError id="onboarding-name-error" message={errors.fullName} />
                </div>

                <div>
                  <label htmlFor="onboarding-university" className={labelClass}>
                    University
                  </label>
                  <div className="relative">
                    <Building2
                      className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <select
                      id="onboarding-university"
                      value={form.university}
                      onChange={updateField('university')}
                      disabled={submitting}
                      aria-invalid={Boolean(errors.university)}
                      aria-describedby={errors.university ? 'onboarding-university-error' : undefined}
                      className={cn(
                        selectClass,
                        'pl-10',
                        !form.university && 'text-ink-400',
                        errors.university && inputErrorClass,
                      )}
                    >
                      <option value="" disabled>
                        Select your university
                      </option>
                      {UNIVERSITIES.map((university) => (
                        <option key={university} value={university}>
                          {university === 'Other' ? 'Other university / institute' : university}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  </div>
                  <FieldError id="onboarding-university-error" message={errors.university} />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="onboarding-department" className={labelClass}>
                      Department / faculty
                    </label>
                    <input
                      id="onboarding-department"
                      type="text"
                      placeholder="e.g. Computer Science"
                      value={form.department}
                      onChange={updateField('department')}
                      disabled={submitting}
                      aria-invalid={Boolean(errors.department)}
                      aria-describedby={errors.department ? 'onboarding-department-error' : undefined}
                      className={cn(inputClass, errors.department && inputErrorClass)}
                    />
                    <FieldError id="onboarding-department-error" message={errors.department} />
                  </div>

                  <div>
                    <label htmlFor="onboarding-semester" className={labelClass}>
                      Semester
                    </label>
                    <div className="relative">
                      <select
                        id="onboarding-semester"
                        value={form.semester}
                        onChange={updateField('semester')}
                        disabled={submitting}
                        aria-invalid={Boolean(errors.semester)}
                        aria-describedby={errors.semester ? 'onboarding-semester-error' : undefined}
                        className={cn(
                          selectClass,
                          !form.semester && 'text-ink-400',
                          errors.semester && inputErrorClass,
                        )}
                      >
                        <option value="" disabled>
                          Select semester
                        </option>
                        {SEMESTERS.map((semester) => (
                          <option key={semester} value={semester}>
                            {semester}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    </div>
                    <FieldError id="onboarding-semester-error" message={errors.semester} />
                  </div>
                </div>
              </div>

              <button type="submit" className={cn(btnPrimary, 'mt-6 w-full')}>
                Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleComplete} noValidate>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Phone className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold tracking-tight text-ink-900">
                    How should classmates reach you?
                  </h2>
                  <p className="mt-0.5 text-xs leading-5 text-ink-500">
                    Your WhatsApp number is only shown to signed-in students when you post.
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="onboarding-whatsapp" className={labelClass}>
                  WhatsApp number
                </label>
                <div
                  className={cn(
                    'flex items-stretch overflow-hidden rounded-xl border border-ink-200 bg-white shadow-sm transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10',
                    errors.whatsapp && 'border-rose-300 focus-within:border-rose-500 focus-within:ring-rose-500/10',
                  )}
                >
                  <span className="flex select-none items-center gap-1.5 border-r border-ink-100 bg-cream-100 px-3.5 text-sm font-extrabold text-ink-700">
                    <span className="text-[15px] leading-none" aria-hidden="true">
                      🇵🇰
                    </span>
                    {WHATSAPP_PREFIX}
                  </span>
                  <input
                    id="onboarding-whatsapp"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="300 1234567"
                    value={form.whatsapp}
                    onChange={updateField('whatsapp')}
                    disabled={submitting}
                    maxLength={12}
                    aria-invalid={Boolean(errors.whatsapp)}
                    aria-describedby={
                      errors.whatsapp ? 'onboarding-whatsapp-error' : 'onboarding-whatsapp-help'
                    }
                    className="min-w-0 flex-1 border-0 bg-transparent px-3.5 py-2.5 text-sm font-semibold tracking-wide text-ink-900 placeholder:font-medium placeholder:text-ink-400 focus:outline-none focus:ring-0 disabled:bg-ink-50"
                  />
                </div>
                <FieldError id="onboarding-whatsapp-error" message={errors.whatsapp} />
                {!errors.whatsapp ? (
                  <p id="onboarding-whatsapp-help" className={helpClass}>
                    Pakistani mobile number — we’ll format it as{' '}
                    <span className="font-semibold text-ink-600">
                      +92 {form.whatsapp || '300 1234567'}
                    </span>
                    .
                  </p>
                ) : null}
              </div>

              <div className="mt-5 rounded-2xl border border-ink-100 bg-cream-100/70 p-4">
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                      emailVerified || isEduEmail
                        ? 'bg-brand-100 text-brand-700'
                        : 'bg-saffron-100 text-saffron-800',
                    )}
                  >
                    {emailVerified || isEduEmail ? (
                      <BadgeCheck className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-ink-900">
                      {emailVerified || isEduEmail
                        ? 'Verified Student badge unlocked'
                        : 'Student ID verification'}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-ink-500">
                      {emailVerified || isEduEmail ? (
                        <>
                          You signed up with{' '}
                          <span className="font-semibold text-ink-700">{user?.email}</span>. A{' '}
                          <span className="font-bold">.edu.pk</span> email verifies your profile
                          automatically.
                        </>
                      ) : (
                        <>
                          You signed up with{' '}
                          <span className="font-semibold text-ink-700">{user?.email}</span>.
                          After this step, upload a photo of your Student ID from your Profile.
                          An admin will review it, and once approved you’ll get the Verified
                          Student badge and can reply to Wanted Board requests.
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setErrors({});
                  }}
                  disabled={submitting}
                  className={cn(btnSecondary, 'sm:w-auto')}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </button>
                <button type="submit" disabled={submitting} className={cn(btnPrimary, 'flex-1')}>
                  {submitting ? <Spinner /> : <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />}
                  {submitting ? 'Saving your profile…' : 'Complete profile'}
                </button>
              </div>
            </form>
          )}
        </div>

        <p className="mt-5 text-center text-[11px] leading-5 text-ink-400">
          Signed in as <span className="font-semibold text-ink-600">{user?.email}</span>. You can
          edit these details any time from your profile.
        </p>
      </main>
    </div>
  );
}
