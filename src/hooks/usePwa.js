import { useCallback, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

/**
 * Obsługa PWA: rejestracja Service Workera, aktualizacja, instalacja i status sieci.
 */
export function usePwa() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [swReady, setSwReady] = useState(false);
  const [updateSW, setUpdateSW] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
    let cancelled = false;

    try {
      const update = registerSW({
        immediate: true,
        onNeedRefresh() {
          if (!cancelled) setNeedRefresh(true);
        },
        onRegisteredSW(_swUrl, registration) {
          if (!registration) return;
          registration.addEventListener?.('updatefound', () => {
            /* nowy worker w trakcie instalacji — onNeedRefresh poinformuje o aktualizacji */
          });
        },
        onRegisterError(error) {
          console.warn('Kulinaria: nie udało się zarejestrować Service Workera', error);
        },
      });
      setUpdateSW(() => update);
    } catch (error) {
      console.warn('Kulinaria: rejestracja PWA niedostępna', error);
    }

    navigator.serviceWorker.ready
      .then((registration) => {
        if (cancelled) return;
        const markReady = () => {
          if (registration.active) setSwReady(true);
        };
        markReady();
        registration.addEventListener?.('statechange', markReady);
        navigator.serviceWorker.addEventListener('controllerchange', markReady);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!installPrompt) return false;
    try {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      return choice?.outcome === 'accepted';
    } catch {
      setInstallPrompt(null);
      return false;
    }
  }, [installPrompt]);

  const applyUpdate = useCallback(() => {
    if (updateSW) updateSW(true);
  }, [updateSW]);

  const dismissUpdate = useCallback(() => setNeedRefresh(false), []);

  return {
    needRefresh,
    swReady,
    online,
    canInstall: Boolean(installPrompt),
    promptInstall,
    applyUpdate,
    dismissUpdate,
  };
}
