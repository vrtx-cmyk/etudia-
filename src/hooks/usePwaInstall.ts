import { useCallback, useEffect, useState } from 'react';
import { isStandalonePwa } from '../lib/push';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    cachedDeferredPrompt = event as BeforeInstallPromptEvent;
    promptListeners.forEach((cb) => cb());
  });
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => cachedDeferredPrompt,
  );
  const [isStandalone, setIsStandalone] = useState<boolean>(() => isStandalonePwa());
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const syncPrompt = () => setDeferredPrompt(cachedDeferredPrompt);
    promptListeners.add(syncPrompt);

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const onDisplayModeChange = () => setIsStandalone(isStandalonePwa());
    const onAppInstalled = () => {
      cachedDeferredPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    mediaQuery.addEventListener('change', onDisplayModeChange);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      promptListeners.delete(syncPrompt);
      mediaQuery.removeEventListener('change', onDisplayModeChange);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        cachedDeferredPrompt = null;
        setDeferredPrompt(null);
      }
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt]);

  return {
    isStandalone,
    canPromptInstall: Boolean(deferredPrompt),
    installing,
    promptInstall,
  };
}
