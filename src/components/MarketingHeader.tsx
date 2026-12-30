import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Download, Instagram, Menu, X } from 'lucide-react';
import { EchosLogo } from './EchosLogo';
import { useAuth } from '../context/AuthContext';
import { triggerInstallPopup, usePWAInstall } from '../hooks/usePWAInstall';

const INSTAGRAM_URL = 'https://www.instagram.com/echos_____/';

const PRIMARY_NAV = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Report Issue', to: '/report' },
  { label: 'Live Map', to: '/map' },
  { label: 'Issues', to: '/issues' },
  { label: 'About', to: '/about' },
];

export function MarketingHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAdmin } = useAuth();
  const { isInstalled } = usePWAInstall();
  const location = useLocation();

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-400/14 bg-[#080D18]/92 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-5 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <Link to="/" className="whitespace-nowrap shrink-0" aria-label="ECHOS Home">
          <EchosLogo variant="dark" size="sm" />
        </Link>

        {/* Zone 2: Clean Single-Line Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-[13px] font-medium"
        >
          {PRIMARY_NAV.map((item) => {
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`relative py-5 whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  active ? 'text-[#F4F7FC]' : 'text-[#91A0B8] hover:text-[#F4F7FC]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#39D5F2]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Social, Install, Admin & Primary Auth Action */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {!isInstalled && (
            <button
              type="button"
              onClick={triggerInstallPopup}
              aria-label="Install ECHOS shortcut app"
              title="Install ECHOS shortcut app"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#91A0B8] transition-colors duration-150 hover:bg-[#111C2E] hover:text-[#39D5F2]"
            >
              <Download className="h-[18px] w-[18px]" />
            </button>
          )}
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Follow @echos_____ on Instagram"
            title="@echos_____ on Instagram"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#91A0B8] transition-colors duration-150 hover:bg-[#111C2E] hover:text-[#39D5F2]"
          >
            <Instagram className="h-[18px] w-[18px]" />
          </a>
          <span className="h-4 w-px bg-slate-400/20" aria-hidden="true" />
          <Link
            to="/admin"
            className={`text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
              isActive('/admin')
                ? 'text-[#F4F7FC]'
                : 'text-[#91A0B8] hover:text-[#F4F7FC]'
            }`}
          >
            {isAdmin ? 'Admin Console' : 'Admin'}
          </Link>
          <span className="h-4 w-px bg-slate-400/20" aria-hidden="true" />
          <Link
            to={user ? '/dashboard' : '/login'}
            className="whitespace-nowrap shrink-0 rounded-lg bg-[#438BFF] px-4 py-2 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-[#3577E6]"
          >
            {user ? 'Open Workspace' : 'Sign In'}
          </Link>
        </div>

        {/* Mobile Actions: Install, Instagram & Menu Trigger */}
        <div className="flex lg:hidden items-center gap-2 shrink-0">
          {!isInstalled && (
            <button
              type="button"
              onClick={triggerInstallPopup}
              aria-label="Install ECHOS shortcut app"
              title="Install ECHOS shortcut app"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-400/18 text-[#91A0B8] transition-colors hover:bg-[#111C2E] hover:text-[#39D5F2]"
            >
              <Download className="h-[18px] w-[18px]" />
            </button>
          )}
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Follow @echos_____ on Instagram"
            title="@echos_____ on Instagram"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-400/18 text-[#91A0B8] transition-colors hover:bg-[#111C2E] hover:text-[#39D5F2]"
          >
            <Instagram className="h-[18px] w-[18px]" />
          </a>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-400/18 text-[#F4F7FC] transition-colors hover:bg-[#111C2E]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-400/14 bg-[#0D1525] px-5 py-4 lg:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {[{ label: 'Home', to: '/' }, ...PRIMARY_NAV, { label: 'Contact', to: '/contact' }].map(
              (item) => {
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#162238] text-[#F4F7FC]'
                        : 'text-[#91A0B8] hover:bg-[#111C2E] hover:text-[#F4F7FC]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              },
            )}
            <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-slate-400/14 pt-4">
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-lg border border-slate-400/20 text-sm font-medium text-[#F4F7FC] hover:bg-[#162238]"
              >
                Admin
              </Link>
              <Link
                to={user ? '/dashboard' : '/login'}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-lg bg-[#438BFF] text-sm font-semibold text-white hover:bg-[#3577E6]"
              >
                {user ? 'Workspace' : 'Sign In'}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
