import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../lib/helpers';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    label: 'Success',
    labelClass: 'text-brand-700',
    bar: 'bg-brand-500',
  },
  error: {
    label: 'Error',
    labelClass: 'text-rose-700',
    bar: 'bg-rose-500',
  },
  info: {
    label: 'Info',
    labelClass: 'text-sky-700',
    bar: 'bg-sky-500',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (type, title, message) => {
      idRef.current += 1;
      const id = idRef.current;
      setToasts((current) => [...current.slice(-3), { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 4500);
      return id;
    },
    [],
  );

  const value = useMemo(
    () => ({
      success: (title, message) => push('success', title, message),
      error: (title, message) => push('error', title, message),
      info: (title, message) => push('info', title, message),
      dismiss,
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          aria-atomic="false"
          className="pointer-events-none fixed inset-x-0 top-0 z-[120] flex flex-col items-center gap-2 px-3 pt-[max(1rem,env(safe-area-inset-top))] sm:items-end sm:px-6"
        >
          {toasts.map((toast) => {
            const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
            return (
              <div
                key={toast.id}
                role="status"
                className="pointer-events-auto relative flex w-full max-w-sm animate-toast-in items-start overflow-hidden rounded-2xl border border-ink-100 bg-white/95 p-3.5 pl-5 pr-14 shadow-soft backdrop-blur"
              >
                <span className={cn('absolute inset-y-0 left-0 w-1', style.bar)} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className={cn('text-[10px] font-bold uppercase tracking-[0.12em]', style.labelClass)}>
                    {style.label}
                  </p>
                  <p className="mt-0.5 text-sm font-bold leading-5 text-ink-900">{toast.title}</p>
                  {toast.message ? (
                    <p className="mt-0.5 break-words text-xs leading-5 text-ink-500">{toast.message}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  className="absolute right-2.5 top-2.5 rounded-lg px-2 py-1 text-[11px] font-bold text-ink-500 transition hover:bg-ink-50 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  aria-label="Dismiss notification"
                >
                  Close
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside a ToastProvider');
  }
  return context;
}
