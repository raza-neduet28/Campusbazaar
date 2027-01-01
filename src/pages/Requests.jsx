import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import FilterSelect from '../components/FilterSelect';
import RequestCard from '../components/RequestCard';
import { RequestGridSkeleton } from '../components/Skeletons';
import { Spinner } from '../components/Loader';
import { useAuth } from '../context/AuthContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { getCategoryLabel, REQUEST_CATEGORIES, UNIVERSITIES } from '../lib/constants';
import { buildSearchFilter, cn, getErrorMessage } from '../lib/helpers';
import { btnPrimary, btnSecondary, cardClass } from '../lib/styles';
import { supabase } from '../lib/supabase';
import { apiListRequests, isApiEnabled } from '../lib/api';

const REQUEST_SELECT = `
  id,
  user_id,
  title,
  description,
  category,
  university,
  budget,
  image_url,
  subjects_taught,
  rate_type,
  mode,
  request_kind,
  status,
  created_at,
  owner:profiles!requests_user_id_fkey (
    id,
    full_name,
    university,
    is_verified,
    whatsapp,
    rating_average,
    rating_count,
    contributor_points
  )
`;

const KIND_OPTIONS = [
  { value: 'All', label: 'All requests' },
  { value: 'free_note', label: 'Free Note Requests' },
  { value: 'paid', label: 'Paid Item / Tutor Requests' },
];

