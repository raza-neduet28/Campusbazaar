import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/helpers';
import { btnGhost } from '../lib/styles';

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.navigator.standalone === true
  );
}

function isIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/**
 * Custom PWA install control. Uses the browser's native install prompt where
 * available, and gives platform-specific "Add to Home Screen" guidance on iOS
 * and browsers that do not expose beforeinstallprompt.
 */
export default function InstallButton({ compact = false, className }) {
  const toast = useToast();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => isStandalone());

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      toast.success('CampusBazaar installed', 'You can now open it from your home screen.');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [toast]);

  if (installed) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          toast.success('Installing CampusBazaar', 'Look for the app icon on your home screen.');
        }
      } catch {
        // The prompt can only be used once; ignoring a dismissed prompt is safe.
      }
      setDeferredPrompt(null);
      return;
    }

    if (isIOSDevice()) {
      toast.info('Install on iPhone or iPad', 'Tap the Share button, then choose "Add to Home Screen".');
      return;
    }

    toast.info('Install CampusBazaar', 'Open your browser menu and choose "Install app" or "Add to Home screen".');
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleInstall}
        className={cn(
          'inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-600 transition hover:bg-white hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
          className,
        )}
        aria-label="Install CampusBazaar app"
        title="Install app"
      >
        <Download className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleInstall}
      className={cn(btnGhost, 'px-3 text-xs', className)}
      title="Install CampusBazaar as an app"
    >
      <Download className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
      Install app
    </button>
  );
}
