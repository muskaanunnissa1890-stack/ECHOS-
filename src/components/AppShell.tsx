import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  HelpCircle,
  Home,
  Info,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Mail,
  Map as MapIcon,
  Menu,
  PlusCircle,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { EchosLogo } from './EchosLogo';
import { useAuth } from '../context/AuthContext';
import { useIssues } from '../context/IssuesContext';
import { SEVERITY_COLORS } from '../types/echos';

interface AppShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  headerActions?: React.ReactNode;
}

export function AppShell({ title, subtitle, children, headerActions }: AppShellProps) {
  const { user, isAdmin, isDemoSession, logout } = useAuth();
  const { issues } = useIssues();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const navItems = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Report Issue', to: '/report', icon: PlusCircle },
    { label: 'Live Map', to: '/map', icon: MapIcon },
    { label: 'Issue Explorer', to: '/issues', icon: ListChecks },
    { label: 'Admin Console', to: '/admin', icon: ShieldCheck },
  ];

  const recentAlerts = useMemo(
    () =>
      issues
        .filter(
          (i) =>
            (i.severity === 'Critical' || i.severity === 'High') &&
            i.status !== 'Resolved' &&
            i.status !== 'Rejected',
        )
        .slice(0, 5),
    [issues],
  );

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Close notification popover on outside click or Escape
  useEffect(() => {
    if (!notifOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [notifOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    if (q) {
      navigate(`/issues?search=${encodeURIComponent(q)}`);
      setSearchValue('');
    } else {
      navigate('/issues');
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'EC';

  const renderNavLinks = (onClick?: () => void) => (
    <div className="flex flex-col gap-0.5">
      <Link
        to="/"
        onClick={onClick}
        className="flex min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-[#91A0B8] transition-colors duration-150 hover:bg-[#111C2E] hover:text-[#F4F7FC] whitespace-nowrap shrink-0"
      >
        <Home className="h-4 w-4 shrink-0 text-[#91A0B8]" />
        <span>Overview Site</span>
      </Link>

      <div className="my-2.5 border-t border-slate-400/12" />
      <p className="mb-1.5 px-3 text-[11px] font-medium text-[#91A0B8]/70">Workspace</p>

      {navItems.map((item) => {
        const Icon = item.icon;
        const active =
          location.pathname === item.to ||
          (item.to === '/issues' && location.pathname.startsWith('/issues/'));
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
              active
                ? 'bg-[#162238] text-[#F4F7FC]'
                : 'text-[#91A0B8] hover:bg-[#111C2E] hover:text-[#F4F7FC]'
            }`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#39D5F2]' : 'text-[#91A0B8]'}`} />
            <span>{item.label}</span>
          </Link>
        );
      })}

      <Link
        to={isAdmin ? '/admin#ai-assistant' : '/dashboard#ai-assistant'}
        onClick={onClick}
        className="flex min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-[#91A0B8] transition-colors duration-150 hover:bg-[#111C2E] hover:text-[#F4F7FC] whitespace-nowrap shrink-0"
      >
        <Sparkles className="h-4 w-4 shrink-0 text-[#8872FF]" />
        <span>AI Assistant</span>
      </Link>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] bg-[#080D18] text-[#F4F7FC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col border-r border-slate-400/14 bg-[#0B1220]">
        <div className="flex h-16 items-center px-5 border-b border-slate-400/14">
          <Link to="/" aria-label="ECHOS Home">
            <EchosLogo variant="dark" size="sm" />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          {renderNavLinks()}

          <div className="my-5 border-t border-slate-400/12" />

          <p className="mb-1.5 px-3 text-[11px] font-medium text-[#91A0B8]/70">Resources</p>
          <div className="flex flex-col gap-0.5">
            <Link
              to="/about"
              className="flex min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-[#91A0B8] transition-colors hover:bg-[#111C2E] hover:text-[#F4F7FC]"
            >
              <Info className="h-4 w-4 shrink-0" />
              <span>About ECHOS</span>
            </Link>
            <Link
              to="/contact"
              className="flex min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-[#91A0B8] transition-colors hover:bg-[#111C2E] hover:text-[#F4F7FC]"
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span>Contact & Support</span>
            </Link>
            <Link
              to="/about#how-it-works"
              className="flex min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-[#91A0B8] transition-colors hover:bg-[#111C2E] hover:text-[#F4F7FC]"
            >
              <HelpCircle className="h-4 w-4 shrink-0" />
              <span>Methodology</span>
            </Link>
          </div>
        </div>

        {/* Account Footer */}
        <div className="border-t border-slate-400/14 p-3.5">
          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#162238] font-[var(--font-mono)] text-xs font-semibold text-[#39D5F2]">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-[#F4F7FC]">{user.name}</p>
                <p className="truncate text-[11px] text-[#91A0B8]">
                  {isAdmin ? 'Administrator' : isDemoSession ? 'Demo Citizen' : 'Citizen'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#91A0B8] transition-colors hover:bg-[#162238] hover:text-[#F4F7FC]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                to="/login"
                className="flex h-9 items-center justify-center rounded-lg bg-[#438BFF] text-[13px] font-semibold text-white transition-colors hover:bg-[#3577E6]"
              >
                Sign In
              </Link>
              <p className="text-center text-[11px] text-[#91A0B8]/80">
                Viewing Hyderabad demo data
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
          />
          <aside className="relative z-10 flex w-72 max-w-[84vw] flex-col border-r border-slate-400/14 bg-[#0B1220] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
            <div className="flex h-16 items-center justify-between px-4 border-b border-slate-400/14">
              <Link to="/" onClick={() => setMobileMenuOpen(false)}>
                <EchosLogo variant="dark" size="sm" />
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#91A0B8] hover:bg-[#162238] hover:text-[#F4F7FC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>
            <div className="border-t border-slate-400/14 p-3.5">
              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-400/18 text-xs font-medium text-[#F4F7FC] hover:bg-[#162238]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out ({user.name})
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-lg bg-[#438BFF] text-sm font-semibold text-white"
                >
                  Sign In
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-slate-400/14 bg-[#080D18]/92 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-400/18 text-[#F4F7FC] hover:bg-[#111C2E] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-semibold tracking-tight text-[#F4F7FC] sm:text-base">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-[#91A0B8] sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#91A0B8]" />
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Search reports..."
                aria-label="Search civic reports"
                className="echos-input h-9 w-52 pl-9 pr-3 text-xs placeholder:text-[#91A0B8]/65 lg:w-60"
              />
            </form>

            {/* Priority Alerts Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-expanded={notifOpen}
                aria-label="Open priority alerts"
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                  notifOpen
                    ? 'border-[#438BFF] bg-[#162238] text-[#F4F7FC]'
                    : 'border-slate-400/18 bg-[#0D1525] text-[#91A0B8] hover:border-slate-400/30 hover:text-[#F4F7FC]'
                }`}
              >
                <Bell className="h-4 w-4" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-400/20 bg-[#0D1525] p-2 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-400/12 px-2.5 pb-2.5 pt-1.5">
                    <span className="text-xs font-semibold text-[#F4F7FC]">
                      Open Priority Alerts
                    </span>
                    <span className="font-[var(--font-mono)] text-[11px] text-[#91A0B8] tabular-nums">
                      {recentAlerts.length}
                    </span>
                  </div>
                  <div className="mt-1 divide-y divide-slate-400/10">
                    {recentAlerts.length === 0 ? (
                      <p className="px-2.5 py-6 text-center text-xs text-[#91A0B8]">
                        No open critical or high alerts.
                      </p>
                    ) : (
                      recentAlerts.map((alert) => (
                        <Link
                          key={alert.id}
                          to={`/issues/${alert.id}`}
                          onClick={() => setNotifOpen(false)}
                          className="block rounded-lg px-2.5 py-2.5 transition-colors hover:bg-[#162238]"
                        >
                          <p className="line-clamp-1 text-xs font-medium text-[#F4F7FC]">
                            {alert.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#91A0B8]">
                            <span style={{ color: SEVERITY_COLORS[alert.severity] }}>
                              {alert.severity}
                            </span>
                            {' · '}
                            {alert.area}
                            {' · '}
                            <span className="font-[var(--font-mono)]">{alert.reportCode}</span>
                            {' · '}
                            <span className={alert.isDemo ? 'text-[#91A0B8]' : 'text-[#32C98B]'}>
                              {alert.isDemo ? 'Demo' : 'Live'}
                            </span>
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {headerActions}
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