export default function Requests() {
  const { profile } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [university, setUniversity] = useState('All');
  const [category, setCategory] = useState('All');
  const [kind, setKind] = useState('All');
  const [requests, setRequests] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  const searchFilter = useMemo(
    () =>
      buildSearchFilter(debouncedSearch, ['title', 'subjects_taught', 'description']),
    [debouncedSearch],
  );

  useEffect(() => {
    let ignore = false;

    const fetchRequests = async () => {
      setLoading(true);
      setError(null);

      if (isApiEnabled) {
        const apiQuery = { limit: 60 };
        if (university !== 'All') apiQuery.university = university;
        if (category !== 'All') apiQuery.category = category;
        if (kind !== 'All') apiQuery.kind = kind;
        if (debouncedSearch.trim()) apiQuery.search = debouncedSearch.trim();

        const { data, error: fetchError, count } = await apiListRequests(apiQuery);
        if (ignore) return;

        if (fetchError) {
          console.error('Requests fetch failed:', fetchError);
          setError(getErrorMessage(fetchError, 'Could not load requests right now.'));
          setRequests([]);
          setTotal(0);
        } else {
          setRequests(data || []);
          setTotal(count ?? data?.length ?? 0);
        }
        setLoading(false);
        return;
      }

      let query = supabase
        .from('requests')
        .select(REQUEST_SELECT, { count: 'exact' })
        .eq('status', 'open')
        .eq('moderation_status', 'approved');

      if (university !== 'All') query = query.eq('university', university);
      if (category !== 'All') query = query.eq('category', category);
      if (kind !== 'All') query = query.eq('request_kind', kind);
      if (searchFilter) query = query.or(searchFilter);

      const { data, error: fetchError, count } = await query
        .order('created_at', { ascending: false })
        .limit(60);

      if (ignore) return;

      if (fetchError) {
        console.error('Requests fetch failed:', fetchError);
        setError(getErrorMessage(fetchError, 'Could not load requests right now.'));
        setRequests([]);
        setTotal(0);
      } else {
        setRequests(data || []);
        setTotal(count ?? data?.length ?? 0);
      }
      setLoading(false);
    };

    fetchRequests();
    return () => {
      ignore = true;
    };
  }, [university, category, kind, searchFilter, retryKey]);

  const hasFilters =
    university !== 'All' ||
    category !== 'All' ||
    kind !== 'All' ||
    searchInput.trim() !== '';
  const activeFilterCount =
    (university !== 'All' ? 1 : 0) +
    (category !== 'All' ? 1 : 0) +
    (kind !== 'All' ? 1 : 0);
  const searching = searchInput !== debouncedSearch || (loading && searchInput.trim() !== '');

  const resetFilters = () => {
    setSearchInput('');
    setUniversity('All');
    setCategory('All');
    setKind('All');
  };

  const kindHeading =
    kind === 'free_note'
      ? 'Free note requests'
      : kind === 'paid'
        ? 'Paid requests'
        : 'Open requests from students';

  const resultHeading =
    university !== 'All' && category !== 'All'
      ? `${getCategoryLabel(category)} wanted at ${university}`
      : university !== 'All'
        ? `${kindHeading} at ${university}`
        : category !== 'All'
          ? `${getCategoryLabel(category)} wanted`
          : searchInput.trim()
            ? `Requests matching “${searchInput.trim()}”`
            : kindHeading;

  return (
    <div className="pb-4">
      <section className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-ink-900 via-brand-900 to-brand-800 px-5 py-7 text-white shadow-[0_24px_60px_-30px_rgba(9,35,26,0.7)] sm:px-8 sm:py-9 lg:px-10">
          <div
            className="absolute inset-0 -z-10 opacity-[0.12]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
            aria-hidden="true"
          />
          <div
            className="absolute -right-20 -top-24 -z-10 h-80 w-80 rounded-full bg-saffron-400/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-32 left-1/3 -z-10 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl"
            aria-hidden="true"
          />

          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center rounded-md border-l-2 border-saffron-400 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-saffron-200">
                The Wanted Board
              </span>
              <h1 className="mt-4 text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-[2.5rem]">
                Need something? <span className="text-saffron-300">Just ask your campus.</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">
                Students post what they’re hunting for — a tutor before midterms, a drawing kit, or
                free notes and past papers. Verified peers can reach out on WhatsApp in one tap.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold text-white/60">
                <span className="border-l-2 border-saffron-400 pl-2">
                  Verified students reply directly
                </span>
                <span className="border-l-2 border-saffron-400 pl-2">
                  No middleman, no commission
                </span>
              </div>
            </div>

            <Link
              to="/create?type=request"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-saffron-300 to-saffron-500 px-5 py-3 text-sm font-extrabold text-ink-950 ring-1 ring-inset ring-saffron-600/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_4px_rgba(0,0,0,0.25),0_10px_20px_-8px_rgba(0,0,0,0.55)] transition-all duration-150 hover:-translate-y-px hover:from-saffron-300 hover:to-saffron-400 active:translate-y-px active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-900"
            >
              Post a Request
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-5 w-full max-w-7xl px-4 sm:mt-6 sm:px-6 lg:px-8">
        <div className={cn(cardClass, 'p-3 sm:p-4')}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.08em] text-ink-700">
              Filter the board
              {activeFilterCount > 0 ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-brand-600 px-1.5 text-[10px] font-extrabold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </div>
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Reset all
              </button>
            ) : null}
          </div>

          <div
            className="mb-3 flex flex-wrap gap-1.5 rounded-2xl bg-cream-100 p-1.5"
            role="tablist"
            aria-label="Request type"
          >
            {KIND_OPTIONS.map((option) => {
              const selected = kind === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setKind(option.value)}
                  className={cn(
                    'min-h-[38px] flex-1 basis-[140px] rounded-xl px-3 py-2 text-[11px] font-extrabold tracking-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:text-xs',
                    selected
                      ? 'bg-white text-brand-800 shadow-sm ring-1 ring-ink-100'
                      : 'text-ink-500 hover:bg-white/60 hover:text-ink-800',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]">
            <label className="relative block sm:col-span-2 lg:col-span-1">
              <span className="pointer-events-none absolute left-10 top-2 z-10 text-[9px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                Search requests
              </span>
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Tutor, notes, past papers, lab kit…"
                aria-label="Search requests by title, subject or description"
                autoComplete="off"
                className="search-input h-[58px] w-full rounded-xl border border-ink-200 bg-white pb-1.5 pl-3.5 pr-16 pt-5 text-[13px] font-bold text-ink-900 shadow-sm transition placeholder:font-medium placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
              />
              <span className="absolute inset-y-0 right-3 flex items-center">
                {searching ? (
                  <Spinner className="h-4 w-4 text-brand-600" />
                ) : searchInput ? (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="inline-flex h-8 items-center justify-center rounded-lg px-2 text-[11px] font-bold text-ink-500 transition hover:bg-ink-50 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    aria-label="Clear search"
                  >
                    Clear
                  </button>
                ) : null}
              </span>
            </label>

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
              label="Category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="All">All categories</option>
              {REQUEST_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {getCategoryLabel(item)}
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
                ? 'Checking who needs a hand…'
                : `${total} open request${total === 1 ? '' : 's'}${total > requests.length ? ` · showing first ${requests.length}` : ''}`}
            </p>
          </div>
          {!profile?.is_verified ? (
            <Link
              to="/profile#verification"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-saffron-50 px-3 py-1.5 text-[11px] font-bold text-saffron-900 ring-1 ring-inset ring-saffron-200/80 transition hover:bg-saffron-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500"
            >
              Verify your student ID to reply
            </Link>
          ) : null}
        </div>

        {loading ? (
          <RequestGridSkeleton count={4} />
        ) : error ? (
          <ErrorState
            title="The Wanted Board could not load"
            description={error}
            onRetry={() => setRetryKey((key) => key + 1)}
          />
        ) : requests.length === 0 ? (
          <EmptyState
            title={
              hasFilters
                ? 'No requests match those filters'
                : 'No open requests on the board yet'
            }
            description={
              hasFilters
                ? 'Try a different university, category or request type, or be the first to ask for exactly what you need.'
                : 'Looking for a tutor, a textbook, a lab kit or free notes? Post the first request and let verified students reach out.'
            }
            action={
              <>
                {hasFilters ? (
                  <button type="button" onClick={resetFilters} className={btnSecondary}>
                    Clear filters
                  </button>
                ) : null}
                <Link to="/create?type=request" className={btnPrimary}>
                  Post a Request
                </Link>
              </>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {requests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                currentProfile={profile}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
