import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { HyderabadMap } from '../components/HyderabadMap';
import { SafeImage } from '../components/SafeImage';
import { useIssues } from '../context/IssuesContext';
import {
  ISSUE_CATEGORIES,
  SEVERITY_COLORS,
  type IssueCategory,
  type IssueRecord,
} from '../types/echos';

export function MapPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { issues } = useIssues();
  const [selectedCategory, setSelectedCategory] = useState<'All' | IssueCategory>('All');
  const [selectedSeverity, setSelectedSeverity] = useState<
    'All' | 'Critical' | 'High' | 'Medium' | 'Low'
  >('All');
  const [selectedArea, setSelectedArea] = useState<string>('All');
  const requestedIssueId = searchParams.get('issue');

  const [activeIssue, setActiveIssue] = useState<IssueRecord | null>(() => {
    if (requestedIssueId) {
      return issues.find((i) => i.id === requestedIssueId) || issues[0] || null;
    }
    return issues[0] || null;
  });

  const corridors = useMemo(() => {
    const names = Array.from(new Set(issues.map((i) => i.area))).sort();
    return ['All', ...names];
  }, [issues]);

  const filtered = useMemo(
    () =>
      issues.filter((i) => {
        if (selectedCategory !== 'All' && i.category !== selectedCategory) return false;
        if (selectedSeverity !== 'All' && i.severity !== selectedSeverity) return false;
        if (selectedArea !== 'All' && i.area !== selectedArea) return false;
        return true;
      }),
    [issues, selectedCategory, selectedSeverity, selectedArea],
  );

  const demoCount = useMemo(() => filtered.filter((i) => i.isDemo).length, [filtered]);
  const liveCount = filtered.length - demoCount;

  const hasFilters =
    selectedCategory !== 'All' || selectedSeverity !== 'All' || selectedArea !== 'All';

  useEffect(() => {
    if (requestedIssueId) {
      const target = issues.find((i) => i.id === requestedIssueId);
      if (target) {
        setSelectedCategory('All');
        setSelectedSeverity('All');
        setSelectedArea('All');
        setActiveIssue(target);
      }
    }
  }, [requestedIssueId, issues]);

  useEffect(() => {
    if (filtered.length === 0) {
      setActiveIssue(null);
      return;
    }
    const current = activeIssue ? filtered.find((i) => i.id === activeIssue.id) : undefined;
    if (!current) {
      setActiveIssue(filtered[0]);
    } else if (
      current.updatedAt !== activeIssue?.updatedAt ||
      current.status !== activeIssue?.status
    ) {
      setActiveIssue(current);
    }
  }, [filtered, activeIssue]);

  const resetFilters = () => {
    setSelectedCategory('All');
    setSelectedSeverity('All');
    setSelectedArea('All');
  };

  return (
    <AppShell
      title="Live Hyderabad Map"
      subtitle="Interactive spatial view powered by Leaflet & OpenStreetMap"
      headerActions={
        <Link
          to="/report"
          className="inline-flex h-9 items-center rounded-lg bg-[#438BFF] px-3.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#3577E6] whitespace-nowrap shrink-0"
        >
          Pin New Issue
        </Link>
      }
    >
      {/* Map Filter Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter map by category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as 'All' | IssueCategory)}
            className="echos-input h-9 px-3 text-xs"
          >
            <option value="All">All Categories</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter map by severity"
            value={selectedSeverity}
            onChange={(e) =>
              setSelectedSeverity(
                e.target.value as 'All' | 'Critical' | 'High' | 'Medium' | 'Low',
              )
            }
            className="echos-input h-9 px-3 text-xs"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 rounded-lg border border-slate-400/18 px-3 text-xs font-medium text-[#91A0B8] transition-colors hover:bg-[#162238] hover:text-[#F4F7FC]"
            >
              Reset
            </button>
          )}
        </div>

        <p className="font-[var(--font-mono)] text-xs text-[#91A0B8] tabular-nums">
          {demoCount} sample demo
          {liveCount > 0 ? ` · ${liveCount} live` : ''} visible
        </p>
      </div>

      {/* Corridor Quick-Jump Filter Strip */}
      <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1">
        {corridors.map((area) => {
          const active = selectedArea === area;
          return (
            <button
              key={area}
              type="button"
              onClick={() => setSelectedArea(area)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#39D5F2] bg-[#162238] text-[#F4F7FC]'
                  : 'border-slate-400/14 bg-[#0D1525] text-[#91A0B8] hover:text-[#F4F7FC]'
              }`}
            >
              {area === 'All' ? 'All Corridors' : area}
            </button>
          );
        })}
      </div>

      {/* Map + Issue List Split */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="order-2 overflow-hidden rounded-xl border border-slate-400/14 bg-[#0D1525] lg:order-1 lg:col-span-4">
          <div className="border-b border-slate-400/12 px-4 py-3 text-xs font-medium text-[#91A0B8]">
            Reports in View
          </div>
          <div className="max-h-[420px] divide-y divide-slate-400/10 overflow-y-auto lg:max-h-[590px]">
            {filtered.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-xs text-[#91A0B8]">No issues match these filters.</p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-3 rounded-lg border border-slate-400/20 px-3.5 py-1.5 text-xs font-medium text-[#F4F7FC] hover:bg-[#162238]"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              filtered.map((issue) => {
                const isSelected = activeIssue?.id === issue.id;
                return (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => setActiveIssue(issue)}
                    className={`w-full px-4 py-3.5 text-left transition-colors duration-100 ${
                      isSelected ? 'bg-[#162238]' : 'hover:bg-[#111C2E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-[var(--font-mono)] text-[#91A0B8]">
                        {issue.reportCode}
                      </span>
                      <span
                        className="font-medium"
                        style={{ color: SEVERITY_COLORS[issue.severity] }}
                      >
                        {issue.severity}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[13px] font-medium leading-snug text-[#F4F7FC]">
                      {issue.title}
                    </p>
                    <p className="mt-1.5 truncate text-[11px] text-[#91A0B8]">
                      {issue.area} · {issue.category} · {issue.status} ·{' '}
                      <span className={issue.isDemo ? 'text-[#91A0B8]' : 'text-[#32C98B]'}>
                        {issue.isDemo ? 'Demo' : 'Live'}
                      </span>
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="order-1 flex flex-col gap-4 lg:order-2 lg:col-span-8">
          <div className="rounded-xl border border-slate-400/14 bg-[#0D1525] p-3">
            <HyderabadMap
              issues={filtered}
              heightClass="h-[360px] sm:h-[440px] lg:h-[480px]"
              selectedIssueId={activeIssue?.id || null}
              onSelectIssue={(iss) => setActiveIssue(iss)}
              onInspectIssue={(iss) => navigate(`/issues/${iss.id}`)}
            />
          </div>

          {activeIssue && (
            <div className="flex flex-col gap-4 rounded-xl border border-slate-400/14 bg-[#0D1525] p-4 sm:flex-row sm:items-center">
              <SafeImage
                src={activeIssue.imageUrl}
                alt={activeIssue.title}
                className="aspect-[16/10] w-full rounded-lg object-cover sm:h-24 sm:w-40 shrink-0"
                fallbackLabel={activeIssue.category}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-[#91A0B8]">
                  <span className="font-[var(--font-mono)] text-[#39D5F2]">
                    {activeIssue.reportCode}
                  </span>
                  {' · '}
                  {activeIssue.category}
                  {' · '}
                  <span style={{ color: SEVERITY_COLORS[activeIssue.severity] }}>
                    {activeIssue.severity}
                  </span>
                  {' · '}
                  <span className={activeIssue.isDemo ? 'text-[#91A0B8]' : 'text-[#32C98B]'}>
                    {activeIssue.isDemo ? 'Sample demo record' : 'Live submitted report'}
                  </span>
                </p>
                <h3 className="mt-1 truncate text-sm font-semibold text-[#F4F7FC]">
                  {activeIssue.title}
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#91A0B8]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#438BFF]" />
                  <span className="truncate">{activeIssue.address}</span>
                </p>
              </div>
              <Link
                to={`/issues/${activeIssue.id}`}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#438BFF] px-4 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#3577E6] whitespace-nowrap shrink-0"
              >
                Inspect
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
