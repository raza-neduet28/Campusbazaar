import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  BadgeCheck,
  BookOpen,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  ImagePlus,
  Info,
  LibraryBig,
  Link2,
  Megaphone,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import ListingCard from '../components/ListingCard';
import RequestCard from '../components/RequestCard';
import { Spinner } from '../components/Loader';
import TopContributorBadge from '../components/TopContributorBadge';
import VerifiedBadge from '../components/VerifiedBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getResourceTypeMeta } from '../lib/categoryMeta';
import {
  ALLOWED_IMAGE_TYPES,
  DEPARTMENTS,
  FREE_NOTE_REQUEST_CATEGORY,
  LISTING_IMAGE_BUCKET,
  MAX_IMAGE_BYTES,
  MAX_RESOURCE_BYTES,
  MODES,
  PAID_CATEGORIES,
  RATE_TYPES,
  REQUEST_CATEGORIES,
  RESOURCE_BUCKET,
  RESOURCE_TYPES,
  RESOURCE_UNIVERSITIES,
  SEMESTER_NUMBERS,
  UNIVERSITIES,
} from '../lib/constants';
import {
  cn,
  formatFileSize,
  getErrorMessage,
  isTutoringCategory,
  isValidExternalUrl,
  semesterLabel,
} from '../lib/helpers';
import {
  btnGhost,
  btnPrimary,
  btnSecondary,
  cardClass,
  errorTextClass,
  helpClass,
  inputClass,
  inputErrorClass,
  labelClass,
  selectClass,
  textareaClass,
} from '../lib/styles';
import { supabase } from '../lib/supabase';

const PAID_REQUEST_CATEGORIES = REQUEST_CATEGORIES.filter(
  (category) => category !== FREE_NOTE_REQUEST_CATEGORY,
);

const POST_TYPES = [
  {
    value: 'listing',
    label: 'Sell / Offer Service',
    sub: 'Marketplace & Tutors',
    icon: ShoppingBag,
  },
  {
    value: 'resource',
    label: 'Share Free Resource',
    sub: 'Study Vault · 100% free',
    icon: LibraryBig,
  },
  {
    value: 'request',
    label: 'Post a Request',
    sub: 'Wanted Board · Paid or Free',
    icon: Megaphone,
  },
];

const FIELD_IDS = {
  title: 'post-title',
  category: 'post-category',
  university: 'post-university',
  price: 'post-price',
  description: 'post-description',
  subjects: 'post-subjects',
  rateType: 'post-rate-type',
  mode: 'post-mode',
  department: 'post-department',
  semester: 'post-semester',
  course: 'post-course',
  resourceType: 'post-resource-type',
  resourceLink: 'post-resource-link',
  resourceFile: 'post-resource-file',
  image: 'post-image-section',
};

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className={errorTextClass} role="alert">
      {message}
    </p>
  );
}

function makeStorageFileName(ext) {
  let token = '';
  try {
    token = crypto.randomUUID();
  } catch {
    token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
  return `${token}.${ext}`;
}

function getTypeFromSearchParams(searchParams) {
  const type = searchParams.get('type');
  return type === 'request' || type === 'resource' ? type : 'listing';
}

function getRequestKindFromSearchParams(searchParams) {
  return searchParams.get('kind') === 'free_note' ||
    searchParams.get('category') === FREE_NOTE_REQUEST_CATEGORY
    ? 'free_note'
    : 'paid';
}

function ResourcePreviewCard({ resource }) {
  const meta = getResourceTypeMeta(resource.resource_type);
  const Icon = meta.icon;
  const uploader = resource.uploader || {};

  return (
    <article className="overflow-hidden rounded-2xl border border-ink-100 bg-white text-left shadow-card">
      <div className="flex gap-3.5 p-4">
        <span
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm',
            meta.art,
          )}
          aria-hidden="true"
        >
          <Icon className="h-5 w-5" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center rounded-md px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] ring-1 ring-inset',
                meta.chip,
              )}
            >
              {resource.resource_type}
            </span>
            <span className="inline-flex items-center rounded-md bg-ink-50 px-2 py-1 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] text-ink-700 ring-1 ring-inset ring-ink-200/70">
              {resource.university}
            </span>
            <span className="inline-flex items-center rounded-md bg-cream-100 px-2 py-1 text-[10px] font-bold leading-none text-ink-600">
              {semesterLabel(resource.semester)}
            </span>
          </div>
          <h3 className="mt-2 line-clamp-2 text-[14px] font-extrabold leading-snug tracking-[-0.01em] text-ink-900">
            {resource.title}
          </h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold text-ink-600">
            <span className="inline-flex items-center gap-1">
              <BookOpen className="h-3 w-3 text-brand-600" aria-hidden="true" />
              {resource.course_name}
            </span>
            <span className="text-ink-300" aria-hidden="true">
              ·
            </span>
            <span>{resource.department}</span>
          </p>
          <p className="mt-2 line-clamp-2 text-[11px] leading-5 text-ink-500">
            {resource.description}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-ink-50 px-4 py-3">
        <Avatar name={uploader.full_name} seed={uploader.id} size="xs" />
        <span className="min-w-0 flex-1 truncate text-[11px] font-extrabold text-ink-700">
          {uploader.full_name || 'Your name'}
        </span>
        <VerifiedBadge verified={uploader.is_verified} compact />
        <TopContributorBadge contributorPoints={uploader.contributor_points} compact />
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-ink-50 bg-cream-50/70 px-4 py-2.5">
        <span className="text-[10px] font-bold text-ink-400">100% Free · 0 downloads</span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-[10px] font-extrabold text-white">
          {resource.is_external_link ? (
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Download className="h-3 w-3" aria-hidden="true" />
          )}
          Open / Download
        </span>
      </div>
    </article>
  );
}

