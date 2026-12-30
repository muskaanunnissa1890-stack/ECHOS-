import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CopyCheck,
  FileText,
  Loader2,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AIIntelligenceAssistant } from '../components/AIIntelligenceAssistant';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useIssues } from '../context/IssuesContext';
import { useToast } from '../context/ToastContext';
import { getUserFriendlyError } from '../lib/firebase';
import {
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  SEVERITY_COLORS,
  STATUS_COLORS,
  type DuplicateMatch,
  type IssueCategory,
  type IssueRecord,
  type IssueSeverity,
  type IssueStatus,
} from '../types/echos';

interface AdminSummary {
  headline: string;
  overview: string;
  patterns: string[];
  recommendedActions: string[];
  generatedAt: string;
}

export function AdminPage() {
  const { user, isAdmin } = useAuth();
  const { issues, updateIssueAsAdmin } = useIssues();
  const { notify } = useToast();

  // AI Summary state
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summary, setSummary] = useState<AdminSummary | null>(null);

  // Duplicate check state
  const [dupTarget, setDupTarget] = useState<IssueRecord | null>(null);
  const [dupLoading, setDupLoading] = useState(false);
  const [dupResults, setDupResults] = useState<{
    summary: string;
    matches: DuplicateMatch[];
  } | null>(null);

  // Queue filter state
  const [queueSearch, setQueueSearch] = useState('');
  const [queueStatus, setQueueStatus] = useState<'All' | IssueStatus>('All');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const analytics = useMemo(() => {
    const total = issues.length;
    const pending = issues.filter(
      (i) => i.status === 'Pending' || i.status === 'Submitted' || i.status === 'Under Review',
    ).length;
    const criticalOpen = issues.filter(
      (i) => i.severity === 'Critical' && i.status !== 'Resolved' && i.status !== 'Rejected',
    ).length;
    const resolved = issues.filter((i) => i.status === 'Resolved').length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    const areaCounts: Record<string, number> = {};
    for (const i of issues) {
      areaCounts[i.area] = (areaCounts[i.area] || 0) + 1;
    }
    const topAreaEntry = Object.entries(areaCounts).sort((a, b) => b[1] - a[1])[0];

    const severityBreakdown = ISSUE_SEVERITIES.map((sev) => ({
      severity: sev,
      count: issues.filter((i) => i.severity === sev).length,
      color: SEVERITY_COLORS[sev],
    }));

    return {
      total,
      pending,
      criticalOpen,
      resolved,
      resolutionRate,
      topArea: topAreaEntry ? `${topAreaEntry[0]} (${topAreaEntry[1]})` : '—',
      severityBreakdown,
    };
  }, [issues]);

  const filteredQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return issues.filter((item) => {
      if (queueStatus !== 'All' && item.status !== queueStatus) return false;
      if (q) {
        const hay = `${item.reportCode} ${item.title} ${item.area} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [issues, queueSearch, queueStatus]);

  const compactIssues = issues.slice(0, 60).map((i) => ({
    id: i.id,
    reportCode: i.reportCode,
    title: i.title,
    description: i.description,
    category: i.category,
    severity: i.severity,
    status: i.status,
    area: i.area,
    address: i.address,
    latitude: i.latitude,
    longitude: i.longitude,
    createdAt: i.createdAt,
  }));

  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await fetch('/api/ai/admin-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issues: compactIssues }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate executive summary.');
      setSummary(data as AdminSummary);
      notify('Briefing generated', 'Grounded executive summary ready.');
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Unable to reach AI endpoint.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleRunDuplicateCheck = async (target: IssueRecord) => {
    setDupTarget(target);
    setDupLoading(true);
    setDupResults(null);
    try {
      const others = compactIssues.filter((i) => i.id !== target.id);
      const res = await fetch('/api/ai/check-duplicates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: target.title,
          description: target.description,
          category: target.category,
          latitude: target.latitude,
          longitude: target.longitude,
          existingIssues: others,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Duplicate check failed.');
      setDupResults({ summary: data.summary, matches: data.matches || [] });
    } catch (err) {
      notify(
        'Duplicate check failed',
        err instanceof Error ? err.message : 'Unable to scan related reports.',
        'error',
      );
    } finally {
      setDupLoading(false);
    }
  };

  const handleQuickUpdate = async (
    issueId: string,
    patch: { status?: IssueStatus; severity?: IssueSeverity; category?: IssueCategory },
  ) => {
    setUpdatingId(issueId);
    try {
      await updateIssueAsAdmin({ issueId, ...patch });
      notify('Record updated', 'Status history entry recorded.');
    } catch (err) {
      notify(
        'Update denied',
        getUserFriendlyError(err, 'Administrator permission required.'),
        'error',
      );
    } finally {
      setUpdatingId(null);
    }
  };

  if (!isAdmin) {
    return (
      <AppShell
        title="Admin Console"
        subtitle="Role-protected triage and executive briefings"
      >
        <div className="mx-auto max-w-lg py-16">
          <div className="rounded-xl border border-slate-400/16 bg-[#0D1525] p-8 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#162238] text-[#438BFF]">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="mt-5 text-lg font-semibold text-[#F4F7FC]">
              Administrator Access Required
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#91A0B8]">
              {user
                ? `Signed in as ${user.name} (${user.role}). Only verified administrator accounts can update report statuses, severities, or internal notes.`
                : 'Sign in with a verified administrator Google account to manage triage queues, review duplicate candidates, and generate executive briefings.'}
            </p>
            <p className="mt-3 text-xs text-[#91A0B8]/80">
              Permissions are enforced by Cloud Firestore security rules.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/login"
                className="inline-flex h-10 items-center rounded-lg bg-[#438BFF] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#3577E6]"
              >
                Sign In
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex h-10 items-center rounded-lg border border-slate-400/20 px-5 text-sm font-medium text-[#F4F7FC] transition-colors hover:bg-[#162238]"
              >
                Return to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Admin Console"
      subtitle="Verified coordinator triage, analytics, and briefings"
      headerActions={
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#32C98B] whitespace-nowrap shrink-0">
          <ShieldCheck className="h-4 w-4" />
          Verified Admin
        </span>
      }
    >
      {/* Unified Single-Elevation Admin Analytics Strip */}
      <section className="mb-6 overflow-hidden rounded-xl border border-slate-400/14 bg-[#0D1525]">
        <div className="grid grid-cols-2 divide-y divide-slate-400/12 sm:grid-cols-3 lg:grid-cols-5 lg:divide-y-0 lg:divide-x">
          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs text-[#91A0B8]">
              <span>Total Queue</span>
              <FileText className="h-3.5 w-3.5 text-[#438BFF]" />
            </div>
            <p className="mt-2 font-[var(--font-mono)] text-2xl font-semibold text-[#F4F7FC] tabular-nums">
              {analytics.total}
            </p>
          </div>
          <div className="border-l border-slate-400/12 p-4 sm:p-5 lg:border-l-0">
            <div className="flex items-center justify-between text-xs text-[#91A0B8]">
              <span>Pending Review</span>
              <Clock className="h-3.5 w-3.5 text-[#F5B94C]" />
            </div>
            <p className="mt-2 font-[var(--font-mono)] text-2xl font-semibold text-[#F4F7FC] tabular-nums">
              {analytics.pending}
            </p>
          </div>
          <div className="p-4 sm:border-l sm:border-slate-400/12 sm:p-5 lg:border-l-0">
            <div className="flex items-center justify-between text-xs text-[#91A0B8]">
              <span>Critical Open</span>
              <AlertTriangle className="h-3.5 w-3.5 text-[#F06B75]" />
            </div>
            <p className="mt-2 font-[var(--font-mono)] text-2xl font-semibold text-[#F06B75] tabular-nums">
              {analytics.criticalOpen}
            </p>
          </div>
          <div className="border-l border-slate-400/12 p-4 sm:p-5 lg:border-l-0">
            <div className="flex items-center justify-between text-xs text-[#91A0B8]">
              <span>Resolution Rate</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-[#32C98B]" />
            </div>
            <p className="mt-2 font-[var(--font-mono)] text-2xl font-semibold text-[#32C98B] tabular-nums">
              {analytics.resolutionRate}%
            </p>
          </div>
          <div className="col-span-2 p-4 sm:col-span-2 sm:border-l sm:border-slate-400/12 sm:p-5 lg:col-span-1 lg:border-l-0">
            <div className="flex items-center justify-between text-xs text-[#91A0B8]">
              <span>Top Hotspot</span>
              <MapPin className="h-3.5 w-3.5 text-[#39D5F2]" />
            </div>
            <p className="mt-2 truncate text-sm font-semibold text-[#F4F7FC]">
              {analytics.topArea}
            </p>
          </div>
        </div>

        {/* Severity Distribution Bar */}
        <div className="border-t border-slate-400/12 px-5 py-3.5">
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#080D18]">
            {analytics.severityBreakdown.map((item) => {
              const pct = analytics.total > 0 ? (item.count / analytics.total) * 100 : 0;
              return (
                <div
                  key={item.severity}
                  style={{ width: `${pct}%`, backgroundColor: item.color }}
                  title={`${item.severity}: ${item.count}`}
                />
              );
            })}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#91A0B8]">
            {analytics.severityBreakdown.map((item) => (
              <span key={item.severity} className="inline-flex items-center gap-1.5">
                <span>{item.severity}</span>
                <span
                  className="font-[var(--font-mono)] font-medium tabular-nums"
                  style={{ color: item.color }}
                >
                  {item.count}
                </span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* AI Briefing & Shared Intelligence Assistant */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="flex flex-col rounded-xl border border-slate-400/14 bg-[#0D1525] lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-400/12 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F4F7FC]">AI Executive Briefing</h2>
              <p className="mt-0.5 text-xs text-[#91A0B8]">
                Synthesized from {issues.filter((i) => i.isDemo).length} sample demo
                {issues.some((i) => !i.isDemo)
                  ? ` + ${issues.filter((i) => !i.isDemo).length} live`
                  : ''}{' '}
                Hyderabad record(s)
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateSummary}
              disabled={summaryLoading}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#8872FF] px-3.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#745CE8] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {summaryLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Generate Summary
            </button>
          </div>

          <div className="flex-1 p-5">
            {summaryError && (
              <p className="mb-4 flex items-center gap-2 rounded-lg border border-[#F06B75]/30 bg-[#F06B75]/10 px-3 py-2 text-xs text-[#F06B75]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {summaryError}
              </p>
            )}

            {summary ? (
              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#39D5F2]">{summary.headline}</h3>
                    {summary.generatedAt && (
                      <span className="font-[var(--font-mono)] text-[11px] text-[#91A0B8] tabular-nums">
                        {new Date(summary.generatedAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#F4F7FC]">
                    {summary.overview}
                  </p>
                </div>
                <div className="border-t border-slate-400/12 pt-4">
                  <p className="text-xs font-medium text-[#F4F7FC]">Observed Patterns</p>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#91A0B8]">
                    {summary.patterns.map((p, idx) => (
                      <li key={idx}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div className="border-t border-slate-400/12 pt-4">
                  <p className="text-xs font-medium text-[#F4F7FC]">Recommended Actions</p>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#32C98B]">
                    {summary.recommendedActions.map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-[200px] items-center justify-center text-center">
                <p className="max-w-sm text-xs leading-relaxed text-[#91A0B8]">
                  Generate an evidence-grounded briefing highlighting hotspot clusters,
                  pending queue concentrations, and priority review items.
                </p>
              </div>
            )}
          </div>
        </section>

        <div className="lg:col-span-6">
          <AIIntelligenceAssistant id="ai-assistant" />
        </div>
      </div>

      {/* Duplicate Detection Inspector Panel */}
      {dupTarget && (
        <section className="mt-6 rounded-xl border border-[#F5B94C]/30 bg-[#0D1525]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-400/12 px-5 py-3.5">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#F5B94C]">
                Duplicate Proximity Check — {dupTarget.reportCode}
              </h3>
              <p className="truncate text-xs text-[#91A0B8]">{dupTarget.title}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDupTarget(null);
                setDupResults(null);
              }}
              aria-label="Close duplicate inspector"
              className="rounded-md p-1.5 text-[#91A0B8] hover:bg-[#162238] hover:text-[#F4F7FC]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="p-5">
            {dupLoading ? (
              <p className="flex items-center gap-2 text-xs text-[#91A0B8]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F5B94C]" />
                Comparing geographic proximity and descriptions...
              </p>
            ) : (
              dupResults && (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-[#F4F7FC]">{dupResults.summary}</p>
                  {dupResults.matches.length > 0 && (
                    <div className="divide-y divide-slate-400/10 border-t border-slate-400/12">
                      {dupResults.matches.map((m) => (
                        <div
                          key={m.id}
                          className="flex flex-col gap-1 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <Link
                              to={`/issues/${m.id}`}
                              className="font-medium text-[#39D5F2] hover:underline"
                            >
                              {m.reportCode} · {m.title}
                            </Link>
                            <p className="mt-0.5 text-[#91A0B8]">{m.reason}</p>
                          </div>
                          <span className="shrink-0 font-[var(--font-mono)] text-[#F4F7FC] tabular-nums">
                            {m.distanceKm} km · {m.similarityScore}%
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        </section>
      )}

      {/* Triage Queue Management Table */}
      <section className="mt-6 overflow-hidden rounded-xl border border-slate-400/14 bg-[#0D1525]">
        <div className="flex flex-col gap-3 border-b border-slate-400/12 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F7FC]">Triage Queue Management</h2>
            <p className="mt-0.5 text-xs text-[#91A0B8] tabular-nums">
              Showing {filteredQueue.length} of {issues.length} (
              {filteredQueue.filter((i) => i.isDemo).length} sample demo
              {filteredQueue.some((i) => !i.isDemo)
                ? `, ${filteredQueue.filter((i) => !i.isDemo).length} live`
                : ''}
              ) · Edits log to status history
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#91A0B8]" />
              <input
                type="search"
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder="Filter queue..."
                aria-label="Filter triage queue"
                className="echos-input h-8 w-44 pl-8 pr-3 text-xs placeholder:text-[#91A0B8]/60"
              />
            </div>
            <select
              aria-label="Filter queue by status"
              value={queueStatus}
              onChange={(e) => setQueueStatus(e.target.value as 'All' | IssueStatus)}
              className="echos-input h-8 px-2.5 text-xs"
            >
              <option value="All">All Statuses</option>
              {ISSUE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-slate-400/12 bg-[#080D18]/60 text-[11px] font-medium text-[#91A0B8]">
              <tr>
                <th className="px-5 py-3">Report</th>
                <th className="px-4 py-3">Corridor</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-400/10">
              {filteredQueue.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-[#91A0B8]">
                    No queue records match your filter.
                  </td>
                </tr>
              ) : (
                filteredQueue.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-[#111C2E]/80"
                  >
                    <td className="max-w-xs px-5 py-3">
                      <Link
                        to={`/issues/${item.id}`}
                        className="block truncate font-medium text-[#F4F7FC] hover:text-[#39D5F2]"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-0.5 font-[var(--font-mono)] text-[11px] text-[#91A0B8]">
                        {item.reportCode}
                        {item.isDemo ? ' · Demo' : ' · Live'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[#91A0B8] whitespace-nowrap">{item.area}</td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Category for ${item.reportCode}`}
                        disabled={updatingId === item.id}
                        value={item.category}
                        onChange={(e) =>
                          void handleQuickUpdate(item.id, {
                            category: e.target.value as IssueCategory,
                          })
                        }
                        className="echos-input h-8 px-2 text-xs"
                      >
                        {ISSUE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Severity for ${item.reportCode}`}
                        disabled={updatingId === item.id}
                        value={item.severity}
                        style={{ color: SEVERITY_COLORS[item.severity] }}
                        onChange={(e) =>
                          void handleQuickUpdate(item.id, {
                            severity: e.target.value as IssueSeverity,
                          })
                        }
                        className="echos-input h-8 px-2 text-xs font-medium"
                      >
                        {ISSUE_SEVERITIES.map((s) => (
                          <option key={s} value={s} style={{ color: '#F4F7FC' }}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Status for ${item.reportCode}`}
                        disabled={updatingId === item.id}
                        value={item.status}
                        style={{ color: STATUS_COLORS[item.status] }}
                        onChange={(e) =>
                          void handleQuickUpdate(item.id, {
                            status: e.target.value as IssueStatus,
                          })
                        }
                        className="echos-input h-8 px-2 text-xs font-medium"
                      >
                        {ISSUE_STATUSES.map((s) => (
                          <option key={s} value={s} style={{ color: '#F4F7FC' }}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={updatingId === item.id}
                        onClick={() => void handleRunDuplicateCheck(item)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-400/18 px-2.5 text-[11px] font-medium text-[#91A0B8] transition-colors hover:border-[#F5B94C]/60 hover:text-[#F5B94C] disabled:opacity-50"
                      >
                        {updatingId === item.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <CopyCheck className="h-3.5 w-3.5" />
                        )}
                        Duplicates
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
