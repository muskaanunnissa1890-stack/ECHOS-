const RELOAD_GUARD_KEY = 'echos_pwa_reload_guard';

function reloadOnce(): void {
  try {
    if (sessionStorage.getItem(RELOAD_GUARD_KEY) === '1') return;
    sessionStorage.setItem(RELOAD_GUARD_KEY, '1');
  } catch {
    // Ignore storage errors
  }
  window.location.reload();
}

export function registerPWA(): void {
  if (typeof window === 'undefined') return;

  // Clear reload guard once the page finishes loading cleanly
  window.addEventListener('load', () => {
    window.setTimeout(() => {
      try {
        sessionStorage.removeItem(RELOAD_GUARD_KEY);
      } catch {
        // Ignore storage errors
      }
    }, 5000);
  });

  // Recover gracefully if Vite encounters a missing hashed chunk after a deploy
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    reloadOnce();
  });

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        // Check for updates immediately and whenever the installed app returns to foreground
        void registration.update().catch(() => undefined);

        const checkOnResume = () => {
          if (document.visibilityState === 'visible') {
            void registration.update().catch(() => undefined);
          }
        };
        document.addEventListener('visibilitychange', checkOnResume);
      })
      .catch((err) => {
        console.warn('ECHOS service worker registration skipped:', err);
      });

    // Reload once when an updated service worker takes control over an older one
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      reloadOnce();
    });
  });
}
