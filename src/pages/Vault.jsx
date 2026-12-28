import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Download,
  FolderOpen,
  FolderTree,
  LibraryBig,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import FilterSelect from '../components/FilterSelect';
import ResourceCard from '../components/ResourceCard';
import { Skeleton } from '../components/Skeletons';
import { Spinner } from '../components/Loader';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  RESOURCE_SORT_OPTIONS,
  RESOURCE_TYPES,
  RESOURCE_UNIVERSITIES,
  TOP_CONTRIBUTOR_THRESHOLD,
} from '../lib/constants';
import {
  cn,
  formatNumber,
  getErrorMessage,
  isTopContributor,
  semesterLabel,
} from '../lib/helpers';
import {
  btnPrimary,
  btnSecondary,
  cardClass,
  selectClass,
} from '../lib/styles';
import { supabase } from '../lib/supabase';

const RESOURCE_SELECT = `
  id,
  title,
  description,
  university,
  department,
  semester,
  course_name,
  resource_type,
  file_or_link_url,
  is_external_link,
  downloads_count,
  uploaded_by,
  created_at,
  uploader:profiles!resources_uploaded_by_fkey (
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

const TYPE_PILL_LABELS = {
  Note: 'Notes',
  'Past Paper': 'Past Papers',
  'Lecture Slides': 'Lecture Slides',
  'Lab Manual': 'Lab Manuals',
  'YouTube Playlist': 'YouTube Playlists',
};

/** Opens uploaded PDFs as a download; external Drive/YouTube links open directly. */
function buildResourceOpenUrl(resource) {
  const raw = resource.file_or_link_url || '';
  if (!raw || resource.is_external_link) return raw;
  if (raw.includes('?')) return raw;
  const baseName = `${resource.course_name || 'study'}-${resource.resource_type || 'notes'}`
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${raw}?download=${encodeURIComponent(`${baseName || 'resource'}.pdf`)}`;
}

function VaultListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <Skeleton className="h-14 w-14 shrink-0 rounded-2xl" />
            <div className="flex-1 space-y-2.5">
              <div className="flex gap-1.5">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-3.5 w-full" />
              <div className="flex items-center gap-2 pt-2">
                <Skeleton className="h-7 w-7 rounded-full" />
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            </div>
            <Skeleton className="h-11 w-full rounded-xl sm:w-40" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Vault() {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const [university, setUniversity] = useState('All');
  const [department, setDepartment] = useState('All');
  const [semester, setSemester] = useState('All');
  const [course, setCourse] = useState('All');
  const [resourceType, setResourceType] = useState('All');
  const [sort, setSort] = useState('newest');

  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  // Resource id whose Free-to-Paid bridge is currently expanded.
  const [activeId, setActiveId] = useState(null);
  // Cache of tutor-listing lookups per resource id: { loading, listing }.
  const [bridges, setBridges] = useState({});

  useEffect(() => {
    let ignore = false;

    const fetchResources = async () => {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('resources')
        .select(RESOURCE_SELECT)
        .order('created_at', { ascending: false })
        .limit(300);

      if (ignore) return;

      if (fetchError) {
        console.error('Study Vault fetch failed:', fetchError);
        setError(
          getErrorMessage(fetchError, 'Could not load the Study Vault right now.'),
        );
        setResources([]);
      } else {
        setResources(data || []);
      }
      setLoading(false);
    };

    fetchResources();
    return () => {
      ignore = true;
    };
  }, [retryKey]);

  /* ---------------------- Cascading folder filter options ------------------ */

  const departmentOptions = useMemo(() => {
    const base =
      university === 'All'
        ? resources
        : resources.filter((item) => item.university === university);
    return [...new Set(base.map((item) => item.department).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b),
    );
  }, [resources, university]);

  const semesterOptions = useMemo(() => {
    const base = resources.filter(
      (item) =>
        (university === 'All' || item.university === university) &&
        (department === 'All' || item.department === department),
    );
    return [...new Set(base.map((item) => Number(item.semester)).filter(Number.isFinite))].sort(
      (a, b) => a - b,
    );
  }, [resources, university, department]);

  const courseOptions = useMemo(() => {
    const base = resources.filter(
      (item) =>
        (university === 'All' || item.university === university) &&
        (department === 'All' || item.department === department) &&
        (semester === 'All' || Number(item.semester) === Number(semester)),
    );
    return [...new Set(base.map((item) => item.course_name).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b),
    );
  }, [resources, university, department, semester]);

  /* --------------------------- Client-side filtering ----------------------- */

  const folderFiltered = useMemo(
    () =>
      resources.filter(
        (item) =>
          (university === 'All' || item.university === university) &&
          (department === 'All' || item.department === department) &&
          (semester === 'All' || Number(item.semester) === Number(semester)) &&
          (course === 'All' || item.course_name === course),
      ),
    [resources, university, department, semester, course],
  );

  const searched = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    if (!term) return folderFiltered;
    const tokens = term.split(/\s+/).filter(Boolean);
    return folderFiltered.filter((item) => {
      const haystack = [
        item.title,
        item.course_name,
        item.department,
        item.university,
        item.resource_type,
        item.description,
        item.uploader?.full_name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }, [folderFiltered, debouncedSearch]);

  const typeCounts = useMemo(() => {
    const counts = { All: searched.length };
    RESOURCE_TYPES.forEach((type) => {
      counts[type] = 0;
    });
    searched.forEach((item) => {
      if (counts[item.resource_type] !== undefined) counts[item.resource_type] += 1;
    });
    return counts;
  }, [searched]);

  const visibleResources = useMemo(() => {
    const list =
      resourceType === 'All'
        ? searched
        : searched.filter((item) => item.resource_type === resourceType);
    return [...list].sort((a, b) => {
      if (sort === 'popular') {
        return (
          Number(b.downloads_count || 0) - Number(a.downloads_count || 0) ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [searched, resourceType, sort]);

  /* -------------------------------- Stats ---------------------------------- */

  const stats = useMemo(() => {
    const totalDownloads = resources.reduce(
      (sum, item) => sum + Number(item.downloads_count || 0),
      0,
    );
    const contributors = new Set(resources.map((item) => item.uploaded_by).filter(Boolean));
    const topContributors = new Set(
      resources
        .filter((item) => isTopContributor(item.uploader))
        .map((item) => item.uploaded_by)
        .filter(Boolean),
    );
    return {
      totalDownloads,
      contributors: contributors.size,
      topContributors: topContributors.size,
    };
  }, [resources]);

  /* ------------------------ Filters / open handlers ------------------------ */

  const hasFilters =
    university !== 'All' ||
    department !== 'All' ||
    semester !== 'All' ||
    course !== 'All' ||
    resourceType !== 'All' ||
    sort !== 'newest' ||
    searchInput.trim() !== '';

  const activeFilterCount =
    (university !== 'All' ? 1 : 0) +
    (department !== 'All' ? 1 : 0) +
    (semester !== 'All' ? 1 : 0) +
    (course !== 'All' ? 1 : 0) +
    (resourceType !== 'All' ? 1 : 0) +
    (sort !== 'newest' ? 1 : 0);

  const searching = searchInput !== debouncedSearch;

  const resetFilters = () => {
    setSearchInput('');
    setUniversity('All');
    setDepartment('All');
    setSemester('All');
    setCourse('All');
    setResourceType('All');
    setSort('newest');
  };

  const handleUniversityChange = (event) => {
    setUniversity(event.target.value);
    setDepartment('All');
    setSemester('All');
    setCourse('All');
  };

  const handleDepartmentChange = (event) => {
    setDepartment(event.target.value);
    setSemester('All');
    setCourse('All');
  };

  const handleSemesterChange = (event) => {
    setSemester(event.target.value);
    setCourse('All');
  };

  const buildBridge = async (resource) => {
    setBridges((current) => ({
      ...current,
      [resource.id]: { loading: true, listing: null },
    }));

    const { data, error: bridgeError } = await supabase
      .from('listings')
      .select('id, title, price, rate_type, offers_free_demo, status')
      .eq('user_id', resource.uploaded_by)
      .eq('category', 'Peer Tutoring')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1);

    if (bridgeError) {
      console.error('Tutor bridge lookup failed:', bridgeError);
    }

    setBridges((current) => ({
      ...current,
      [resource.id]: {
        loading: false,
        listing: bridgeError ? null : data?.[0] || null,
      },
    }));
  };

  const handleOpen = (resource) => {
    const url = buildResourceOpenUrl(resource);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    setActiveId(resource.id);

    // Bump the public download counter without blocking the open action.
    supabase
      .rpc('increment_resource_downloads', { p_resource_id: resource.id })
      .then(({ data, error: rpcError }) => {
        if (rpcError) {
          console.error('Download counter failed:', rpcError);
          return;
        }
        if (typeof data === 'number') {
          setResources((current) =>
            current.map((item) =>
              item.id === resource.id ? { ...item, downloads_count: data } : item,
            ),
          );
        }
      });

    if (!bridges[resource.id]) {
      buildBridge(resource);
    }
  };

  const folderParts = [
    university !== 'All' ? university : 'All universities',
    department !== 'All' ? department : 'All departments',
    semester !== 'All' ? semesterLabel(semester) : 'All semesters',
    course !== 'All' ? course : 'All courses',
  ];

  const resultHeading = `${
    resourceType === 'All' ? 'All resources' : TYPE_PILL_LABELS[resourceType] || resourceType
  } in ${university !== 'All' ? university : 'the Study Vault'}`;

  return (
    <div className="pb-4">
      <section className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-ink-900 via-brand-900 to-emerald-950 px-5 pb-7 pt-7 text-white shadow-[0_24px_60px_-30px_rgba(9,35,26,0.7)] sm:px-8 sm:pb-9 sm:pt-9 lg:px-10 lg:py-11">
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

          <div className="grid grid-cols-1 items-end gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)] lg:gap-10">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-saffron-200 backdrop-blur">
                <LibraryBig className="h-3.5 w-3.5" aria-hidden="true" />
                100% Free Community Study Resources
              </span>

              <h1 className="mt-4 max-w-2xl text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-[2.6rem] lg:text-[2.8rem]">
                The Study Vault.{' '}
                <span className="text-saffron-300">Notes, past papers &amp; slides — always free.</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70 sm:text-[15px] sm:leading-7">
                Browse notes, past papers, lecture slides, lab manuals and video playlists shared
                by students across Karachi universities. Open or download any resource — no
                paywall, no hidden charges.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] font-bold text-white/75">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5">
                  <FolderOpen className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
                  {formatNumber(resources.length)} resource{resources.length === 1 ? '' : 's'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5">
                  <Download className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
                  {formatNumber(stats.totalDownloads)} download{stats.totalDownloads === 1 ? '' : 's'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5">
                  <Award className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
                  {formatNumber(stats.contributors)} contributor{stats.contributors === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            <div className="hidden rounded-3xl border border-white/15 bg-white/[0.09] p-5 backdrop-blur-md lg:block">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-saffron-400 text-ink-950">
                  <Award className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white/70">
                  Contributor Karma
                </span>
              </div>
              <p className="mt-4 text-base font-extrabold leading-snug tracking-tight text-white">
                Share notes. Earn the Top Contributor badge.
              </p>
              <ul className="mt-2.5 space-y-1.5 text-[12px] leading-5 text-white/65">
                <li>+10 points for every free resource you upload.</li>
                <li>
                  {TOP_CONTRIBUTOR_THRESHOLD} points (3 uploads) unlocks Top Contributor.
                </li>
                <li>The badge appears on your profile, listings and resources.</li>
              </ul>
              <Link
                to="/create?type=resource"
                className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-brand-900 transition hover:bg-saffron-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300 focus-visible:ring-offset-2 focus-visible:ring-offset-brand-800"
              >
                <UploadCloud className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
                Share a Free Resource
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
              id="vault-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search course, title, topic or uploader…"
              aria-label="Search free study resources by course, title or uploader"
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-6">
          {/* Folder filter rail */}
          <aside className={cn(cardClass, 'p-3 sm:p-4 lg:sticky lg:top-24')}>
            <div className="flex items-center justify-between gap-2 px-1 pb-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-ink-700">
                <FolderTree className="h-4 w-4 text-brand-600" strokeWidth={2.2} aria-hidden="true" />
                Vault folders
                {activeFilterCount > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[10px] font-extrabold text-white">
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
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                  Reset
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              <FilterSelect
                label="University"
                value={university}
                onChange={handleUniversityChange}
              >
                <option value="All">All universities</option>
                {RESOURCE_UNIVERSITIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </FilterSelect>

              <FilterSelect
                label="Department"
                value={department}
                onChange={handleDepartmentChange}
              >
                <option value="All">All departments</option>
                {departmentOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </FilterSelect>

              <FilterSelect
                label="Semester"
                value={semester}
                onChange={handleSemesterChange}
              >
                <option value="All">All semesters</option>
                {semesterOptions.map((item) => (
                  <option key={item} value={String(item)}>
                    {semesterLabel(item)}
                  </option>
                ))}
              </FilterSelect>

              <FilterSelect
                label="Course"
                value={course}
                onChange={(event) => setCourse(event.target.value)}
              >
                <option value="All">All courses</option>
                {courseOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </FilterSelect>
            </div>

            <div className="mt-3 flex items-start gap-2 rounded-xl bg-brand-50/70 px-3 py-2.5 text-[11px] leading-5 text-brand-900 ring-1 ring-inset ring-brand-100">
              <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" strokeWidth={2.2} aria-hidden="true" />
              <span>
                Pick a university, then narrow down by department, semester and course. Every
                file here is free.
              </span>
            </div>

            <Link
              to="/create?type=resource"
              className={cn(btnSecondary, 'mt-3 hidden w-full text-[13px] lg:inline-flex')}
            >
              <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
              Share a Free Resource
            </Link>
          </aside>

          {/* Resource list */}
          <div className="min-w-0">
            <div className={cn(cardClass, 'p-3 sm:p-4')}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-400">
                    <FolderOpen className="h-3.5 w-3.5 text-saffron-500" strokeWidth={2.2} aria-hidden="true" />
                    Folder
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] font-extrabold text-ink-800">
                    {folderParts.map((part, index) => (
                      <span key={part + index} className="inline-flex items-center gap-1.5">
                        {index > 0 ? (
                          <span className="text-ink-300" aria-hidden="true">
                            /
                          </span>
                        ) : null}
                        <span className={index === 0 ? 'text-brand-700' : undefined}>{part}</span>
                      </span>
                    ))}
                  </p>
                </div>

                <label className="relative block w-full shrink-0 sm:w-[180px]">
                  <span className="pointer-events-none absolute left-3.5 top-2 z-10 text-[9px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    Sort by
                  </span>
                  <select
                    value={sort}
                    onChange={(event) => setSort(event.target.value)}
                    aria-label="Sort resources"
                    className={cn(
                      selectClass,
                      'h-[54px] cursor-pointer pb-1.5 pl-3.5 pr-9 pt-5 text-[13px] font-bold',
                    )}
                  >
                    {RESOURCE_SORT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-ink-50 pt-3">
                <button
                  type="button"
                  onClick={() => setResourceType('All')}
                  aria-pressed={resourceType === 'All'}
                  className={cn(
                    'inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                    resourceType === 'All'
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-cream-100 hover:text-ink-900',
                  )}
                >
                  All types
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none',
                      resourceType === 'All'
                        ? 'bg-white/20 text-white'
                        : 'bg-ink-50 text-ink-500',
                    )}
                  >
                    {typeCounts.All}
                  </span>
                </button>
                {RESOURCE_TYPES.map((type) => {
                  const selected = resourceType === type;
                  const count = typeCounts[type] || 0;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setResourceType(type)}
                      aria-pressed={selected}
                      className={cn(
                        'inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                        selected
                          ? 'bg-brand-600 text-white shadow-sm'
                          : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-cream-100 hover:text-ink-900',
                      )}
                    >
                      {TYPE_PILL_LABELS[type] || type}
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none',
                          selected
                            ? 'bg-white/20 text-white'
                            : 'bg-ink-50 text-ink-500',
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mb-3 mt-5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-ink-900 sm:text-xl">
                  {resultHeading}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-ink-400">
                  {loading
                    ? 'Opening the Study Vault folders…'
                    : `${visibleResources.length} free resource${visibleResources.length === 1 ? '' : 's'} found${searchInput.trim() ? ` for “${searchInput.trim()}”` : ''}`}
                </p>
              </div>
              <Link
                to="/create?type=resource"
                className={cn(btnPrimary, 'min-h-[40px] px-3.5 py-2 text-xs lg:hidden')}
              >
                <UploadCloud className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
                Share a resource
              </Link>
            </div>

            {loading ? (
              <VaultListSkeleton />
            ) : error ? (
              <ErrorState
                title="The Study Vault could not load"
                description={error}
                onRetry={() => setRetryKey((key) => key + 1)}
              />
            ) : resources.length === 0 ? (
              <EmptyState
                icon={LibraryBig}
                title="The Study Vault is empty — be the first to share"
                description="Upload your notes, past papers, slides or a useful YouTube playlist and earn +10 Contributor Karma. Three uploads unlock the Top Contributor badge."
                action={
                  <Link to="/create?type=resource" className={btnPrimary}>
                    <UploadCloud className="h-4 w-4" aria-hidden="true" />
                    Share a Free Resource
                  </Link>
                }
              />
            ) : visibleResources.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title="No resources in this folder match"
                description="Try clearing a filter or searching for another course. If you have notes for this course, be the first to share them with your campus."
                action={
                  <>
                    <button type="button" onClick={resetFilters} className={btnSecondary}>
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Clear filters
                    </button>
                    <Link to="/create?type=resource" className={btnPrimary}>
                      <UploadCloud className="h-4 w-4" aria-hidden="true" />
                      Share a Free Resource
                    </Link>
                  </>
                }
              />
            ) : (
              <div className="space-y-3">
                {visibleResources.map((resource) => {
                  const bridgeState = bridges[resource.id];
                  return (
                    <ResourceCard
                      key={resource.id}
                      resource={resource}
                      isActive={activeId === resource.id}
                      bridge={bridgeState?.listing || null}
                      bridgeLoading={Boolean(bridgeState?.loading)}
                      onOpen={handleOpen}
                      onClose={() =>
                        setActiveId((current) => (current === resource.id ? null : current))
                      }
                    />
                  );
                })}
              </div>
            )}

            {!loading && !error && visibleResources.length > 0 ? (
              <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-2xl border border-dashed border-saffron-300/70 bg-saffron-50/60 px-5 py-4 text-center sm:flex-row sm:text-left">
                <p className="text-xs leading-5 text-ink-600">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-ink-800">
                    <Sparkles className="h-3.5 w-3.5 text-saffron-600" aria-hidden="true" />
                    Have notes that helped you survive a course?
                  </span>{' '}
                  Share them for free and earn +10 Contributor Karma per upload.
                </p>
                <Link
                  to="/create?type=resource"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-brand-800 shadow-sm ring-1 ring-inset ring-brand-200/70 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <UploadCloud className="h-4 w-4" aria-hidden="true" />
                  Share a resource
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
