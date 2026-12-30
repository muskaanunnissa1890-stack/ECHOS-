import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MapPin,
  PlusCircle,
  Search,
  Table,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { useIssues } from '../context/IssuesContext';
import {
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  SEVERITY_COLORS,
  STATUS_COLORS,
  type IssueCategory,
  type IssueSeverity,
  type IssueStatus,
} from '../types/echos';

const PAGE_SIZE = 10;

export function IssuesPage() {
  const { issues, loading } = useIssues();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('search') || '');
  const [categoryFilter, setCategoryFilter] = useState<'All' | IssueCategory>(() => {
    const c = searchParams.get('category');
    return c && ISSUE_CATEGORIES.includes(c as IssueCategory) ? (c as IssueCategory) : 'All';
  });
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | IssueStatus>(() => {
    const s = searchParams.get('status');
    if (s === 'Pending') return 'Pending';
    return s && ISSUE_STATUSES.includes(s as IssueStatus) ? (s as IssueStatus) : 'All';
  });
  const [severityFilter, setSeverityFilter] = useState<'All' | IssueSeverity>(() => {
    const sv = searchParams.get('severity');
    return sv && ISSUE_SEVERITIES.includes(sv as IssueSeverity) ? (sv as IssueSeverity) : 'All';
  });
  const [sortBy, setSortBy] = useState<'date' | 'severity' | 'status'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [mineOnly, setMineOnly] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const q = searchParams.get('search');
    const c = searchParams.get('category');
    const s = searchParams.get('status');
    const sv = searchParams.get('severity');
    if (q !== null) {
      setQuery(q);
      setPage(1);
    }
    if (c && ISSUE_CATEGORIES.includes(c as IssueCategory)) {
      setCategoryFilter(c as IssueCategory);
      setPage(1);
    }
    if (s === 'Pending' || (s && ISSUE_STATUSES.includes(s as IssueStatus))) {
      setStatusFilter(s as 'Pending' | IssueStatus);
      setPage(1);
    }
    if (sv && ISSUE_SEVERITIES.includes(sv as IssueSeverity)) {
      setSeverityFilter(sv as IssueSeverity);
      setPage(1);
    }
  }, [searchParams]);

  const severityWeight: Record<IssueSeverity, number> = {
    Critical: 4,
    High: 3,
    Medium: 2,
    Low: 1,
  };

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const list = issues.filter((item) => {
      if (mineOnly && user && item.submittedBy !== user.uid) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (statusFilter === 'Pending') {
        if (
          item.status !== 'Pending' &&
          item.status !== 'Submitted' &&
          item.status !== 'Under Review'
        ) {
          return false;
        }
      } else if (statusFilter !== 'All' && item.status !== statusFilter) {
        return false;
      }
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (term) {
        const hay =
          `${item.reportCode} ${item.title} ${item.area} ${item.address} ${item.category}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'date') {
        cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === 'severity') {
        cmp = severityWeight[a.severity] - severityWeight[b.severity];
      } else {
        cmp = a.status.localeCompare(b.status);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [issues, user, mineOnly, query, categoryFilter, statusFilter, severityFilter, sortBy, sortDir]);

  const hasFilters =
    mineOnly ||
    query.trim().length > 0 ||
    categoryFilter !== 'All' ||
    statusFilter !== 'All' ||
    severityFilter !== 'All';

  const resetFilters = () => {
    setMineOnly(false);
    setQuery('');
    setCategoryFilter('All');
    setSeverityFilter('All');
    setStatusFilter('All');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(filtered.length, safePage * PAGE_SIZE);
  const visibleRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (field: 'date' | 'severity' | 'status') => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
    setPage(1);
  };

  return (
    <AppShell
      title="Issue Explorer"
      subtitle="Search, filter, and inspect community reports across Hyderabad"
      headerActions={
        <Link
          to="/report"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#438BFF] px-3.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#3577E6] whitespace-nowrap shrink-0"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          New Report
        </Link>
      }
    >
      {/* Unified Filter Bar */}
      <div className="mb-4 grid gap-2.5 rounded-xl border border-slate-400/14 bg-[#0D1525] p-3.5 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative sm:col-span-2 lg:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#91A0B8]" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID, title, area, or landmark..."
            aria-label="Search civic issues"
            className="echos-input h-9 w-full pl-9 pr-3 text-xs placeholder:text-[#91A0B8]/60"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value as 'All' | IssueCategory);
            setPage(1);
          }}
          className="echos-input h-9 px-3 text-xs lg:col-span-2"
        >
          <option value="All">All Categories</option>
          {ISSUE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by severity"
          value={severityFilter}
          onChange={(e) => {
            setSeverityFilter(e.target.value as 'All' | IssueSeverity);
            setPage(1);
          }}
          className="echos-input h-9 px-3 text-xs lg:col-span-2"
        >
          <option value="All">All Severities</option>
          {ISSUE_SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'All' | 'Pending' | IssueStatus);
            setPage(1);
          }}
          className="echos-input h-9 px-3 text-xs lg:col-span-2"
        >
          <option value="All">All Statuses</option>
          <option value="Pending">Pending Review (Open)</option>
          {ISSUE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <div className="flex items-center justify-end gap-2 lg:col-span-2">
          <div className="inline-flex h-9 items-center gap-0.5 rounded-lg border border-slate-400/14 bg-[#080D18] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                viewMode === 'table'
                  ? 'bg-[#162238] text-[#F4F7FC]'
                  : 'text-[#91A0B8] hover:text-[#F4F7FC]'
              }`}
            >
              <Table className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-pressed={viewMode === 'cards'}
              className={`inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                viewMode === 'cards'
                  ? 'bg-[#162238] text-[#F4F7FC]'
                  : 'text-[#91A0B8] hover:text-[#F4F7FC]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
          </div>
        </div>
      </div>

      {/* Results Meta Row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#91A0B8]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-[var(--font-mono)] tabular-nums">
            {filtered.length} matching · {filtered.filter((i) => i.isDemo).length} sample demo
            {filtered.some((i) => !i.isDemo)
              ? ` · ${filtered.filter((i) => !i.isDemo).length} live`
              : ''}
          </span>
          {user && (
            <button
              type="button"
              onClick={() => {
                setMineOnly((v) => !v);
                setPage(1);
              }}
              aria-pressed={mineOnly}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                mineOnly
                  ? 'border-[#39D5F2] bg-[#39D5F2]/12 text-[#39D5F2]'
                  : 'border-slate-400/18 text-[#91A0B8] hover:text-[#F4F7FC]'
              }`}
            >
              My Reports
            </button>
          )}
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-[#39D5F2] hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Results Container */}
      <div className="overflow-hidden rounded-xl border border-slate-400/14 bg-[#0D1525]">
        {viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-slate-400/12 bg-[#080D18]/60 text-[11px] font-medium text-[#91A0B8]">
                <tr>
                  <th className="px-5 py-3">Report ID</th>
                  <th className="px-4 py-3">Issue Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Corridor</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('severity')}
                      className="inline-flex items-center gap-1 hover:text-[#F4F7FC]"
                    >
                      Severity
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-[#F4F7FC]"
                    >
                      Status
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-[#F4F7FC]"
                    >
                      Submitted
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-400/10">
                {loading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={8} className="px-5 py-3.5">
                        <div className="h-4 w-full animate-pulse rounded bg-[#162238]" />
                      </td>
                    </tr>
                  ))
                ) : visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-14 text-center">
                      <p className="text-sm text-[#91A0B8]">No reports match your current filters.</p>
                      {hasFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-3 rounded-lg border border-slate-400/20 px-4 py-1.5 text-xs font-medium text-[#F4F7FC] hover:bg-[#162238]"
                        >
                          Reset Filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((issue) => (
                    <tr
                      key={issue.id}
                      className="transition-colors duration-100 hover:bg-[#111C2E]"
                    >
                      <td className="px-5 py-3 font-[var(--font-mono)] whitespace-nowrap">
                        <span className="text-[#39D5F2]">{issue.reportCode}</span>
                        <span className={`ml-1.5 text-[10px] ${issue.isDemo ? 'text-[#91A0B8]' : 'text-[#32C98B]'}`}>
                          {issue.isDemo ? 'Demo' : 'Live'}
                        </span>
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <Link
                          to={`/issues/${issue.id}`}
                          className="block truncate font-medium text-[#F4F7FC] hover:text-[#39D5F2]"
                        >
                          {issue.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-[#91A0B8] whitespace-nowrap">
                        {issue.category}
                      </td>
                      <td className="px-4 py-3 text-[#91A0B8] whitespace-nowrap">{issue.area}</td>
                      <td
                        className="px-4 py-3 font-medium whitespace-nowrap"
                        style={{ color: SEVERITY_COLORS[issue.severity] }}
                      >
                        {issue.severity}
                      </td>
                      <td
                        className="px-4 py-3 font-medium whitespace-nowrap"
                        style={{ color: STATUS_COLORS[issue.status] }}
                      >
                        {issue.status}
                      </td>
                      <td className="px-4 py-3 font-[var(--font-mono)] text-[#91A0B8] tabular-nums whitespace-nowrap">
                        {new Date(issue.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <Link
                          to={`/issues/${issue.id}`}
                          className="font-medium text-[#39D5F2] hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 sm:p-5">
            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-64 animate-pulse rounded-xl border border-slate-400/12 bg-[#111C2E]"
                  />
                ))}
              </div>
            ) : visibleRows.length === 0 ? (
              <div className="py-14 text-center">
                <p className="text-sm text-[#91A0B8]">No reports match your current filters.</p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-3 rounded-lg border border-slate-400/20 px-4 py-1.5 text-xs font-medium text-[#F4F7FC] hover:bg-[#162238]"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleRows.map((issue) => (
                  <Link
                    key={issue.id}
                    to={`/issues/${issue.id}`}
                    className="group flex flex-col overflow-hidden rounded-xl border border-slate-400/14 bg-[#080D18] transition-colors duration-150 hover:border-slate-400/30"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#111C2E]">
                      <SafeImage
                        src={issue.imageUrl}
                        alt={issue.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        fallbackLabel={issue.category}
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-[var(--font-mono)] text-[#39D5F2]">
                          {issue.reportCode}
                          <span className={`ml-1.5 text-[10px] ${issue.isDemo ? 'text-[#91A0B8]' : 'text-[#32C98B]'}`}>
                            {issue.isDemo ? 'Demo' : 'Live'}
                          </span>
                        </span>
                        <span
                          className="font-medium"
                          style={{ color: SEVERITY_COLORS[issue.severity] }}
                        >
                          {issue.severity}
                        </span>
                      </div>
                      <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-[#F4F7FC] transition-colors group-hover:text-[#39D5F2]">
                        {issue.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-[#91A0B8]">
                        {issue.category}
                        {' · '}
                        <span style={{ color: STATUS_COLORS[issue.status] }}>{issue.status}</span>
                      </p>
                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-400/10 pt-3 text-[11px] text-[#91A0B8]">
                        <span className="flex min-w-0 items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0 text-[#438BFF]" />
                          <span className="truncate">{issue.area}</span>
                        </span>
                        <span className="shrink-0 font-[var(--font-mono)] tabular-nums">
                          {new Date(issue.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                          })}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex items-center justify-between border-t border-slate-400/12 px-5 py-3 text-xs text-[#91A0B8]">
          <span className="font-[var(--font-mono)] tabular-nums">
            {filtered.length === 0 ? '0 results' : `${startIndex}–${endIndex} of ${filtered.length}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-400/18 transition-colors hover:bg-[#162238] hover:text-[#F4F7FC] disabled:opacity-35"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[44px] text-center font-[var(--font-mono)] tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-400/18 transition-colors hover:bg-[#162238] hover:text-[#F4F7FC] disabled:opacity-35"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
