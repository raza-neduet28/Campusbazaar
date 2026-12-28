import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  GraduationCap,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import FilterSelect from '../components/FilterSelect';
import ListingCard from '../components/ListingCard';
import { ListingGridSkeleton } from '../components/Skeletons';
import { Spinner } from '../components/Loader';
import { useAuth } from '../context/AuthContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { RATE_TYPES, UNIVERSITIES } from '../lib/constants';
import { buildSearchFilter, cn, getErrorMessage } from '../lib/helpers';
import { btnPrimary, btnSecondary, cardClass } from '../lib/styles';
import { supabase } from '../lib/supabase';

const TUTOR_SELECT = `
  id,
  user_id,
  title,
  description,
  category,
  university,
  price,
  image_url,
  subjects_taught,
  rate_type,
  mode,
  offers_free_demo,
  status,
  created_at,
  owner:profiles!listings_user_id_fkey (
    id,
    full_name,
    university,
    is_verified,
    rating_average,
    rating_count,
    contributor_points
  )
`;

const RATE_FILTERS = [
  { value: 'All', label: 'All session types' },
  { value: 'per_hour', label: 'Per Hour' },
  { value: 'per_session', label: 'Per Session' },
  { value: 'crash_course', label: 'Crash Course' },
];

export default function Tutors() {
  const { profile } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [university, setUniversity] = useState('All');
  const [rateType, setRateType] = useState('All');
  const [demoOnly, setDemoOnly] = useState(false);
  const [listings, setListings] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  const searchFilter = useMemo(
    () =>
      buildSearchFilter(debouncedSearch, [
        'title',
        'subjects_taught',
        'description',
      ]),
    [debouncedSearch],
  );

  useEffect(() => {
    let ignore = false;

    const fetchTutors = async () => {
      setLoading(true);
      setError(null);

      let query = supabase
        .from('listings')
        .select(TUTOR_SELECT, { count: 'exact' })
        .eq('status', 'active')
        .eq('category', 'Peer Tutoring');

      if (university !== 'All') query = query.eq('university', university);
      if (rateType !== 'All') query = query.eq('rate_type', rateType);
      if (demoOnly) query = query.eq('offers_free_demo', true);
      if (searchFilter) query = query.or(searchFilter);

      const { data, error: fetchError, count } = await query
        .order('created_at', { ascending: false })
        .limit(60);

      if (ignore) return;

      if (fetchError) {
        console.error('Tutors fetch failed:', fetchError);
        setError(getErrorMessage(fetchError, 'Could not load tutors right now.'));
        setListings([]);
        setTotal(0);
      } else {
        setListings(data || []);
        setTotal(count ?? data?.length ?? 0);
      }
      setLoading(false);
    };

    fetchTutors();
    return () => {
      ignore = true;
    };
  }, [university, rateType, demoOnly, searchFilter, retryKey]);

  const hasFilters =
    university !== 'All' ||
    rateType !== 'All' ||
    demoOnly ||
    searchInput.trim() !== '';
  const activeFilterCount =
    (university !== 'All' ? 1 : 0) +
    (rateType !== 'All' ? 1 : 0) +
    (demoOnly ? 1 : 0);
  const searching =
    searchInput !== debouncedSearch || (loading && searchInput.trim() !== '');

  const resetFilters = () => {
    setSearchInput('');
    setUniversity('All');
    setRateType('All');
    setDemoOnly(false);
  };

  const rateLabel =
    rateType !== 'All'
      ? RATE_FILTERS.find((option) => option.value === rateType)?.label
      : '';

  const resultHeading =
    university !== 'All' && rateLabel
      ? `${rateLabel} tutors at ${university}`
      : university !== 'All'
        ? `Tutors at ${university}`
        : rateLabel
          ? `${rateLabel} tutors`
          : searchInput.trim()
            ? `Tutors matching “${searchInput.trim()}”`
            : 'Peer tutors & exam crash courses';

  return (
    <div className="pb-4">
      <section className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 px-5 pb-7 pt-7 text-white shadow-[0_24px_60px_-30px_rgba(9,35,26,0.65)] sm:px-8 sm:pb-9 sm:pt-9 lg:px-10 lg:py-11">
          <div
            className="absolute inset-0 -z-10 opacity-[0.14]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
            aria-hidden="true"
          />
          <div
            className="absolute -right-24 -top-28 -z-10 h-96 w-96 rounded-full bg-saffron-400/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-36 -left-20 -z-10 h-80 w-80 rounded-full bg-emerald-300/10 blur-3xl"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 items-end gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)] lg:gap-10">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-saffron-200 backdrop-blur">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                Peer Tutoring &amp; Exam Crash Courses
              </span>

              <h1 className="mt-4 max-w-2xl text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-[2.6rem] lg:text-[2.8rem]">
                Learn from students who{' '}
                <span className="text-saffron-300">just aced it.</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70 sm:text-[15px] sm:leading-7">
                Book one-on-one peer tutoring or a focused exam crash course from verified
                students at your university. Try a free 15-minute demo before you commit.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-saffron-400 px-3 py-1.5 text-[11px] font-extrabold text-ink-950">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Free 15-min Demo
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5 text-[11px] font-bold text-white/80">
                  <BadgeCheck className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
                  Verified student tutors
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5 text-[11px] font-bold text-white/80">
                  1-on-1 &amp; crash courses
                </span>
              </div>
            </div>

            <div className="hidden rounded-3xl border border-white/15 bg-white/[0.09] p-5 backdrop-blur-md lg:block">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-saffron-400 text-ink-950">
                <GraduationCap className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
              </span>
              <p className="mt-4 text-base font-extrabold leading-snug tracking-tight text-white">
                Aced a course last semester?
              </p>
              <p className="mt-1.5 text-[13px] leading-5 text-white/60">
                Offer peer tutoring or an exam crash course and earn from what you already know.
              </p>
              <Link
                to="/create?type=listing&category=Peer%20Tutoring"
                className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-brand-900 transition hover:bg-saffron-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300 focus-visible:ring-offset-2 focus-visible:ring-offset-brand-800"
              >
                Offer tutoring
                <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="relative mt-6 sm:mt-7">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-400"
              strokeWidth={2.2}
              aria-hidden="true"
            />
            <input
              id="tutor-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search subject, course or tutor…"
              aria-label="Search tutors by subject, title or description"
              enterKeyHint="search"
              autoComplete="off"
              className="search-input h-[54px] w-full rounded-2xl border border-white/40 bg-white pl-12 pr-12 text-[15px] font-semibold text-ink-900 shadow-[0_16px_35px_-18px_rgba(0,0,0,0.55)] placeholder:font-medium placeholder:text-ink-400 focus:border-saffron-300 focus:outline-none focus:ring-4 focus:ring-saffron-300/25"
            />
            <div className="absolute inset-y-0 right-3 flex items-center">
              {searching ? (
                <Spinner className="h-[18px] w-[18px] text-brand-600" />
              ) : searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-400 transition hover:bg-ink-50 hover:text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  aria-label="Clear search"
                >
                  <X className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-5 w-full max-w-7xl px-4 sm:mt-6 sm:px-6 lg:px-8">
        <div className={cn(cardClass, 'p-3 sm:p-4')}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-ink-700">
              <SlidersHorizontal className="h-4 w-4 text-brand-600" strokeWidth={2.2} aria-hidden="true" />
              Find your tutor
              {activeFilterCount > 0 ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[10px] font-extrabold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDemoOnly((current) => !current)}
                aria-pressed={demoOnly}
                className={cn(
                  'inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                  demoOnly
                    ? 'bg-saffron-100 text-saffron-900 ring-1 ring-inset ring-saffron-300'
                    : 'bg-white text-ink-500 ring-1 ring-inset ring-ink-200 hover:bg-cream-100 hover:text-ink-800',
                )}
              >
                <Sparkles className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                Free 15-min Demo only
              </button>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                  Reset all
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <FilterSelect
              label="University"
              value={university}
              onChange={(event) => setUniversity(event.target.value)}
            >
              <option value="All">All universities</option>
              {UNIVERSITIES.map((item) => (
                <option key={item} value={item}>
                  {item === 'Other' ? 'Other university' : item}
                </option>
              ))}
            </FilterSelect>

            <FilterSelect
              label="Session type"
              value={rateType}
              onChange={(event) => setRateType(event.target.value)}
            >
              {RATE_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </FilterSelect>
          </div>
        </div>

        <div className="mb-4 mt-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-ink-900 sm:text-xl">
              {resultHeading}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-ink-400">
              {loading
                ? 'Finding the right tutor for you…'
                : `${total} active tutor${total === 1 ? '' : 's'}${total > listings.length ? ` · showing first ${listings.length}` : ''}`}
            </p>
          </div>
          <Link
            to="/create?type=listing&category=Peer%20Tutoring"
            className={cn(btnSecondary, 'hidden min-h-[40px] px-3.5 py-2 text-xs sm:inline-flex')}
          >
            <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
            Offer tutoring
          </Link>
        </div>

        {loading ? (
          <ListingGridSkeleton count={6} />
        ) : error ? (
          <ErrorState
            title="Tutors are taking a little break"
            description={error}
            onRetry={() => setRetryKey((key) => key + 1)}
          />
        ) : listings.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={
              hasFilters
                ? 'No tutors match those filters'
                : 'No tutors have listed yet'
            }
            description={
              hasFilters
                ? 'Try a different subject, university or session type — or post a tutor request on the Wanted Board.'
                : 'Aced a course last semester? Be the first to offer peer tutoring or an exam crash course.'
            }
            action={
              <>
                {hasFilters ? (
                  <button type="button" onClick={resetFilters} className={btnSecondary}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Clear filters
                  </button>
                ) : null}
                {hasFilters ? (
                  <Link to="/create?type=request&kind=paid&category=Peer%20Tutoring" className={btnPrimary}>
                    <GraduationCap className="h-4 w-4" aria-hidden="true" />
                    Request a tutor
                  </Link>
                ) : (
                  <Link
                    to="/create?type=listing&category=Peer%20Tutoring"
                    className={btnPrimary}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Offer tutoring
                  </Link>
                )}
              </>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}

        {!loading && !error && listings.length > 0 ? (
          <div className="mt-8 flex flex-col items-center justify-between gap-3 rounded-2xl border border-dashed border-ink-200 bg-white/60 px-5 py-4 text-center sm:flex-row sm:text-left">
            <p className="text-xs leading-5 text-ink-500">
              <span className="font-bold text-ink-700">Not sure who fits?</span> Tell the Wanted
              Board what subject you need help with and let tutors come to you.
              {profile?.is_verified ? '' : ' Verify your student ID to reply to requests.'}
            </p>
            <Link
              to="/create?type=request&kind=paid&category=Peer%20Tutoring"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-brand-50 px-3.5 py-2 text-xs font-extrabold text-brand-800 ring-1 ring-inset ring-brand-200/70 transition hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Post a tutor request
            </Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}
