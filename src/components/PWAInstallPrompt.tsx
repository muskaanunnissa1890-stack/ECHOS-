import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, MonitorSmartphone, Share, X } from 'lucide-react';
import { OPEN_EVENT, usePWAInstall } from '../hooks/usePWAInstall';

const DISMISS_KEY = 'echos_pwa_install_dismissed_v1';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function wasDismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

function markDismissed(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota errors
  }
}

export function PWAInstallPrompt() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [visible, setVisible] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  // Auto-show the shortcut install popup on non-installed sessions unless recently dismissed
  useEffect(() => {
    if (isInstalled || wasDismissedRecently()) return;
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [isInstalled, isInstallable, isIOS]);

  // Allow header "Install App" button to reopen the popup anytime
  useEffect(() => {
    const handleOpen = () => {
      if (isInstalled) return;
      setVisible(true);
      if (!isInstallable) {
        setShowInstructions(true);
      }
    };
    window.addEventListener(OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_EVENT, handleOpen);
  }, [isInstalled, isInstallable]);

  if (isInstalled) return null;

  const handleDismiss = () => {
    markDismissed();
    setVisible(false);
    setShowInstructions(false);
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setVisible(false);
        setShowInstructions(false);
      }
      return;
    }
    setShowInstructions(true);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          role="dialog"
          aria-label="Install ECHOS App"
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[60] w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-slate-400/20 bg-[#0D1525]/96 p-4 shadow-2xl shadow-black/50 backdrop-blur-xl sm:bottom-5 sm:right-5"
        >
          <div className="flex items-start gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt="ECHOS app icon"
              referrerPolicy="no-referrer"
              className="h-12 w-12 shrink-0 rounded-xl border border-[#1E2D4A] bg-[#080D18]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#F4F7FC]">Install ECHOS App</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#91A0B8]">
                    Add ECHOS to your home screen for the full app experience and quick access.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Dismiss install prompt"
                  className="rounded-lg p-1 text-[#91A0B8] transition-colors hover:bg-[#162238] hover:text-[#F4F7FC]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {showInstructions && (
                <div className="mt-3 rounded-xl border border-slate-400/14 bg-[#080D18] p-3 text-xs leading-relaxed text-[#91A0B8]">
                  {isIOS ? (
                    <div className="flex items-start gap-2">
                      <Share className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#39D5F2]" />
                      <p>
                        Tap <span className="font-medium text-[#F4F7FC]">Share</span> in Safari,
                        then choose{' '}
                        <span className="font-medium text-[#F4F7FC]">Add to Home Screen</span>.
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
                      <MonitorSmartphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#39D5F2]" />
                      <p>
                        Open your browser menu (<span className="font-medium text-[#F4F7FC]">⋮</span>
                        ) and tap{' '}
                        <span className="font-medium text-[#F4F7FC]">
                          Install app
                        </span>{' '}
                        or{' '}
                        <span className="font-medium text-[#F4F7FC]">
                          Add to Home screen
                        </span>{' '}
                        (do not use &ldquo;Download page&rdquo;).
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#438BFF] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#3577E6]"
                >
                  <Download className="h-3.5 w-3.5" />
                  {isInstallable ? 'Install App' : isIOS ? 'How to Add' : 'How to Install'}
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-400/18 px-3 text-xs font-medium text-[#91A0B8] transition-colors hover:bg-[#162238] hover:text-[#F4F7FC]"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
