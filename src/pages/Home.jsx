import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import FilterSelect from '../components/FilterSelect';
import ListingCard from '../components/ListingCard';
import { ListingGridSkeleton } from '../components/Skeletons';
import { Spinner } from '../components/Loader';
import { useAuth } from '../context/AuthContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  getCategoryLabel,
  MARKETPLACE_CATEGORIES,
  SORT_OPTIONS,
  UNIVERSITIES,
} from '../lib/constants';
import {
  buildSearchFilter,
  cn,
  getErrorMessage,
} from '../lib/helpers';
import {
  btnPrimary,
  btnSecondary,
  cardClass,
} from '../lib/styles';
import { supabase } from '../lib/supabase';
import { apiListListings, isApiEnabled } from '../lib/api';

const LISTING_SELECT = `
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

export default function Home() {
  const { profile } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [university, setUniversity] = useState('All');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('newest');
  const [listings, setListings] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  const searchFilter = useMemo(
    () => buildSearchFilter(debouncedSearch, ['title', 'subjects_taught', 'description']),
    [debouncedSearch],
  );

  useEffect(() => {
    let ignore = false;

    const fetchListings = async () => {
      setLoading(true);
      setError(null);

      // Marketplace is only for paid physical items + campus services. Tutors
      // live on /tutors and free notes in /vault; legacy paid notes are hidden.
      if (isApiEnabled) {
        const apiQuery = {
          categories: MARKETPLACE_CATEGORIES.join(','),
          sort,
          limit: 60,
        };
        if (university !== 'All') apiQuery.university = university;
        if (category !== 'All') apiQuery.category = category;
        if (debouncedSearch.trim()) apiQuery.search = debouncedSearch.trim();

        const { data, error: fetchError, count } = await apiListListings(apiQuery);
        if (ignore) return;

        if (fetchError) {
          console.error('Listings fetch failed:', fetchError);
          setError(getErrorMessage(fetchError, 'Could not load listings right now.'));
          setListings([]);
          setTotal(0);
        } else {
          setListings(data || []);
          setTotal(count ?? data?.length ?? 0);
        }
        setLoading(false);
        return;
      }

      let query = supabase
        .from('listings')
        .select(LISTING_SELECT, { count: 'exact' })
        .eq('status', 'active')
        .eq('moderation_status', 'approved')
        .in('category', MARKETPLACE_CATEGORIES);

      if (university !== 'All') query = query.eq('university', university);
      if (category !== 'All') query = query.eq('category', category);
      if (searchFilter) query = query.or(searchFilter);

      if (sort === 'price_asc') {
        query = query.order('price', { ascending: true }).order('created_at', { ascending: false });
      } else if (sort === 'price_desc') {
        query = query.order('price', { ascending: false }).order('created_at', { ascending: false });
      } else {
        query = query.order('created_at', { ascending: false });
      }

      const { data, error: fetchError, count } = await query.limit(60);
      if (ignore) return;

      if (fetchError) {
        console.error('Listings fetch failed:', fetchError);
        setError(getErrorMessage(fetchError, 'Could not load listings right now.'));
        setListings([]);
        setTotal(0);
      } else {
        setListings(data || []);
        setTotal(count ?? data?.length ?? 0);
      }
      setLoading(false);
    };

    fetchListings();
    return () => {
      ignore = true;
    };
  }, [university, category, sort, searchFilter, retryKey]);

  const hasFilters =
    university !== 'All' || category !== 'All' || sort !== 'newest' || searchInput.trim() !== '';
  const activeFilterCount =
    (university !== 'All' ? 1 : 0) +
    (category !== 'All' ? 1 : 0) +
    (sort !== 'newest' ? 1 : 0);
  const searching = searchInput !== debouncedSearch || (loading && searchInput.trim() !== '');

  const resetFilters = () => {
    setSearchInput('');
    setUniversity('All');
    setCategory('All');
    setSort('newest');
  };

  const toggleUniversity = (value) => {
    setUniversity((current) => (current === value ? 'All' : value));
  };

  const categoryHeading = category !== 'All' ? getCategoryLabel(category) : category;

  const resultHeading =
    university !== 'All' && category !== 'All'
      ? `${categoryHeading} at ${university}`
      : category !== 'All'
        ? categoryHeading
        : university !== 'All'
          ? `Listings at ${university}`
          : searchInput.trim()
            ? `Results for “${searchInput.trim()}”`
            : 'Fresh on campus';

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
          <div
            className="absolute right-12 top-10 -z-10 hidden h-36 w-36 rounded-full border border-white/10 lg:block"
            aria-hidden="true"
          />
          <div
            className="absolute right-28 top-24 -z-10 hidden h-16 w-16 rounded-2xl border border-white/10 bg-white/5 lg:block"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 items-end gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)] lg:gap-10">
            <div>
              <span className="inline-flex items-center rounded-md border-l-2 border-saffron-400 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-saffron-200 backdrop-blur">
                Karachi’s student marketplace
              </span>

              <h1 className="mt-4 max-w-2xl font-sans text-[2.35rem] font-bold leading-[0.98] tracking-[-0.045em] sm:text-[3.1rem] lg:text-[3.4rem]">
                {profile?.full_name ? (
                  <>
                    Salam, {profile.full_name.trim().split(/\s+/)[0]}.
                    <br />
                  </>
                ) : null}
                Your campus.{' '}
                <span className="text-saffron-300">Your marketplace.</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/70 sm:text-[15px] sm:leading-7">
                Textbooks, lab kits, tech and campus services — buy, sell or offer directly with
                verified students across Karachi. No middleman, no delivery wait.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="mr-1 inline-flex items-center text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/45">
                  Jump to campus
                </span>
                {UNIVERSITIES.filter((item) => item !== 'Other').map((item) => {
                  const selected = university === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleUniversity(item)}
                      aria-pressed={selected}
                      className={cn(
                        'rounded-md px-2.5 py-1.5 text-[11px] font-extrabold tracking-wide transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300',
                        selected
                          ? 'bg-saffron-400 text-ink-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_4px_rgba(0,0,0,0.25)]'
                          : 'border border-white/10 bg-white/[0.08] text-white/80 hover:bg-white/15 hover:text-white',
                      )}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="hidden rounded-3xl border border-white/15 bg-white/[0.09] p-5 backdrop-blur-md lg:block">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-saffron-200">
                  Wanted board
                </span>
                <span className="rounded-md border border-white/15 bg-white/[0.07] px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white/60">
                  Free to post
                </span>
              </div>
              <p className="mt-3 text-lg font-extrabold leading-snug tracking-tight text-white">
                Can’t find it? Ask for it.
              </p>
              <p className="mt-1.5 text-[13px] leading-5 text-white/60">
                Post what you need and let verified students from your campus reach out.
              </p>
              <Link
                to="/create?type=request"
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-white to-saffron-50 px-4 py-2.5 text-sm font-extrabold text-brand-900 shadow-[inset_0_1px_0_#ffffff,0_2px_4px_rgba(0,0,0,0.22),0_8px_16px_-8px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/60 transition-all duration-150 hover:-translate-y-px hover:from-white hover:to-saffron-100 active:translate-y-px active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300 focus-visible:ring-offset-2 focus-visible:ring-offset-brand-800"
              >
                Post a request
              </Link>
            </div>
          </div>

          <div className="relative mt-6 sm:mt-7">
            <input
              id="listing-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search books, lab kits, tech & services…"
              aria-label="Search Marketplace listings by title or description"
              enterKeyHint="search"
              autoComplete="off"
              className="search-input h-[54px] w-full rounded-2xl border border-white/40 bg-white pl-4 pr-20 text-[15px] font-semibold text-ink-900 shadow-[0_16px_35px_-18px_rgba(0,0,0,0.55)] placeholder:font-medium placeholder:text-ink-400 focus:border-saffron-300 focus:outline-none focus:ring-4 focus:ring-saffron-300/25"
            />
            <div className="absolute inset-y-0 right-3 flex items-center">
              {searching ? (
                <Spinner className="h-[18px] w-[18px] text-brand-600" />
              ) : searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="inline-flex h-9 items-center justify-center rounded-xl px-2.5 text-[11px] font-bold text-ink-500 transition hover:bg-ink-50 hover:text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  aria-label="Clear search"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-5 w-full max-w-7xl px-4 sm:mt-6 sm:px-6 lg:px-8">
        <div className={cn(cardClass, 'p-3 sm:p-4')}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.08em] text-ink-700">
              Refine your search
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

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
              <option value="All">All marketplace categories</option>
              {MARKETPLACE_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {getCategoryLabel(item)}
                </option>
              ))}
            </FilterSelect>

            <FilterSelect
              label="Sort by"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              {SORT_OPTIONS.map((option) => (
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
                ? 'Finding the best campus matches…'
                : `${total} active listing${total === 1 ? '' : 's'}${total > listings.length ? ` · showing first ${listings.length}` : ''}`}
            </p>
          </div>
          <Link to="/create" className={cn(btnSecondary, 'hidden min-h-[40px] px-3.5 py-2 text-xs sm:inline-flex')}>
            Sell / Offer Service
          </Link>
        </div>

        {loading ? (
          <ListingGridSkeleton count={8} />
        ) : error ? (
          <ErrorState
            title="Listings are taking a little break"
            description={error}
            onRetry={() => setRetryKey((key) => key + 1)}
          />
        ) : listings.length === 0 ? (
          <div>
            <EmptyState
              title="No results found — Post a Request instead!"
              description={
                hasFilters
                  ? 'Nobody has listed that exact thing yet. Clear a filter to widen your search, or tell the Wanted Board what you need and let verified students come to you.'
                  : 'Be the first to list something for your campus, or post a request on the Wanted Board. Looking for free notes? Head to the Study Vault.'
              }
              action={
                <>
                  {hasFilters ? (
                    <button type="button" onClick={resetFilters} className={btnSecondary}>
                      Clear filters
                    </button>
                  ) : null}
                  <Link to="/create?type=request" className={btnPrimary}>
                    Post a Request instead
                  </Link>
                </>
              }
            />
          </div>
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
              <span className="font-bold text-ink-700">Can’t find it on campus?</span> Tell the
              Wanted Board what you’re hunting for.
            </p>
            <Link
              to="/create?type=request"
              className={cn(btnPrimary, 'min-h-[40px] shrink-0 px-3.5 py-2 text-xs')}
            >
              Post a request
            </Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}