export default function CreatePost() {
  const { user, profile, refreshProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [postType, setPostType] = useState(() => getTypeFromSearchParams(searchParams));
  const [requestKind, setRequestKind] = useState(() =>
    getRequestKindFromSearchParams(searchParams),
  );
  const [form, setForm] = useState(() => {
    const type = getTypeFromSearchParams(searchParams);
    const kind = getRequestKindFromSearchParams(searchParams);
    const categoryParam = searchParams.get('category') || '';
    let category = '';
    if (type === 'listing') {
      category = PAID_CATEGORIES.includes(categoryParam) ? categoryParam : '';
    } else if (type === 'request') {
      if (kind === 'free_note') category = FREE_NOTE_REQUEST_CATEGORY;
      else if (PAID_REQUEST_CATEGORIES.includes(categoryParam)) category = categoryParam;
    }
    const university =
      type === 'resource'
        ? RESOURCE_UNIVERSITIES.includes(profile?.university)
          ? profile.university
          : ''
        : profile?.university || '';
    return {
      title: '',
      category,
      university,
      price: '',
      description: '',
      subjects: '',
      rateType: '',
      mode: '',
      offersDemo: false,
      department: '',
      semester: '',
      courseName: '',
      resourceType: '',
    };
  });

  const [errors, setErrors] = useState({});
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [dragging, setDragging] = useState(false);
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfDragging, setPdfDragging] = useState(false);
  const [resourceSource, setResourceSource] = useState('upload');
  const [resourceLink, setResourceLink] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);
  const pdfInputRef = useRef(null);

  // Keep the active mode in sync when the URL changes from outside the tabs.
  useEffect(() => {
    const nextType = getTypeFromSearchParams(searchParams);
    if (nextType === postType) return;
    const categoryParam = searchParams.get('category') || '';
    const kindParam = searchParams.get('kind');
    setErrors({});
    setPostType(nextType);
    if (nextType === 'request') {
      if (kindParam === 'free_note' || categoryParam === FREE_NOTE_REQUEST_CATEGORY) {
        setRequestKind('free_note');
        setForm((current) => ({ ...current, category: FREE_NOTE_REQUEST_CATEGORY }));
      } else {
        setRequestKind('paid');
        setForm((current) => ({
          ...current,
          category: PAID_REQUEST_CATEGORIES.includes(categoryParam)
            ? categoryParam
            : PAID_REQUEST_CATEGORIES.includes(current.category)
              ? current.category
              : '',
        }));
      }
    } else if (nextType === 'listing') {
      setForm((current) => ({
        ...current,
        category: PAID_CATEGORIES.includes(categoryParam)
          ? categoryParam
          : PAID_CATEGORIES.includes(current.category)
            ? current.category
            : '',
      }));
    } else if (nextType === 'resource') {
      setForm((current) => ({
        ...current,
        university: RESOURCE_UNIVERSITIES.includes(current.university)
          ? current.university
          : '',
        department: current.department || (profile?.department || '').trim(),
      }));
    }
  }, [searchParams, postType, profile?.department]);

  // Create and clean up an object URL for the selected image preview.
  useEffect(() => {
    if (!imageFile) {
      setImagePreview('');
      return undefined;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const isListing = postType === 'listing';
  const isRequest = postType === 'request';
  const isResource = postType === 'resource';
  const isFreeNote = isRequest && requestKind === 'free_note';
  const requiresPrice = isListing || (isRequest && !isFreeNote);
  const tutoringAllowed = isListing || (isRequest && requestKind === 'paid');
  const isTutoring = tutoringAllowed && isTutoringCategory(form.category);
  // Only marketplace listings show (and require) a photo. Tutor listings use an
  // identity-first card with no image, and requests never display photos.
  const isMarketplaceListing = isListing && !isTutoring;
  const demoDisabled = !isListing || !isTutoring;
  const offersDemo = form.offersDemo && !demoDisabled;
  const descriptionLimit = isResource ? 2000 : 1500;
  const titleLimit = isResource ? 120 : 100;

  const updateField = (field) => (event) => {
    const value = field === 'offersDemo' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const switchType = (nextType) => {
    if (submitting || nextType === postType) return;
    setErrors({});
    setPostType(nextType);
    if (nextType === 'resource') {
      setForm((current) => ({
        ...current,
        university: RESOURCE_UNIVERSITIES.includes(current.university)
          ? current.university
          : '',
        department: current.department || (profile?.department || '').trim(),
      }));
      setSearchParams({ type: 'resource' }, { replace: true });
      return;
    }
    if (nextType === 'request') {
      if (requestKind === 'free_note') {
        setForm((current) => ({ ...current, category: FREE_NOTE_REQUEST_CATEGORY }));
        setSearchParams({ type: 'request', kind: 'free_note' }, { replace: true });
      } else {
        setForm((current) => ({
          ...current,
          category: PAID_REQUEST_CATEGORIES.includes(current.category)
            ? current.category
            : '',
        }));
        setSearchParams({ type: 'request' }, { replace: true });
      }
      return;
    }
    setForm((current) => ({
      ...current,
      category: PAID_CATEGORIES.includes(current.category) ? current.category : '',
    }));
    setSearchParams({}, { replace: true });
  };

  const switchRequestKind = (nextKind) => {
    if (submitting || nextKind === requestKind) return;
    setErrors({});
    setRequestKind(nextKind);
    setForm((current) => ({
      ...current,
      category:
        nextKind === 'free_note'
          ? FREE_NOTE_REQUEST_CATEGORY
          : PAID_REQUEST_CATEGORIES.includes(current.category)
            ? current.category
            : '',
      price: nextKind === 'free_note' ? '' : current.price,
      subjects: nextKind === 'free_note' ? '' : current.subjects,
      rateType: nextKind === 'free_note' ? '' : current.rateType,
      mode: nextKind === 'free_note' ? '' : current.mode,
    }));
    setSearchParams(
      nextKind === 'free_note'
        ? { type: 'request', kind: 'free_note' }
        : { type: 'request' },
      { replace: true },
    );
  };

  const handleResourceTypeChange = (event) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, resourceType: value }));
    setErrors((current) => ({ ...current, resourceType: undefined }));
    if (value === 'YouTube Playlist') {
      setResourceSource('link');
      setPdfFile(null);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      setErrors((current) => ({ ...current, resourceFile: undefined }));
    }
  };

  const switchResourceSource = (nextSource) => {
    if (submitting || nextSource === resourceSource) return;
    if (nextSource === 'upload' && form.resourceType === 'YouTube Playlist') return;
    setResourceSource(nextSource);
    setErrors((current) => ({
      ...current,
      resourceFile: undefined,
      resourceLink: undefined,
    }));
  };

  const acceptImage = (file) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error('Unsupported image format', 'Use a JPG, PNG or WebP image under 5 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Image is too large', 'Please choose a photo smaller than 5 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setImageFile(file);
    setErrors((current) => ({ ...current, image: undefined }));
  };

  const handleFileChange = (event) => {
    acceptImage(event.target.files?.[0]);
  };

  const removeImage = () => {
    setImageFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    if (submitting) return;
    acceptImage(event.dataTransfer.files?.[0]);
  };

  const acceptPdf = (file) => {
    if (!file) return;
    const looksLikePdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    if (!looksLikePdf) {
      toast.error(
        'PDF files only',
        'Upload your notes as a PDF, or switch to “Paste Link” for Google Drive / YouTube.',
      );
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_RESOURCE_BYTES) {
      toast.error('PDF is too large', 'Please choose a PDF smaller than 10 MB.');
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      return;
    }
    setPdfFile(file);
    setErrors((current) => ({ ...current, resourceFile: undefined }));
  };

  const handlePdfChange = (event) => {
    acceptPdf(event.target.files?.[0]);
  };

  const removePdf = () => {
    setPdfFile(null);
    if (pdfInputRef.current) pdfInputRef.current.value = '';
  };

  const handlePdfDrop = (event) => {
    event.preventDefault();
    setPdfDragging(false);
    if (submitting) return;
    acceptPdf(event.dataTransfer.files?.[0]);
  };

  const validate = () => {
    const nextErrors = {};
    const title = form.title.trim();
    const description = form.description.trim();
    const price = form.price.trim();

    if (title.length < 5) nextErrors.title = 'Give your post a clear title (at least 5 characters).';
    else if (title.length > titleLimit) nextErrors.title = `Keep the title under ${titleLimit} characters.`;

    if (isResource) {
      if (!RESOURCE_UNIVERSITIES.includes(form.university)) {
        nextErrors.university = 'Choose a university.';
      }
      const department = form.department.trim();
      if (department.length < 2) {
        nextErrors.department = 'Enter your department (at least 2 characters).';
      } else if (department.length > 80) {
        nextErrors.department = 'Keep the department under 80 characters.';
      }
      if (!SEMESTER_NUMBERS.includes(Number(form.semester))) {
        nextErrors.semester = 'Choose a semester (1–8).';
      }
      const course = form.courseName.trim();
      if (course.length < 2) {
        nextErrors.course = 'Enter the course name (e.g. Calculus, DLD, DSA).';
      } else if (course.length > 100) {
        nextErrors.course = 'Keep the course name under 100 characters.';
      }
      if (!RESOURCE_TYPES.includes(form.resourceType)) {
        nextErrors.resourceType = 'Choose a resource type.';
      }
      if (resourceSource === 'upload') {
        if (!pdfFile) nextErrors.resourceFile = 'Choose a PDF file to upload.';
        else if (pdfFile.size > MAX_RESOURCE_BYTES) {
          nextErrors.resourceFile = 'PDF must be 10 MB or smaller.';
        }
      } else {
        const link = resourceLink.trim();
        if (!link) nextErrors.resourceLink = 'Paste a Google Drive, YouTube or other public link.';
        else if (link.length > 2000) nextErrors.resourceLink = 'Keep the link under 2,000 characters.';
        else if (!isValidExternalUrl(link)) {
          nextErrors.resourceLink = 'Enter a full link starting with https://';
        }
      }
      if (description.length < 10) {
        nextErrors.description = 'Add a little more detail (at least 10 characters).';
      } else if (description.length > 2000) {
        nextErrors.description = 'Keep the description under 2,000 characters.';
      }
      return nextErrors;
    }

    if (!UNIVERSITIES.includes(form.university)) nextErrors.university = 'Choose a university.';
    if (isListing) {
      if (!PAID_CATEGORIES.includes(form.category)) nextErrors.category = 'Choose a category.';
    } else if (!isFreeNote && !PAID_REQUEST_CATEGORIES.includes(form.category)) {
      nextErrors.category = 'Choose a category.';
    }

    if (requiresPrice) {
      if (!price) {
        nextErrors.price = isListing ? 'Enter a price in PKR.' : 'Enter a budget in PKR.';
      } else if (!/^\d+$/.test(price)) {
        nextErrors.price = 'Use whole rupees only — no decimals or commas.';
      } else if (Number(price) > 99999999) {
        nextErrors.price = 'That amount is too large. Keep it under Rs. 10 crore.';
      }
    }

    if (isMarketplaceListing && !imageFile) {
      nextErrors.image = 'Add a photo of your item — Marketplace listings can’t be published without one.';
    }

    if (description.length < 15) {
      nextErrors.description = 'Add a little more detail (at least 15 characters).';
    } else if (description.length > 1500) {
      nextErrors.description = 'Keep the description under 1,500 characters.';
    }

    if (isTutoring) {
      if (form.subjects.trim().length < 2) {
        nextErrors.subjects = isListing
          ? 'List at least one subject you teach.'
          : 'Tell tutors which subject you need help with.';
      }
      if (form.subjects.trim().length > 120) {
        nextErrors.subjects = 'Keep subjects under 120 characters.';
      }
      if (!RATE_TYPES.some((option) => option.value === form.rateType)) {
        nextErrors.rateType = isListing
          ? 'Choose how you charge.'
          : 'Choose a preferred rate type.';
      }
      if (!MODES.some((option) => option.value === form.mode)) {
        nextErrors.mode = isListing
          ? 'Choose how sessions are delivered.'
          : 'Choose a preferred mode.';
      }
    }

    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstKey = Object.keys(nextErrors)[0];
      toast.error('Almost there', nextErrors[firstKey]);
      const elementId = FIELD_IDS[firstKey];
      window.requestAnimationFrame(() => {
        const element = elementId ? document.getElementById(elementId) : null;
        element?.focus();
        element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    setErrors({});
    setSubmitting(true);
    let uploadedImagePath = null;
    let uploadedResourcePath = null;

    try {
      if (isResource) {
        let fileUrl = '';
        let isExternalLink = false;

        if (resourceSource === 'upload') {
          const path = `${user.id}/${makeStorageFileName('pdf')}`;
          const { error: uploadError } = await supabase.storage
            .from(RESOURCE_BUCKET)
            .upload(path, pdfFile, {
              cacheControl: '31536000',
              upsert: false,
              contentType: 'application/pdf',
            });
          if (uploadError) throw uploadError;
          uploadedResourcePath = path;
          const { data: publicUrlData } = supabase.storage
            .from(RESOURCE_BUCKET)
            .getPublicUrl(path);
          fileUrl = publicUrlData?.publicUrl || '';
          if (!fileUrl) throw new Error('Could not create a public link for the uploaded PDF.');
        } else {
          fileUrl = resourceLink.trim();
          isExternalLink = true;
        }

        const { error: insertError } = await supabase
          .from('resources')
          .insert({
            uploaded_by: user.id,
            title: form.title.trim(),
            description: form.description.trim(),
            university: form.university,
            department: form.department.trim(),
            semester: Number(form.semester),
            course_name: form.courseName.trim(),
            resource_type: form.resourceType,
            file_or_link_url: fileUrl,
            is_external_link: isExternalLink,
          })
          .select('id')
          .single();

        if (insertError) throw insertError;

        if (refreshProfile) {
          try {
            await refreshProfile();
          } catch (refreshError) {
            console.error('Profile refresh failed:', refreshError);
          }
        }

        toast.success(
          'Resource submitted for approval',
          'An admin will review it before it appears in the Study Vault. You earn +10 Contributor Karma once it is approved.',
        );
        navigate('/profile', { replace: true });
        return;
      }

      let imageUrl = null;
      if (isMarketplaceListing && imageFile) {
        const ext =
          imageFile.type === 'image/png'
            ? 'png'
            : imageFile.type === 'image/webp'
              ? 'webp'
              : 'jpg';
        const path = `${user.id}/${makeStorageFileName(ext)}`;
        const { error: uploadError } = await supabase.storage
          .from(LISTING_IMAGE_BUCKET)
          .upload(path, imageFile, {
            cacheControl: '31536000',
            upsert: false,
            contentType: imageFile.type,
          });
        if (uploadError) throw uploadError;
        uploadedImagePath = path;
        const { data: publicUrlData } = supabase.storage
          .from(LISTING_IMAGE_BUCKET)
          .getPublicUrl(path);
        imageUrl = publicUrlData?.publicUrl || null;
      }

      const sharedFields = {
        user_id: user.id,
        title: form.title.trim(),
        description: form.description.trim(),
        category: isFreeNote ? FREE_NOTE_REQUEST_CATEGORY : form.category,
        university: form.university,
        image_url: imageUrl,
        subjects_taught: isTutoring ? form.subjects.trim() : null,
        rate_type: isTutoring ? form.rateType : null,
        mode: isTutoring ? form.mode : null,
      };

      let payload;
      if (isListing) {
        payload = {
          ...sharedFields,
          price: Number(form.price),
          offers_free_demo: offersDemo,
        };
      } else {
        payload = {
          ...sharedFields,
          budget: isFreeNote ? 0 : Number(form.price),
          request_kind: isFreeNote ? 'free_note' : 'paid',
        };
      }

      const table = isListing ? 'listings' : 'requests';
      const { data: created, error: insertError } = await supabase
        .from(table)
        .insert(payload)
        .select('id')
        .single();

      if (insertError) throw insertError;

      toast.success(
        isListing ? 'Listing submitted for approval' : 'Request submitted for approval',
        isListing
          ? 'An admin will review it before it appears on the Marketplace or Tutors feed. Track it in My posts.'
          : 'An admin will review it before it appears on the Wanted Board. Track it in My posts.',
      );

      navigate(isListing ? `/listings/${created.id}` : `/requests/${created.id}`, {
        replace: true,
      });
    } catch (error) {
      console.error('Post creation failed:', error);
      if (uploadedImagePath) {
        supabase.storage
          .from(LISTING_IMAGE_BUCKET)
          .remove([uploadedImagePath])
          .catch(() => {});
      }
      if (uploadedResourcePath) {
        supabase.storage
          .from(RESOURCE_BUCKET)
          .remove([uploadedResourcePath])
          .catch(() => {});
      }
      toast.error(
        isResource
          ? 'Could not submit your resource'
          : isListing
            ? 'Could not submit your listing'
            : 'Could not submit your request',
        getErrorMessage(error),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const priceLabel = isListing ? 'Price (PKR)' : 'Budget (PKR)';
  const submitLabel = isListing
    ? 'Submit Listing for Approval'
    : isRequest
      ? 'Submit Request for Approval'
      : 'Submit Resource for Approval';
  const submitBusyLabel = 'Submitting…';
  // Every post mode renders its heading/subtitle in the same stacked grid cell
  // so switching tabs never changes the header height and the tab row stays put.
  const activeMode = isListing ? 'listing' : isResource ? 'resource' : isFreeNote ? 'free_note' : 'request';
  const headerVariants = [
    {
      key: 'listing',
      title: 'Pass it on. Post a listing.',
      subtitle:
        'Sell a book, rent out a room, offer a campus service or list peer tutoring. Add the details once and let verified students reach you directly on WhatsApp.',
    },
    {
      key: 'resource',
      title: 'Share notes. Help your campus.',
      subtitle:
        'Upload a PDF or paste a Google Drive / YouTube Playlist link. Everything in the Study Vault is 100% free — and every approved upload earns +10 Contributor Karma.',
    },
    {
      key: 'request',
      title: 'Ask your campus. Post a request.',
      subtitle:
        'Looking for a tutor, a textbook, a lab kit or a campus service? Tell students what you need and your budget — verified peers can reply in one tap.',
    },
    {
      key: 'free_note',
      title: 'Ask your campus. Post a request.',
      subtitle:
        'Looking for free notes, past papers, slides or lab manuals? Tell the Wanted Board which course you need help with and classmates can reach out on WhatsApp.',
    },
  ];
  const cancelTo = isResource ? '/vault' : isRequest ? '/requests' : '/';
  const titlePlaceholder = isResource
    ? 'e.g. Calculus I — Limits, Derivatives & Integrals (Handwritten Notes)'
    : isListing
      ? isTutoring
        ? 'e.g. Calculus II Crash Course — Midterms & Finals prep'
        : 'e.g. Hibbeler Statics 14th Edition — barely used'
      : isFreeNote
        ? 'e.g. Looking for Calculus II solved past papers'
        : 'e.g. Need a Calculus 2 tutor before midterms';
  const descriptionPlaceholder = isResource
    ? 'What does this cover? Mention chapters, topics, the semester outline or how it helped you…'
    : isListing
      ? isTutoring
        ? 'Which topics do you cover, your teaching style, availability and how sessions work…'
        : 'Describe the condition, what’s included, pick-up spot or how sessions work…'
      : isFreeNote
        ? 'Name the course, university, semester and topics you need notes for, plus how classmates can share them…'
        : 'Explain what you need, your deadline, preferred timing and any details that help helpers respond…';

  const previewListing = useMemo(
    () => ({
      id: 'preview',
      user_id: user?.id,
      title: form.title.trim() || 'Your listing title will appear here',
      category: form.category || '',
      university: form.university || profile?.university || 'NED',
      price: form.price ? Number(form.price) : 0,
      image_url: isMarketplaceListing ? imagePreview || null : null,
      subjects_taught: form.subjects,
      rate_type: form.rateType,
      mode: form.mode,
      offers_free_demo: offersDemo,
      owner: {
        id: profile?.id,
        full_name: profile?.full_name || 'Your name',
        university: profile?.university || form.university,
        is_verified: profile?.is_verified,
        rating_average: profile?.rating_average || 0,
        rating_count: profile?.rating_count || 0,
        contributor_points: profile?.contributor_points || 0,
      },
    }),
    [form, imagePreview, isMarketplaceListing, offersDemo, profile, user?.id],
  );

  const previewRequest = useMemo(
    () => ({
      id: 'preview',
      user_id: user?.id,
      title: form.title.trim() || 'Your request title will appear here',
      description: form.description.trim() || 'Your description will appear here as you type it in.',
      category: isFreeNote ? FREE_NOTE_REQUEST_CATEGORY : form.category || '',
      request_kind: isFreeNote ? 'free_note' : 'paid',
      university: form.university || profile?.university || 'SSUET',
      budget: isFreeNote ? 0 : form.price ? Number(form.price) : 0,
      subjects_taught: form.subjects,
      rate_type: form.rateType,
      mode: form.mode,
      status: 'open',
      created_at: new Date().toISOString(),
      owner: {
        ...profile,
        full_name: profile?.full_name || 'Your name',
        university: profile?.university || form.university,
      },
    }),
    [form, isFreeNote, profile, user?.id],
  );

  const previewResource = useMemo(
    () => ({
      title: form.title.trim() || 'Your resource title will appear here',
      description:
        form.description.trim() || 'Your description will appear here as you type it in.',
      university: form.university || 'NED',
      department: form.department.trim() || 'Your department',
      semester: Number(form.semester) || 1,
      course_name: form.courseName.trim() || 'Course name',
      resource_type: form.resourceType || 'Note',
      is_external_link: resourceSource === 'link',
      downloads_count: 0,
      uploader: {
        ...profile,
        full_name: profile?.full_name || 'Your name',
        university: profile?.university || form.university,
      },
    }),
    [form, profile, resourceSource],
  );

  const hasPreviewContent = Boolean(
    form.title.trim() ||
      form.description.trim() ||
      form.category ||
      (isResource &&
        (form.courseName.trim() || form.department.trim() || form.resourceType)),
  );

  const tips = isResource
    ? [
        'Upload clear, searchable PDFs — scanned handwritten notes should be easy to read.',
        'Use the exact course name (e.g. Calculus II, DLD, DSA) so juniors can find it quickly.',
        'Sharing a YouTube Playlist or Drive folder? Make sure link sharing is set to “Anyone with the link”.',
      ]
    : isListing
      ? [
          'Mention your campus and a safe meeting spot (canteen, library, admin block).',
          'For tutoring, add subjects, rate type and whether you offer the free 15-min demo.',
          'Good lighting in your photo makes second-hand items sell faster.',
        ]
      : [
          isFreeNote
            ? 'Name the course code, semester and topics you need — it helps classmates check their folders.'
            : 'Be clear about your budget, deadline and whether you prefer online or on-campus.',
          'Mention your university so students who have already taken the course can spot your post.',
          'Verified students can reply directly on WhatsApp in one tap.',
        ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-4 sm:px-6 sm:pt-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="inline-flex items-center rounded-md border-l-2 border-brand-500 bg-brand-50 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-brand-700">
          Create a post
        </span>
        <div className="mt-3 grid">
          {headerVariants.map((variant) => {
            const active = variant.key === activeMode;
            return (
              <h1
                key={variant.key}
                aria-hidden={active ? undefined : 'true'}
                className={cn(
                  'col-start-1 row-start-1 text-[1.8rem] font-extrabold leading-[1.1] tracking-[-0.035em] text-ink-900 sm:text-[2.15rem]',
                  active ? 'visible' : 'invisible',
                )}
              >
                {variant.title}
              </h1>
            );
          })}
        </div>
        <div className="mt-2 grid">
          {headerVariants.map((variant) => {
            const active = variant.key === activeMode;
            return (
              <p
                key={variant.key}
                aria-hidden={active ? undefined : 'true'}
                className={cn(
                  'col-start-1 row-start-1 max-w-2xl text-sm leading-6 text-ink-500',
                  active ? 'visible' : 'invisible',
                )}
              >
                {variant.subtitle}
              </p>
            );
          })}
        </div>
      </div>

      {/* 3-option post type selector */}
      <div className="mt-5 max-w-3xl">
        <div
          className="grid grid-cols-1 gap-1.5 rounded-2xl border border-ink-100 bg-white p-1.5 shadow-card sm:grid-cols-3"
          role="tablist"
          aria-label="Post type"
        >
          {POST_TYPES.map((option) => {
            const active = postType === option.value;
            const Icon = option.icon;
            const activeShell =
              option.value === 'listing'
                ? 'bg-brand-600 text-white shadow-[0_10px_24px_-12px_rgba(24,94,67,0.8)]'
                : option.value === 'resource'
                  ? 'bg-brand-900 text-white shadow-[0_10px_24px_-12px_rgba(9,35,26,0.8)]'
                  : 'bg-ink-900 text-white shadow-[0_10px_24px_-12px_rgba(13,19,16,0.8)]';
            const iconShell = active
              ? option.value === 'listing'
                ? 'bg-white/15 text-white'
                : 'bg-saffron-400 text-ink-950'
              : option.value === 'request'
                ? 'bg-saffron-50 text-saffron-800'
                : 'bg-brand-50 text-brand-700';
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchType(option.value)}
                className={cn(
                  'flex min-h-[62px] select-none items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:px-3.5',
                  active ? activeShell : 'text-ink-600 hover:bg-cream-100',
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                    iconShell,
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-extrabold leading-tight">
                    {option.label}
                  </span>
                  <span
                    className={cn(
                      'mt-0.5 block text-[10.5px] font-medium leading-tight',
                      active ? 'text-white/65' : 'text-ink-400',
                    )}
                  >
                    {option.sub}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {isRequest ? (
          <div className="mt-3 rounded-2xl border border-ink-100 bg-white p-2 shadow-card">
            <p className="px-2 pt-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
              What are you requesting?
            </p>
            <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {[
                {
                  value: 'paid',
                  label: 'Paid Item / Tutor Request',
                  sub: 'Offer a budget for books, kits, services or tutoring',
                  icon: ShoppingBag,
                },
                {
                  value: 'free_note',
                  label: 'Free Note Request',
                  sub: 'Ask for free notes, past papers or lab manuals',
                  icon: LibraryBig,
                },
              ].map((option) => {
                const active = requestKind === option.value;
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => switchRequestKind(option.value)}
                    aria-pressed={active}
                    className={cn(
                      'flex select-none items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                      active
                        ? option.value === 'free_note'
                          ? 'bg-brand-700 text-white'
                          : 'bg-ink-900 text-white'
                        : 'bg-cream-50 text-ink-600 hover:bg-cream-100',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        active
                          ? 'bg-white/15 text-white'
                          : option.value === 'free_note'
                            ? 'bg-brand-50 text-brand-700'
                            : 'bg-saffron-50 text-saffron-800',
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={2.1} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold leading-tight">
                        {option.label}
                      </span>
                      <span
                        className={cn(
                          'mt-0.5 block text-[10.5px] leading-tight',
                          active ? 'text-white/65' : 'text-ink-400',
                        )}
                      >
                        {option.sub}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <form onSubmit={handleSubmit} noValidate className={cn(cardClass, 'overflow-hidden')}>
          {/* Section 1 — basics */}
          <div className="p-5 sm:p-7">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Sparkles className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold tracking-tight text-ink-900">
                  The basics
                </h2>
                <p className="text-[11px] text-ink-400">
                  {isResource
                    ? 'What are you sharing?'
                    : isListing
                      ? 'What are you offering?'
                      : isFreeNote
                        ? 'What free notes are you looking for?'
                        : 'What are you looking for?'}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="post-title" className={labelClass}>
                    Title
                  </label>
                  <span className="mb-1.5 text-[11px] font-medium tabular-nums text-ink-400">
                    {form.title.length}/{titleLimit}
                  </span>
                </div>
                <input
                  id="post-title"
                  type="text"
                  maxLength={titleLimit}
                  value={form.title}
                  onChange={updateField('title')}
                  disabled={submitting}
                  placeholder={titlePlaceholder}
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={errors.title ? 'post-title-error' : undefined}
                  className={cn(inputClass, errors.title && inputErrorClass)}
                />
                <FieldError id="post-title-error" message={errors.title} />
              </div>

              {isResource ? (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="post-university" className={labelClass}>
                        University
                      </label>
                      <div className="relative">
                        <select
                          id="post-university"
                          value={form.university}
                          onChange={updateField('university')}
                          disabled={submitting}
                          aria-invalid={Boolean(errors.university)}
                          aria-describedby={errors.university ? 'post-university-error' : undefined}
                          className={cn(
                            selectClass,
                            !form.university && 'text-ink-400',
                            errors.university && inputErrorClass,
                          )}
                        >
                          <option value="" disabled>
                            Select a university
                          </option>
                          {RESOURCE_UNIVERSITIES.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      </div>
                      <FieldError id="post-university-error" message={errors.university} />
                    </div>

                    <div>
                      <label htmlFor="post-department" className={labelClass}>
                        Department
                      </label>
                      <input
                        id="post-department"
                        type="text"
                        list="post-departments"
                        maxLength={80}
                        value={form.department}
                        onChange={updateField('department')}
                        disabled={submitting}
                        placeholder="e.g. Computer Science, SE, EE, BBA"
                        aria-invalid={Boolean(errors.department)}
                        aria-describedby={errors.department ? 'post-department-error' : undefined}
                        className={cn(inputClass, errors.department && inputErrorClass)}
                      />
                      <datalist id="post-departments">
                        {[...new Set([profile?.department, ...DEPARTMENTS].filter(Boolean))].map(
                          (item) => (
                            <option key={item} value={item} />
                          ),
                        )}
                      </datalist>
                      <FieldError id="post-department-error" message={errors.department} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="post-semester" className={labelClass}>
                        Semester
                      </label>
                      <div className="relative">
                        <select
                          id="post-semester"
                          value={form.semester}
                          onChange={updateField('semester')}
                          disabled={submitting}
                          aria-invalid={Boolean(errors.semester)}
                          aria-describedby={errors.semester ? 'post-semester-error' : undefined}
                          className={cn(
                            selectClass,
                            !form.semester && 'text-ink-400',
                            errors.semester && inputErrorClass,
                          )}
                        >
                          <option value="" disabled>
                            Select semester
                          </option>
                          {SEMESTER_NUMBERS.map((number) => (
                            <option key={number} value={String(number)}>
                              {semesterLabel(number)}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      </div>
                      <FieldError id="post-semester-error" message={errors.semester} />
                    </div>

                    <div>
                      <label htmlFor="post-resource-type" className={labelClass}>
                        Resource Type
                      </label>
                      <div className="relative">
                        <select
                          id="post-resource-type"
                          value={form.resourceType}
                          onChange={handleResourceTypeChange}
                          disabled={submitting}
                          aria-invalid={Boolean(errors.resourceType)}
                          aria-describedby={
                            errors.resourceType ? 'post-resource-type-error' : undefined
                          }
                          className={cn(
                            selectClass,
                            !form.resourceType && 'text-ink-400',
                            errors.resourceType && inputErrorClass,
                          )}
                        >
                          <option value="" disabled>
                            Select resource type
                          </option>
                          {RESOURCE_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      </div>
                      <FieldError id="post-resource-type-error" message={errors.resourceType} />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="post-course" className={labelClass}>
                      Course Name
                    </label>
                    <input
                      id="post-course"
                      type="text"
                      maxLength={100}
                      value={form.courseName}
                      onChange={updateField('courseName')}
                      disabled={submitting}
                      placeholder="e.g. Calculus, DLD, DSA, Organic Chemistry"
                      aria-invalid={Boolean(errors.course)}
                      aria-describedby={errors.course ? 'post-course-error' : 'post-course-help'}
                      className={cn(inputClass, errors.course && inputErrorClass)}
                    />
                    <FieldError id="post-course-error" message={errors.course} />
                    {!errors.course ? (
                      <p id="post-course-help" className={helpClass}>
                        Use the course name students search for — juniors will find it in the
                        Study Vault folder.
                      </p>
                    ) : null}
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="post-category" className={labelClass}>
                        Category
                      </label>
                      {isFreeNote ? (
                        <>
                          <div className="flex min-h-[42px] items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-sm font-extrabold text-brand-800">
                            <LibraryBig className="h-4 w-4 shrink-0" aria-hidden="true" />
                            Free Notes
                          </div>
                          <p className={helpClass}>
                            Budget is automatically Rs. 0 — no payment involved.
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="relative">
                            <select
                              id="post-category"
                              value={form.category}
                              onChange={updateField('category')}
                              disabled={submitting}
                              aria-invalid={Boolean(errors.category)}
                              aria-describedby={
                                errors.category ? 'post-category-error' : undefined
                              }
                              className={cn(
                                selectClass,
                                !form.category && 'text-ink-400',
                                errors.category && inputErrorClass,
                              )}
                            >
                              <option value="" disabled>
                                Select a category
                              </option>
                              {(isListing ? PAID_CATEGORIES : PAID_REQUEST_CATEGORIES).map(
                                (category) => (
                                  <option key={category} value={category}>
                                    {category}
                                  </option>
                                ),
                              )}
                            </select>
                            <ChevronDown
                              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          </div>
                          <FieldError id="post-category-error" message={errors.category} />
                        </>
                      )}
                    </div>

                    <div>
                      <label htmlFor="post-university" className={labelClass}>
                        University
                      </label>
                      <div className="relative">
                        <select
                          id="post-university"
                          value={form.university}
                          onChange={updateField('university')}
                          disabled={submitting}
                          aria-invalid={Boolean(errors.university)}
                          aria-describedby={errors.university ? 'post-university-error' : undefined}
                          className={cn(
                            selectClass,
                            !form.university && 'text-ink-400',
                            errors.university && inputErrorClass,
                          )}
                        >
                          <option value="" disabled>
                            Select a university
                          </option>
                          {UNIVERSITIES.map((university) => (
                            <option key={university} value={university}>
                              {university === 'Other'
                                ? 'Other university / institute'
                                : university}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      </div>
                      <FieldError id="post-university-error" message={errors.university} />
                    </div>
                  </div>

                  {requiresPrice ? (
                    <div>
                      <label htmlFor="post-price" className={labelClass}>
                        {priceLabel}
                      </label>
                      <div
                        className={cn(
                          'flex items-stretch overflow-hidden rounded-xl border border-ink-200 bg-white shadow-sm transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10',
                          errors.price &&
                            'border-rose-300 focus-within:border-rose-500 focus-within:ring-rose-500/10',
                        )}
                      >
                        <span className="flex select-none items-center border-r border-ink-100 bg-cream-100 px-3.5 text-sm font-extrabold text-ink-600">
                          Rs.
                        </span>
                        <input
                          id="post-price"
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder={isListing ? 'e.g. 1400' : 'e.g. 1500'}
                          value={form.price}
                          onChange={(event) => {
                            const digits = event.target.value.replace(/[^\d]/g, '').slice(0, 8);
                            setForm((current) => ({ ...current, price: digits }));
                            setErrors((current) => ({ ...current, price: undefined }));
                          }}
                          disabled={submitting}
                          aria-invalid={Boolean(errors.price)}
                          aria-describedby={errors.price ? 'post-price-error' : 'post-price-help'}
                          className="min-w-0 flex-1 border-0 bg-transparent px-3.5 py-2.5 text-sm font-bold tabular-nums text-ink-900 placeholder:font-medium placeholder:text-ink-400 focus:outline-none focus:ring-0 disabled:bg-ink-50"
                        />
                      </div>
                      <FieldError id="post-price-error" message={errors.price} />
                      {!errors.price ? (
                        <p id="post-price-help" className={helpClass}>
                          {isListing
                            ? isTutoring
                              ? 'Your rate for the option selected below. Enter 0 if you are offering it free.'
                              : 'Whole rupees only. Enter 0 if you are giving it away for free.'
                            : isTutoring
                              ? 'Your total budget for tutoring. Enter 0 if you are asking for free help.'
                              : 'Whole rupees only. Enter 0 if you are asking for free help.'}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50/70 p-3.5">
                      <Sparkles
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                        aria-hidden="true"
                      />
                      <p className="text-[11px] leading-5 text-brand-900">
                        <span className="font-extrabold">Free Note Request:</span> budget is
                        automatically Rs. 0. Ask for notes, past papers, slides or lab manuals —
                        no payment involved.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Section 2a — tutoring details */}
          {isTutoring ? (
            <div className="border-t border-ink-50 bg-gradient-to-br from-brand-50/80 via-white to-saffron-50/40 p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
                  <GraduationCap className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
                    Peer Tutoring
                  </p>
                  <h2 className="mt-0.5 text-sm font-extrabold tracking-tight text-ink-900">
                    {isListing ? 'Tutoring details' : 'What kind of tutor do you need?'}
                  </h2>
                  <p className="mt-0.5 text-[11px] leading-5 text-ink-500">
                    {isListing
                      ? 'These details appear on your card and help students pick the right session.'
                      : 'Share your preferred subjects, rate type and mode so the right tutor reaches out.'}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="post-subjects" className={labelClass}>
                    {isListing ? 'Subjects Taught' : 'Subjects Needed'}
                  </label>
                  <input
                    id="post-subjects"
                    type="text"
                    maxLength={120}
                    value={form.subjects}
                    onChange={updateField('subjects')}
                    disabled={submitting}
                    placeholder="e.g. Calculus II, Linear Algebra, Physics"
                    aria-invalid={Boolean(errors.subjects)}
                    aria-describedby={errors.subjects ? 'post-subjects-error' : 'post-subjects-help'}
                    className={cn(inputClass, 'bg-white', errors.subjects && inputErrorClass)}
                  />
                  <FieldError id="post-subjects-error" message={errors.subjects} />
                  {!errors.subjects ? (
                    <p id="post-subjects-help" className={helpClass}>
                      Separate multiple subjects with commas.
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="post-rate-type" className={labelClass}>
                      {isListing ? 'Rate Type' : 'Preferred Rate Type'}
                    </label>
                    <div className="relative">
                      <select
                        id="post-rate-type"
                        value={form.rateType}
                        onChange={updateField('rateType')}
                        disabled={submitting}
                        aria-invalid={Boolean(errors.rateType)}
                        aria-describedby={errors.rateType ? 'post-rate-type-error' : undefined}
                        className={cn(
                          selectClass,
                          'bg-white',
                          !form.rateType && 'text-ink-400',
                          errors.rateType && inputErrorClass,
                        )}
                      >
                        <option value="" disabled>
                          Select rate type
                        </option>
                        {RATE_TYPES.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    </div>
                    <FieldError id="post-rate-type-error" message={errors.rateType} />
                  </div>

                  <div>
                    <label htmlFor="post-mode" className={labelClass}>
                      {isListing ? 'Mode' : 'Preferred Mode'}
                    </label>
                    <div className="relative">
                      <select
                        id="post-mode"
                        value={form.mode}
                        onChange={updateField('mode')}
                        disabled={submitting}
                        aria-invalid={Boolean(errors.mode)}
                        aria-describedby={errors.mode ? 'post-mode-error' : undefined}
                        className={cn(
                          selectClass,
                          'bg-white',
                          !form.mode && 'text-ink-400',
                          errors.mode && inputErrorClass,
                        )}
                      >
                        <option value="" disabled>
                          Select mode
                        </option>
                        {MODES.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    </div>
                    <FieldError id="post-mode-error" message={errors.mode} />
                  </div>
                </div>

                {isListing ? (
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-brand-200/80 bg-white p-3.5 shadow-sm transition hover:border-brand-300">
                    <input
                      type="checkbox"
                      checked={form.offersDemo}
                      onChange={updateField('offersDemo')}
                      disabled={submitting}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-brand-600"
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 text-[13px] font-extrabold text-ink-900">
                        Offers 15-min Free Demo
                        <span className="inline-flex items-center rounded-md bg-saffron-100 px-2 py-1 text-[9px] font-extrabold uppercase leading-none tracking-[0.08em] text-saffron-800">
                          Stand out
                        </span>
                      </span>
                      <span className="mt-1 block text-[11px] leading-5 text-ink-500">
                        Adds a “Free 15-min Demo” badge to your tutor card and detail page so
                        students can try a session before booking.
                      </span>
                    </span>
                  </label>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Section 2b — Study Vault file or link */}
          {isResource ? (
            <div className="border-t border-ink-50 bg-gradient-to-br from-brand-50/70 via-white to-saffron-50/40 p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-900 text-saffron-300 shadow-sm">
                  <UploadCloud className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
                    Study Vault file
                  </p>
                  <h2 className="mt-0.5 text-sm font-extrabold tracking-tight text-ink-900">
                    Upload a PDF or paste a link
                  </h2>
                  <p className="mt-0.5 text-[11px] leading-5 text-ink-500">
                    Direct PDF uploads up to 10 MB, or a Google Drive / YouTube Playlist link.
                    Everything you share stays 100% free.
                  </p>
                </div>
              </div>

              <div
                className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-cream-100 p-1.5"
                role="tablist"
                aria-label="Resource source"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={resourceSource === 'upload'}
                  onClick={() => switchResourceSource('upload')}
                  disabled={submitting || form.resourceType === 'YouTube Playlist'}
                  className={cn(
                    'inline-flex min-h-[42px] select-none items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                    resourceSource === 'upload'
                      ? 'bg-white text-brand-800 shadow-sm ring-1 ring-ink-100'
                      : 'text-ink-500 hover:bg-white/60 hover:text-ink-800',
                    (submitting || form.resourceType === 'YouTube Playlist') &&
                      'cursor-not-allowed opacity-50',
                  )}
                >
                  <FileText className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  Upload PDF
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={resourceSource === 'link'}
                  onClick={() => switchResourceSource('link')}
                  disabled={submitting}
                  className={cn(
                    'inline-flex min-h-[42px] select-none items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                    resourceSource === 'link'
                      ? 'bg-white text-brand-800 shadow-sm ring-1 ring-ink-100'
                      : 'text-ink-500 hover:bg-white/60 hover:text-ink-800',
                    submitting && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <Link2 className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  Paste Drive / YouTube Link
                </button>
              </div>

              {resourceSource === 'upload' ? (
                <div className="mt-4">
                  <input
                    ref={pdfInputRef}
                    id="post-resource-file"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handlePdfChange}
                    disabled={submitting}
                    className="sr-only"
                  />

                  {pdfFile ? (
                    <div className="overflow-hidden rounded-2xl border border-brand-200 bg-white shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-100">
                            <FileText className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-ink-800">
                              {pdfFile.name}
                            </p>
                            <p className="text-[11px] text-ink-400">
                              {formatFileSize(pdfFile.size)} · PDF ready
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor="post-resource-file"
                            className={cn(
                              btnSecondary,
                              'min-h-[38px] cursor-pointer px-3 py-1.5 text-xs',
                            )}
                          >
                            Change
                          </label>
                          <button
                            type="button"
                            onClick={removePdf}
                            disabled={submitting}
                            className={cn(
                              btnGhost,
                              'min-h-[38px] px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700',
                            )}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor="post-resource-file"
                      onDragEnter={(event) => {
                        event.preventDefault();
                        setPdfDragging(true);
                      }}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setPdfDragging(true);
                      }}
                      onDragLeave={(event) => {
                        event.preventDefault();
                        setPdfDragging(false);
                      }}
                      onDrop={handlePdfDrop}
                      className={cn(
                        'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-7 text-center transition focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2',
                        pdfDragging
                          ? 'border-brand-500 bg-brand-50'
                          : 'border-ink-200 bg-white/70 hover:border-brand-300 hover:bg-brand-50/40',
                      )}
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 shadow-sm ring-1 ring-brand-100">
                        <FileText className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                      </span>
                      <span className="mt-3 text-sm font-extrabold text-ink-800">
                        {pdfDragging ? 'Drop the PDF here' : 'Click to upload or drag a PDF'}
                      </span>
                      <span className="mt-1 text-[11px] leading-5 text-ink-400">
                        PDF only · up to 10 MB. Notes, past papers, slides or lab manuals.
                      </span>
                    </label>
                  )}

                  {form.resourceType === 'YouTube Playlist' ? (
                    <p className={helpClass}>
                      YouTube Playlists use a link — choose “Paste Drive / YouTube Link” above.
                    </p>
                  ) : null}
                  <FieldError id="post-resource-file-error" message={errors.resourceFile} />
                </div>
              ) : (
                <div className="mt-4">
                  <label htmlFor="post-resource-link" className={labelClass}>
                    {form.resourceType === 'YouTube Playlist'
                      ? 'YouTube Playlist URL'
                      : 'Google Drive / resource URL'}
                  </label>
                  <div className="relative">
                    <Link2
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                      strokeWidth={2.1}
                      aria-hidden="true"
                    />
                    <input
                      id="post-resource-link"
                      type="url"
                      inputMode="url"
                      autoComplete="off"
                      maxLength={2000}
                      value={resourceLink}
                      onChange={(event) => {
                        setResourceLink(event.target.value);
                        setErrors((current) => ({ ...current, resourceLink: undefined }));
                      }}
                      disabled={submitting}
                      placeholder={
                        form.resourceType === 'YouTube Playlist'
                          ? 'https://www.youtube.com/playlist?list=…'
                          : 'https://drive.google.com/…'
                      }
                      aria-invalid={Boolean(errors.resourceLink)}
                      aria-describedby={
                        errors.resourceLink ? 'post-resource-link-error' : 'post-resource-link-help'
                      }
                      className={cn(
                        inputClass,
                        'pl-10',
                        errors.resourceLink && inputErrorClass,
                      )}
                    />
                  </div>
                  <FieldError id="post-resource-link-error" message={errors.resourceLink} />
                  {!errors.resourceLink ? (
                    <p id="post-resource-link-help" className={helpClass}>
                      Paste a public link. For Google Drive, set sharing to “Anyone with the
                      link”.
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}

          {/* Section 3 — description + optional photo */}
          <div className="border-t border-ink-50 p-5 sm:p-7">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Info className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold tracking-tight text-ink-900">
                  {isMarketplaceListing ? 'Description & photo' : 'Description & details'}
                </h2>
                <p className="text-[11px] text-ink-400">
                  {isResource
                    ? 'Help students know what’s inside and which topics it covers.'
                    : 'Give classmates the details they need to say yes.'}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="post-description" className={labelClass}>
                    Description
                  </label>
                  <span className="mb-1.5 text-[11px] font-medium tabular-nums text-ink-400">
                    {form.description.length}/{descriptionLimit}
                  </span>
                </div>
                <textarea
                  id="post-description"
                  maxLength={descriptionLimit}
                  rows={5}
                  value={form.description}
                  onChange={updateField('description')}
                  disabled={submitting}
                  placeholder={descriptionPlaceholder}
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={errors.description ? 'post-description-error' : undefined}
                  className={cn(
                    textareaClass,
                    'min-h-[140px]',
                    errors.description && inputErrorClass,
                  )}
                />
                <FieldError id="post-description-error" message={errors.description} />
              </div>

              {isResource ? (
                <div className="flex items-start gap-2.5 rounded-2xl border border-saffron-200/70 bg-saffron-50 p-3.5">
                  <Award
                    className="mt-0.5 h-4 w-4 shrink-0 text-saffron-700"
                    aria-hidden="true"
                  />
                  <p className="text-[11px] leading-5 text-saffron-900">
                    <span className="font-extrabold">+10 Contributor Karma</span> is added
                    automatically when you share this resource. Reach 30 points to unlock the Top
                    Contributor badge across your profile, listings and resources.
                  </p>
                </div>
              ) : isMarketplaceListing ? (
                <div id="post-image-section" tabIndex={-1} className="scroll-mt-24 outline-none">
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <p className={cn(labelClass, 'mb-0')}>
                      Photo <span className="text-rose-600">*</span>
                    </p>
                    <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-rose-700 ring-1 ring-inset ring-rose-200">
                      Required
                    </span>
                  </div>
                  <input
                    ref={fileInputRef}
                    id="post-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    disabled={submitting}
                    aria-describedby={errors.image ? 'post-image-error' : undefined}
                    className="sr-only"
                  />

                  {imagePreview ? (
                    <div className="overflow-hidden rounded-2xl border border-ink-100 bg-cream-50">
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-ink-100">
                        <img
                          src={imagePreview}
                          alt="Selected post preview"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-3 top-3 rounded-md bg-white/95 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-brand-800 shadow-sm">
                          Photo ready
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-ink-800">
                            {imageFile?.name}
                          </p>
                          <p className="text-[11px] text-ink-400">
                            {formatFileSize(imageFile?.size)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor="post-image"
                            className={cn(
                              btnSecondary,
                              'min-h-[38px] cursor-pointer px-3 py-1.5 text-xs',
                            )}
                          >
                            Change photo
                          </label>
                          <button
                            type="button"
                            onClick={removeImage}
                            disabled={submitting}
                            className={cn(
                              btnGhost,
                              'min-h-[38px] px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700',
                            )}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor="post-image"
                      onDragEnter={(event) => {
                        event.preventDefault();
                        setDragging(true);
                      }}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={(event) => {
                        event.preventDefault();
                        setDragging(false);
                      }}
                      onDrop={handleDrop}
                      className={cn(
                        'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-7 text-center transition focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2',
                        dragging
                          ? 'border-brand-500 bg-brand-50'
                          : errors.image
                            ? 'border-rose-300 bg-rose-50/40 hover:border-rose-400'
                            : 'border-ink-200 bg-cream-50/70 hover:border-brand-300 hover:bg-brand-50/40',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-sm ring-1',
                          errors.image
                            ? 'text-rose-600 ring-rose-200'
                            : 'text-brand-700 ring-ink-100',
                        )}
                      >
                        <ImagePlus className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                      </span>
                      <span className="mt-3 text-sm font-extrabold text-ink-800">
                        {dragging ? 'Drop the photo here' : 'Click to upload or drag a photo'}
                      </span>
                      <span className="mt-1 text-[11px] leading-5 text-ink-400">
                        Required for Marketplace listings. JPG, PNG or WebP · up to 5 MB. Clear,
                        well-lit photos sell faster.
                      </span>
                    </label>
                  )}
                  <FieldError id="post-image-error" message={errors.image} />
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-start gap-2.5 border-t border-ink-50 bg-saffron-50/70 px-5 py-3.5 sm:px-7">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-saffron-700"
              strokeWidth={2.1}
              aria-hidden="true"
            />
            <p className="text-[11px] leading-5 text-saffron-900">
              <span className="font-extrabold">Every new post is reviewed by an admin first.</span>{' '}
              Your {isListing ? 'listing' : isResource ? 'resource' : 'request'} stays visible only
              to you until it is approved, then it goes live automatically. You can track its
              status in My posts.
            </p>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-ink-50 bg-cream-50/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <Link
              to={cancelTo}
              className={cn(btnGhost, 'justify-center text-sm text-ink-500')}
              aria-disabled={submitting}
              onClick={(event) => {
                if (submitting) event.preventDefault();
              }}
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className={cn(btnPrimary, 'w-full sm:w-auto sm:min-w-[210px]')}
            >
              {submitting ? (
                <Spinner />
              ) : isListing ? (
                <ShoppingBag className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              ) : isResource ? (
                <UploadCloud className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <Megaphone className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              )}
              {submitting ? submitBusyLabel : submitLabel}
            </button>
          </div>
        </form>

        {/* Live preview sidebar */}
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <div className="flex items-center justify-between px-1">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
                Live preview
              </p>
              <h2 className="mt-0.5 text-sm font-extrabold tracking-tight text-ink-900">
                How your {isListing ? 'listing' : isResource ? 'resource' : 'request'} will look
              </h2>
            </div>
            <RotateCcw className="h-4 w-4 text-ink-300" aria-hidden="true" />
          </div>

          <div className="mt-3 min-h-[480px] rounded-3xl border border-ink-100 bg-gradient-to-b from-cream-100 to-cream-50 p-4">
            {isResource ? (
              <ResourcePreviewCard resource={previewResource} />
            ) : isListing ? (
              <ListingCard listing={previewListing} preview />
            ) : (
              <RequestCard request={previewRequest} currentProfile={profile} preview />
            )}
            {!hasPreviewContent ? (
              <p className="mt-3 text-center text-[11px] leading-5 text-ink-400">
                Start typing above — your card updates as you fill in the form.
              </p>
            ) : null}
          </div>

          {profile?.is_verified ? (
            <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50/70 p-3.5">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
              <p className="text-[11px] leading-5 text-brand-900">
                <span className="font-extrabold">Verified Student badge is on.</span> Your posts
                carry the trust mark automatically.
              </p>
            </div>
          ) : (
            <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-saffron-200/70 bg-saffron-50 p-3.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-saffron-700" aria-hidden="true" />
              <p className="text-[11px] leading-5 text-saffron-900">
                <span className="font-extrabold">Your profile isn’t verified yet.</span> You can
                still post, but the Verified Student badge won’t show.{' '}
                <Link
                  to="/profile#verification"
                  className="font-bold underline underline-offset-2"
                >
                  Verify your Student ID
                </Link>
                .
              </p>
            </div>
          )}

          {isResource ? (
            <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-saffron-200/70 bg-saffron-50 p-3.5">
              <Award className="mt-0.5 h-4 w-4 shrink-0 text-saffron-700" aria-hidden="true" />
              <p className="text-[11px] leading-5 text-saffron-900">
                <span className="font-extrabold">Contributor Karma is on.</span> +10 points for
                this upload. Reach 30 points to unlock the Top Contributor badge across your
                profile, listings and resources.
              </p>
            </div>
          ) : null}

          <div className="mt-3 rounded-2xl border border-ink-100 bg-white p-4">
            <p className="text-xs font-extrabold text-ink-800">Tips for a quick response</p>
            <ul className="mt-2.5 space-y-2 text-[11px] leading-5 text-ink-500">
              {tips.map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span
                    className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand-500"
                    aria-hidden="true"
                  />
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
