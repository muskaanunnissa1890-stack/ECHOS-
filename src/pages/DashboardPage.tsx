import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  PlusCircle,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AIIntelligenceAssistant } from '../components/AIIntelligenceAssistant';
import { AppShell } from '../components/AppShell';
import { HyderabadMap } from '../components/HyderabadMap';
import { SafeImage } from '../components/SafeImage';
import { useIssues } from '../context/IssuesContext';
import {
  CATEGORY_COLORS,
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  SEVERITY_COLORS,
  STATUS_COLORS,
  type IssueCategory,
  type IssueRecord,
} from '../types/echos';

type MapFilter = 'All' | 'Critical' | 'High' | 'Medium' | 'Low' | 'Resolved';
type RangeFilter = 'all' | '14d' | '7d';

const TOOLTIP_STYLE = {
  backgroundColor: '#080D18',
  borderColor: 'rgba(148,163,184,0.22)',
  borderRadius: '8px',
  color: '#F4F7FC',
  fontSize: '12px',
  boxShadow: '0 12px 28px rgba(0,0,0,0.4)',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const { issues, loading, firestoreIssueCount } = useIssues();
  const [mapFilter, setMapFilter] = useState<MapFilter>('All');
  const [mapCategory, setMapCategory] = useState<'All' | IssueCategory>('All');
  const [range, setRange] = useState<RangeFilter>('all');
  const [selectedIssue, setSelectedIssue] = useState<IssueRecord | null>(null);

  const rangedIssues = useMemo(() => {
    if (range === 'all') return issues;
    const cutoffDays = range === '7d' ? 7 : 14;
    const cutoff = Date.now() - cutoffDays * 86400000;
    return issues.filter((i) => new Date(i.createdAt).getTime() >= cutoff);
  }, [issues, range]);

  const stats = useMemo(() => {
    const total = rangedIssues.length;
    const demoCount = rangedIssues.filter((i) => i.isDemo).length;
    const liveCount = total - demoCount;
    const pending = rangedIssues.filter(
      (i) => i.status === 'Pending' || i.status === 'Submitted' || i.status === 'Under Review',
    ).length;
    const inProgress = rangedIssues.filter((i) => i.status === 'In Progress').length;
    const resolved = rangedIssues.filter((i) => i.status === 'Resolved').length;
    const critical = rangedIssues.filter(
      (i) => i.severity === 'Critical' && i.status !== 'Resolved' && i.status !== 'Rejected',
    ).length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    return { total, demoCount, liveCount, pending, inProgress, resolved, critical, resolutionRate };
  }, [rangedIssues]);

  const priorityQueue = useMemo(() => {
    const weight: Record<string, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };
    return [...rangedIssues]
      .filter((i) => i.status !== 'Resolved' && i.status !== 'Rejected')
      .sort((a, b) => (weight[b.severity] || 0) - (weight[a.severity] || 0))
      .slice(0, 5);
  }, [rangedIssues]);

  const mapIssues = useMemo(() => {
    return rangedIssues.filter((i) => {
      if (mapCategory !== 'All' && i.category !== mapCategory) return false;
      if (mapFilter === 'All') return true;
      if (mapFilter === 'Resolved') return i.status === 'Resolved';
      return i.severity === mapFilter && i.status !== 'Resolved' && i.status !== 'Rejected';
    });
  }, [rangedIssues, mapFilter, mapCategory]);

  useEffect(() => {
    if (!selectedIssue) return;
    const fresh = mapIssues.find((i) => i.id === selectedIssue.id);
    if (!fresh) {
      setSelectedIssue(null);
    } else if (fresh.updatedAt !== selectedIssue.updatedAt || fresh.status !== selectedIssue.status) {
      setSelectedIssue(fresh);
    }
  }, [mapIssues, selectedIssue]);

  const categoryData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const i of rangedIssues) {
      counts[i.category] = (counts[i.category] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([name, count]) => ({
        name: name.split(' ')[0],
        fullName: name,
        count,
        color: CATEGORY_COLORS[name as keyof typeof CATEGORY_COLORS] || '#438BFF',
      }))
      .sort((a, b) => b.count - a.count);
  }, [rangedIssues]);

  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const i of rangedIssues) {
      counts[i.status] = (counts[i.status] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
      color: STATUS_COLORS[name as keyof typeof STATUS_COLORS] || '#91A0B8',
    }));
  }, [rangedIssues]);

  const severityData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of ISSUE_SEVERITIES) counts[s] = 0;
    for (const i of rangedIssues) {
      counts[i.severity] = (counts[i.severity] || 0) + 1;
    }
    return ISSUE_SEVERITIES.map((name) => ({
      name,
      count: counts[name] || 0,
      color: SEVERITY_COLORS[name],
    }));
  }, [rangedIssues]);

  const areaData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const i of rangedIssues) {
      counts[i.area] = (counts[i.area] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([area, count]) => ({ area, count }))
      .sort((a, b) => b.count - a.count);
  }, [rangedIssues]);

  const timelineData = useMemo(() => {
    const buckets: Record<
      string,
      { label: string; reported: number; resolved: number; sortKey: number }
    > = {};
    for (const i of rangedIssues) {
      const d = new Date(i.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!buckets[key]) {
        buckets[key] = {
          label: d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
          reported: 0,
          resolved: 0,
          sortKey: d.getTime(),
        };
      }
      buckets[key].reported += 1;
      if (i.status === 'Resolved') buckets[key].resolved += 1;
    }
    return Object.values(buckets).sort((a, b) => a.sortKey - b.sortKey);
  }, [rangedIssues]);

  const kpiItems = [
    {
      label: 'Total Reports',
      value: stats.total,
      note: `${stats.critical} critical open`,
      icon: FileText,
      accent: '#438BFF',
      to: '/issues',
    },
    {
      label: 'Pending Review',
      value: stats.pending,
      note: 'Pending, submitted & under review',
      icon: Clock,
      accent: '#F5B94C',
      to: '/issues?status=Pending',
    },
    {
      label: 'In Progress',
      value: stats.inProgress,
      note: 'Active resolution workflow',
      icon: Activity,
      accent: '#39D5F2',
      to: '/issues?status=In%20Progress',
    },
    {
      label: 'Resolved',
      value: stats.resolved,
      note: `${stats.resolutionRate}% of selected range`,
      icon: CheckCircle2,
      accent: '#32C98B',
      to: '/issues?status=Resolved',
    },
  ];

  return (
    <AppShell
      title="Urban Intelligence Dashboard"
      subtitle="City-wide civic reporting overview and trends"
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
      {/* Workspace Toolbar */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#91A0B8]">
          Demonstration dataset: <span className="font-[var(--font-mono)] text-[#F4F7FC] tabular-nums">{stats.demoCount}</span> sample record(s)
          {stats.liveCount > 0 && (
            <>
              {' · '}
              <span className="font-[var(--font-mono)] text-[#32C98B] tabular-nums">
                {stats.liveCount} live submitted
              </span>
            </>
          )}
          {firestoreIssueCount > 0 ? ` (${firestoreIssueCount} in Firestore)` : ''}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="#ai-assistant"
            className="text-xs font-medium text-[#8872FF] transition-colors hover:text-[#A291FF] whitespace-nowrap shrink-0"
          >
            Ask AI Assistant
          </a>
          <span className="h-3.5 w-px bg-slate-400/20" aria-hidden="true" />
          <Link
            to="/map"
            className="text-xs font-medium text-[#39D5F2] transition-colors hover:underline whitespace-nowrap shrink-0"
          >
            Full Map
          </Link>
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-400/14 bg-[#0D1525] p-1">
            {[
              { id: 'all', label: 'All Time' },
              { id: '14d', label: '14 Days' },
              { id: '7d', label: '7 Days' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id as RangeFilter)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  range === opt.id
                    ? 'bg-[#162238] text-[#F4F7FC]'
                    : 'text-[#91A0B8] hover:text-[#F4F7FC]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Unified Single-Elevation KPI Strip */}
      <section className="overflow-hidden rounded-xl border border-slate-400/14 bg-[#0D1525]">
        <div className="grid grid-cols-1 divide-y divide-slate-400/12 sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
          {kpiItems.map((card, idx) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                to={card.to}
                className={`group block p-5 transition-colors duration-150 hover:bg-[#111C2E] ${
                  idx % 2 === 1 ? 'sm:border-l sm:border-slate-400/12 xl:border-l-0' : ''
                } ${idx >= 2 ? 'sm:border-t sm:border-slate-400/12 xl:border-t-0' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#91A0B8] transition-colors group-hover:text-[#F4F7FC]">
                    {card.label}
                  </span>
                  <Icon className="h-4 w-4" style={{ color: card.accent }} />
                </div>
                {loading ? (
                  <div className="mt-3 h-8 w-16 animate-pulse rounded-md bg-[#162238]" />
                ) : (
                  <p className="mt-3 font-[var(--font-mono)] text-3xl font-semibold tracking-tight text-[#F4F7FC] tabular-nums">
                    {card.value}
                  </p>
                )}
                <p className="mt-1.5 flex items-center justify-between text-xs text-[#91A0B8]">
                  <span>{card.note}</span>
                  <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:opacity-100" />
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Geographic Map Panel */}
      <section className="mt-6 rounded-xl border border-slate-400/14 bg-[#0D1525] p-5">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F7FC]">
              Geographic Issue Distribution — Hyderabad
            </h2>
            <p className="mt-0.5 text-xs text-[#91A0B8] tabular-nums">
              Showing {mapIssues.length} marker(s) · Select any marker to inspect details
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter dashboard map by category"
              value={mapCategory}
              onChange={(e) => setMapCategory(e.target.value as 'All' | IssueCategory)}
              className="echos-input h-8 px-2.5 text-xs"
            >
              <option value="All">All Categories</option>
              {ISSUE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-slate-400/14 bg-[#080D18] p-0.5">
              {(['All', 'Critical', 'High', 'Medium', 'Low', 'Resolved'] as MapFilter[]).map(
                (f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setMapFilter(f)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      mapFilter === f
                        ? 'bg-[#162238] text-[#F4F7FC]'
                        : 'text-[#91A0B8] hover:text-[#F4F7FC]'
                    }`}
                  >
                    {f}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            <HyderabadMap
              issues={mapIssues}
              selectedIssueId={selectedIssue?.id || null}
              onSelectIssue={(iss) => setSelectedIssue(iss)}
              onInspectIssue={(iss) => navigate(`/issues/${iss.id}`)}
              heightClass="h-[380px]"
            />
          </div>

          <div className="flex h-full flex-col justify-between border-t border-slate-400/12 pt-4 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
            {selectedIssue ? (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-[var(--font-mono)] text-xs text-[#39D5F2]">
                      {selectedIssue.reportCode}
                      <span className="text-[#91A0B8]">
                        {' · '}
                        {selectedIssue.isDemo ? 'Sample demo' : 'Live report'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedIssue(null)}
                      aria-label="Return to priority queue"
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#91A0B8] transition-colors hover:bg-[#162238] hover:text-[#F4F7FC]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Queue
                    </button>
                  </div>

                  <SafeImage
                    src={selectedIssue.imageUrl}
                    alt={selectedIssue.title}
                    className="mt-3 aspect-[16/9] w-full rounded-lg object-cover"
                    fallbackLabel={selectedIssue.category}
                  />

                  <h3 className="mt-3 text-sm font-semibold leading-snug text-[#F4F7FC]">
                    {selectedIssue.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-[#91A0B8]">
                    <span style={{ color: SEVERITY_COLORS[selectedIssue.severity] }}>
                      {selectedIssue.severity}
                    </span>
                    {' · '}
                    {selectedIssue.category}
                    {' · '}
                    {selectedIssue.status}
                  </p>
                  <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-[#91A0B8]">
                    {selectedIssue.description}
                  </p>
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-[#91A0B8]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#438BFF]" />
                    <span className="truncate">{selectedIssue.address}</span>
                  </p>
                </div>

                <Link
                  to={`/issues/${selectedIssue.id}`}
                  className="mt-5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#438BFF] text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#3577E6]"
                >
                  Open Full Detail
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <div className="flex h-full flex-col">
                <div className="flex items-center justify-between border-b border-slate-400/12 pb-3">
                  <div>
                    <h3 className="text-xs font-semibold text-[#F4F7FC]">Priority Watchlist</h3>
                    <p className="text-[11px] text-[#91A0B8]">
                      Click a report to focus on the map
                    </p>
                  </div>
                  <span className="font-[var(--font-mono)] text-[11px] text-[#91A0B8] tabular-nums">
                    {priorityQueue.length}
                  </span>
                </div>
                <div className="divide-y divide-slate-400/10 flex-1">
                  {priorityQueue.length === 0 ? (
                    <p className="py-10 text-center text-xs text-[#91A0B8]">
                      No open reports in the selected range.
                    </p>
                  ) : (
                    priorityQueue.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setMapFilter('All');
                          setMapCategory('All');
                          setSelectedIssue(item);
                        }}
                        className="block w-full py-3 text-left transition-colors hover:bg-[#111C2E]/70 px-1.5 -mx-1.5 rounded-md"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-[var(--font-mono)] text-[#39D5F2]">
                            {item.reportCode}
                          </span>
                          <span
                            className="font-medium"
                            style={{ color: SEVERITY_COLORS[item.severity] }}
                          >
                            {item.severity}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs font-medium text-[#F4F7FC]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#91A0B8]">
                          {item.area} · {item.status} · {item.isDemo ? 'Demo' : 'Live'}
                        </p>
                      </button>
                    ))
                  )}
                </div>
                <Link
                  to="/issues"
                  className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-400/20 text-xs font-medium text-[#F4F7FC] transition-colors hover:bg-[#162238]"
                >
                  Browse All Reports
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Analytics Grid */}
      <section className="mt-6 grid gap-5 lg:grid-cols-12">
        {/* 1. Reports Over Time */}
        <div className="rounded-xl border border-slate-400/14 bg-[#0D1525] p-5 lg:col-span-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#F4F7FC]">Reports & Resolution Trend</h3>
              <p className="mt-0.5 text-xs text-[#91A0B8]">
                Daily submission volume compared against resolved cases
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#91A0B8] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#438BFF]" />
                Reported
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#32C98B]" />
                Resolved
              </span>
            </div>
          </div>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="echosReported" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#438BFF" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#438BFF" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="echosResolved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#32C98B" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#32C98B" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#91A0B8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.14)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#91A0B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="reported"
                  name="Reported"
                  stroke="#438BFF"
                  strokeWidth={2}
                  fill="url(#echosReported)"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#32C98B"
                  strokeWidth={2}
                  fill="url(#echosResolved)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Status Distribution */}
        <div className="rounded-xl border border-slate-400/14 bg-[#0D1525] p-5 lg:col-span-4">
          <h3 className="text-sm font-semibold text-[#F4F7FC]">Status Distribution</h3>
          <p className="mt-0.5 text-xs text-[#91A0B8]">Current workflow breakdown</p>
          <div className="mt-3 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={50}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {statusData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} stroke="#0D1525" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-400/12 pt-3 text-xs">
            {statusData.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-2">
                <span className="truncate text-[#91A0B8]">{item.name}</span>
                <span
                  className="font-[var(--font-mono)] font-medium tabular-nums"
                  style={{ color: item.color }}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Reports by Category */}
        <div className="rounded-xl border border-slate-400/14 bg-[#0D1525] p-5 lg:col-span-6">
          <h3 className="text-sm font-semibold text-[#F4F7FC]">Reports by Category</h3>
          <p className="mt-0.5 text-xs text-[#91A0B8]">
            Infrastructure and environmental classifications
          </p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#91A0B8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.14)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#91A0B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullName || _label}
                />
                <Bar dataKey="count" name="Reports" radius={[4, 4, 0, 0]} maxBarSize={42}>
                  {categoryData.map((entry) => (
                    <Cell key={entry.fullName} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Reports by Hyderabad Area */}
        <div className="rounded-xl border border-slate-400/14 bg-[#0D1525] p-5 lg:col-span-6">
          <h3 className="text-sm font-semibold text-[#F4F7FC]">Reports by Hyderabad Corridor</h3>
          <p className="mt-0.5 text-xs text-[#91A0B8]">Concentration across sampled areas</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={areaData}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 16, bottom: 0 }}
              >
                <CartesianGrid stroke="rgba(148,163,184,0.08)" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#91A0B8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.14)' }}
                  tickLine={false}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="area"
                  width={94}
                  tick={{ fill: '#91A0B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar
                  dataKey="count"
                  name="Reports"
                  fill="#39D5F2"
                  radius={[0, 4, 4, 0]}
                  barSize={14}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Severity Distribution */}
        <div className="flex flex-col rounded-xl border border-slate-400/14 bg-[#0D1525] p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold text-[#F4F7FC]">Severity Distribution</h3>
          <p className="mt-0.5 text-xs text-[#91A0B8]">Priority breakdown across selected range</p>
          <div className="mt-4 h-56 flex-1 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#91A0B8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.14)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#91A0B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Reports" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {severityData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-400/12 pt-3 text-xs">
            {severityData.map((item) => (
              <div key={item.name} className="flex items-center gap-1.5">
                <span className="text-[#91A0B8]">{item.name}</span>
                <span
                  className="font-[var(--font-mono)] font-semibold tabular-nums"
                  style={{ color: item.color }}
                >
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 6. AI Intelligence Assistant */}
        <div className="lg:col-span-7">
          <AIIntelligenceAssistant id="ai-assistant" compact />
        </div>
      </section>
    </AppShell>
  );
}
