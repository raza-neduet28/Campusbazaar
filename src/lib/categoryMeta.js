import {
  BookOpen,
  Briefcase,
  FileText,
  FlaskConical,
  GraduationCap,
  House,
  Laptop,
  LibraryBig,
  MonitorPlay,
  NotebookPen,
  Presentation,
  ScrollText,
  Wrench,
} from 'lucide-react';
import {
  FREE_NOTE_REQUEST_CATEGORY,
  LEGACY_DIGITAL_CATEGORY,
  TUTORING_CATEGORY,
} from './constants';

/**
 * Visual identity for each category. All Tailwind classes are written as full
 * literals so the JIT compiler can see them.
 */
export const CATEGORY_META = {
  'Used Books': {
    icon: BookOpen,
    art: 'from-amber-400 via-orange-500 to-orange-700',
    chip: 'bg-amber-50 text-amber-800 ring-amber-200/70',
    dot: 'bg-amber-500',
    soft: 'bg-amber-50 text-amber-800',
  },
  'Lab & Engineering Kits': {
    icon: Wrench,
    art: 'from-sky-500 via-blue-600 to-indigo-800',
    chip: 'bg-sky-50 text-sky-800 ring-sky-200/70',
    dot: 'bg-sky-500',
    soft: 'bg-sky-50 text-sky-800',
  },
  'Campus Services': {
    icon: Briefcase,
    art: 'from-teal-500 via-cyan-600 to-sky-800',
    chip: 'bg-teal-50 text-teal-800 ring-teal-200/70',
    dot: 'bg-teal-500',
    soft: 'bg-teal-50 text-teal-800',
  },
  [LEGACY_DIGITAL_CATEGORY]: {
    icon: FileText,
    art: 'from-violet-500 via-purple-600 to-fuchsia-800',
    chip: 'bg-violet-50 text-violet-800 ring-violet-200/70',
    dot: 'bg-violet-500',
    soft: 'bg-violet-50 text-violet-800',
  },
  [TUTORING_CATEGORY]: {
    icon: GraduationCap,
    art: 'from-brand-500 via-brand-600 to-brand-900',
    chip: 'bg-brand-50 text-brand-800 ring-brand-200/70',
    dot: 'bg-brand-500',
    soft: 'bg-brand-50 text-brand-800',
  },
  [FREE_NOTE_REQUEST_CATEGORY]: {
    icon: LibraryBig,
    art: 'from-brand-500 via-teal-600 to-brand-950',
    chip: 'bg-brand-50 text-brand-800 ring-brand-200/70',
    dot: 'bg-brand-500',
    soft: 'bg-brand-50 text-brand-800',
  },
  'Short-Term Rent': {
    icon: House,
    art: 'from-rose-400 via-pink-600 to-rose-800',
    chip: 'bg-rose-50 text-rose-800 ring-rose-200/70',
    dot: 'bg-rose-500',
    soft: 'bg-rose-50 text-rose-800',
  },
  'Tech & Hostel': {
    icon: Laptop,
    art: 'from-cyan-500 via-teal-600 to-slate-900',
    chip: 'bg-cyan-50 text-cyan-900 ring-cyan-200/70',
    dot: 'bg-cyan-600',
    soft: 'bg-cyan-50 text-cyan-900',
  },
};

export const DEFAULT_CATEGORY_META = {
  icon: BookOpen,
  art: 'from-brand-500 via-brand-600 to-brand-900',
  chip: 'bg-brand-50 text-brand-800 ring-brand-200/70',
  dot: 'bg-brand-500',
  soft: 'bg-brand-50 text-brand-800',
};

export function getCategoryMeta(category) {
  return CATEGORY_META[category] || DEFAULT_CATEGORY_META;
}

/** Visual identity for Study Vault resource types. */
export const RESOURCE_TYPE_META = {
  Note: {
    icon: NotebookPen,
    art: 'from-brand-500 via-brand-600 to-brand-900',
    chip: 'bg-brand-50 text-brand-800 ring-brand-200/70',
    tile: 'bg-brand-50 text-brand-700 ring-brand-200/70',
  },
  'Past Paper': {
    icon: ScrollText,
    art: 'from-saffron-400 via-orange-500 to-orange-700',
    chip: 'bg-saffron-50 text-saffron-800 ring-saffron-200/70',
    tile: 'bg-saffron-50 text-saffron-800 ring-saffron-200/70',
  },
  'Lecture Slides': {
    icon: Presentation,
    art: 'from-sky-500 via-blue-600 to-indigo-800',
    chip: 'bg-sky-50 text-sky-800 ring-sky-200/70',
    tile: 'bg-sky-50 text-sky-800 ring-sky-200/70',
  },
  'Lab Manual': {
    icon: FlaskConical,
    art: 'from-violet-500 via-purple-600 to-fuchsia-800',
    chip: 'bg-violet-50 text-violet-800 ring-violet-200/70',
    tile: 'bg-violet-50 text-violet-800 ring-violet-200/70',
  },
  'YouTube Playlist': {
    icon: MonitorPlay,
    art: 'from-rose-500 via-red-600 to-rose-900',
    chip: 'bg-rose-50 text-rose-800 ring-rose-200/70',
    tile: 'bg-rose-50 text-rose-800 ring-rose-200/70',
  },
};

export const DEFAULT_RESOURCE_TYPE_META = {
  icon: FileText,
  art: 'from-brand-500 via-brand-600 to-brand-900',
  chip: 'bg-brand-50 text-brand-800 ring-brand-200/70',
  tile: 'bg-brand-50 text-brand-700 ring-brand-200/70',
};

export function getResourceTypeMeta(resourceType) {
  return RESOURCE_TYPE_META[resourceType] || DEFAULT_RESOURCE_TYPE_META;
}
