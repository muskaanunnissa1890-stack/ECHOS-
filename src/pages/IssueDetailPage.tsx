import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Check, Clock, Copy, MapPin, ShieldCheck, Sparkles, User } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { HyderabadMap } from '../components/HyderabadMap';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { useIssues } from '../context/IssuesContext';
import { useToast } from '../context/ToastContext';
import { getUserFriendlyError } from '../lib/firebase';
import {
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  SEVERITY_COLORS,
  STATUS_COLORS,
  type IssueSeverity,
  type IssueStatus,
} from '../types/echos';

export function IssueDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    getIssueById,
    historyByIssue,
    notesByIssue,
    loadIssueSubcollections,
    updateIssueAsAdmin,
    addAdminNote,
  } = useIssues();
  const { isAdmin } = useAuth();
  const { notify } = useToast();

  const issue = id ? getIssueById(id) : undefined;

  const [nextStatus, setNextStatus] = useState<IssueStatus>('Under Review');
  const [nextSeverity, setNextSeverity] = useState<IssueSeverity>('Medium');
  const [statusNote, setStatusNote] = useState('');
  const [adminNoteText, setAdminNoteText] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      notify('Copied', `${code} copied to clipboard.`);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      notify('Copy unavailable', 'Please copy the report ID manually.', 'info');
    }
  };

  useEffect(() => {
    if (issue) {
      setNextStatus(issue.status);
      setNextSeverity(issue.severity);
      void loadIssueSubcollections(issue.id);
    }
  }, [issue?.id, issue?.status, issue?.severity, loadIssueSubcollections]);

  if (!issue) {
    return (
      <AppShell title="Issue Not Found">
        <div className="mx-auto max-w-lg rounded-xl border border-slate-400/14 bg-[#0D1525] p-10 text-center">
          <h2 className="text-lg font-semibold text-[#F4F7FC]">Report could not be found</h2>
          <p className="mt-2 text-sm text-[#91A0B8]">
            The requested report ID may have been removed or belongs to another browser session.
          </p>
          <Link
            to="/issues"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-[#438BFF] px-5 text-sm font-semibold text-white hover:bg-[#3577E6]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Issue Explorer
          </Link>
        </div>
      </AppShell>
    );
  }

  const timeline = historyByIssue[issue.id] || [];
  const adminNotes = notesByIssue[issue.id] || [];

  const handleStatusSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateIssueAsAdmin({
        issueId: issue.id,
        status: nextStatus,
        severity: nextSeverity,
        note: statusNote,
      });
      setStatusNote('');
      notify('Issue updated', `Status set to ${nextStatus}.`);
    } catch (err) {
      notify(
        'Update failed',
        getUserFriendlyError(err, 'Unable to save status change.'),
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminNoteText.trim().length < 2) return;
    setSaving(true);
    try {
      await addAdminNote(issue.id, adminNoteText);
      setAdminNoteText('');
      notify('Note saved', 'Internal administrative note recorded.');
    } catch (err) {
      notify(
        'Could not save note',
        getUserFriendlyError(err, 'Permission denied.'),
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title={issue.reportCode}
      subtitle={`${issue.category} · ${issue.area}`}
      headerActions={
        <Link
          to="/issues"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-400/20 px-3 text-xs font-medium text-[#F4F7FC] transition-colors hover:bg-[#162238] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Issues
        </Link>
      }
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Primary Content */}
        <div className="space-y-5 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-slate-400/14 bg-[#0D1525]">
            <SafeImage
              src={issue.imageUrl}
              alt={issue.title}
              className="aspect-[16/9] max-h-80 w-full object-cover"
              fallbackLabel={`No photograph uploaded for ${issue.reportCode}`}
            />
            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#91A0B8]">
                <span className="font-[var(--font-mono)] text-[#39D5F2]">{issue.reportCode}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyCode(issue.reportCode)}
                  aria-label="Copy report ID"
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[#91A0B8] transition-colors hover:bg-[#162238] hover:text-[#F4F7FC]"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3 w-3 text-[#32C98B]" />
                      <span className="text-[#32C98B]">Copied</span>
                    </>
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
                <span aria-hidden="true">·</span>
                <span style={{ color: SEVERITY_COLORS[issue.severity] }}>
                  {issue.severity} priority
                </span>
                <span aria-hidden="true">·</span>
                <span style={{ color: STATUS_COLORS[issue.status] }}>{issue.status}</span>
                <span aria-hidden="true">·</span>
                <span className={issue.isDemo ? 'text-[#91A0B8]' : 'text-[#32C98B]'}>
                  {issue.isDemo ? 'Sample demonstration record' : 'Live submitted report'}
                </span>
              </div>

              <h2 className="mt-3 text-xl font-semibold tracking-tight text-[#F4F7FC] sm:text-2xl">
                {issue.title}
              </h2>
              <p className="mt-3.5 max-w-[68ch] text-sm leading-relaxed text-[#91A0B8]">
                {issue.description}
              </p>

              <div className="mt-6 grid gap-3 border-t border-slate-400/12 pt-4 text-xs text-[#91A0B8] sm:grid-cols-3">
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#438BFF]" />
                  <span className="truncate">{issue.address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#438BFF]" />
                  <span className="font-[var(--font-mono)] tabular-nums">
                    {new Date(issue.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 shrink-0 text-[#438BFF]" />
                  <span className="truncate">{issue.submittedByName}</span>
                </div>
              </div>
            </div>
          </div>

          {/* AI Assessment Card */}
          <div className="rounded-xl border border-slate-400/14 bg-[#0D1525] p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#8872FF]" />
                <h3 className="text-sm font-semibold text-[#F4F7FC]">
                  AI Classification Assessment
                </h3>
              </div>
              <span className="font-[var(--font-mono)] text-xs text-[#91A0B8] tabular-nums">
                {issue.aiConfidence > 0
                  ? `Evidence clarity: ${issue.aiConfidence}%`
                  : 'Manual triage (AI skipped)'}
              </span>
            </div>
            <p className="mt-3 max-w-[68ch] text-sm leading-relaxed text-[#F4F7FC]">
              {issue.aiSummary || 'No AI summary recorded for this submission.'}
            </p>
            {(issue.aiReasoning || issue.aiRecommendedAction) && (
              <div className="mt-4 grid gap-4 border-t border-slate-400/12 pt-4 text-xs sm:grid-cols-2">
                {issue.aiReasoning && (
                  <div>
                    <p className="text-[#91A0B8]">Priority Reasoning</p>
                    <p className="mt-1 leading-relaxed text-[#F4F7FC]">{issue.aiReasoning}</p>
                  </div>
                )}
                {issue.aiRecommendedAction && (
                  <div>
                    <p className="text-[#91A0B8]">Recommended Action</p>
                    <p className="mt-1 leading-relaxed text-[#32C98B]">
                      {issue.aiRecommendedAction}
                    </p>
                  </div>
                )}
              </div>
            )}
            <p className="mt-4 text-[11px] text-[#91A0B8]/75">
              AI assessments support triage review and are not official emergency determinations.
            </p>
          </div>

          {/* Status History Timeline */}
          <div className="rounded-xl border border-slate-400/14 bg-[#0D1525] p-6">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#39D5F2]" />
              <h3 className="text-sm font-semibold text-[#F4F7FC]">Status History</h3>
            </div>
            <div className="mt-5">
              {timeline.length === 0 ? (
                <p className="text-xs text-[#91A0B8]">No status transitions logged yet.</p>
              ) : (
                <ol className="relative space-y-5 border-l border-slate-400/16 pl-5">
                  {timeline.map((entry) => (
                    <li key={entry.id} className="relative">
                      <span
                        className="absolute -left-[24px] top-1 h-2 w-2 rounded-full ring-4 ring-[#0D1525]"
                        style={{ backgroundColor: STATUS_COLORS[entry.newStatus] }}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#F4F7FC]">
                          {entry.previousStatus === 'None'
                            ? `Created as ${entry.newStatus}`
                            : `${entry.previousStatus} → ${entry.newStatus}`}
                        </span>
                        <span className="font-[var(--font-mono)] text-[11px] text-[#91A0B8] tabular-nums">
                          {new Date(entry.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#91A0B8]">{entry.note}</p>
                      <p className="mt-1 text-[11px] text-[#91A0B8]/70">
                        Updated by {entry.updatedByName}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Location Map + Admin Actions */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-xl border border-slate-400/14 bg-[#0D1525] p-4">
            <h3 className="mb-3 text-sm font-semibold text-[#F4F7FC]">Location Pin</h3>
            <HyderabadMap
              issues={[issue]}
              selectedIssueId={issue.id}
              zoom={14}
              heightClass="h-64"
            />
            <p className="mt-2.5 font-[var(--font-mono)] text-[11px] text-[#91A0B8] tabular-nums">
              {issue.latitude.toFixed(5)}, {issue.longitude.toFixed(5)}
            </p>
            <Link
              to={`/map?issue=${encodeURIComponent(issue.id)}`}
              className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-400/20 text-xs font-medium text-[#39D5F2] transition-colors hover:border-[#39D5F2] hover:bg-[#162238]"
            >
              <MapPin className="h-3.5 w-3.5" />
              View on Live Map
            </Link>
          </div>

          {isAdmin && (
            <div className="space-y-5 rounded-xl border border-slate-400/18 bg-[#0D1525] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F7FC]">
                <ShieldCheck className="h-4 w-4 text-[#39D5F2]" />
                <span>Admin Review Controls</span>
              </div>

              <form onSubmit={handleStatusSave} className="space-y-3">
                <div>
                  <label htmlFor="detail-status" className="block text-xs text-[#91A0B8]">
                    Status
                  </label>
                  <select
                    id="detail-status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as IssueStatus)}
                    className="echos-input mt-1 h-9 w-full px-3 text-xs"
                  >
                    {ISSUE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="detail-severity" className="block text-xs text-[#91A0B8]">
                    Severity
                  </label>
                  <select
                    id="detail-severity"
                    value={nextSeverity}
                    onChange={(e) => setNextSeverity(e.target.value as IssueSeverity)}
                    className="echos-input mt-1 h-9 w-full px-3 text-xs"
                  >
                    {ISSUE_SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="detail-note" className="block text-xs text-[#91A0B8]">
                    Transition Note
                  </label>
                  <textarea
                    id="detail-note"
                    rows={2}
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Reason for status update..."
                    className="echos-input mt-1 w-full px-3 py-2 text-xs placeholder:text-[#91A0B8]/55"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 w-full rounded-lg bg-[#438BFF] text-xs font-semibold text-white transition-colors hover:bg-[#3577E6] disabled:opacity-60"
                >
                  Save Status Update
                </button>
              </form>

              <div className="border-t border-slate-400/12 pt-4">
                <h4 className="text-xs font-semibold text-[#F4F7FC]">Internal Notes</h4>
                <form onSubmit={handleAddNote} className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={adminNoteText}
                    onChange={(e) => setAdminNoteText(e.target.value)}
                    placeholder="Add coordinator note..."
                    aria-label="Internal coordinator note"
                    className="echos-input h-9 min-w-0 flex-1 px-3 text-xs placeholder:text-[#91A0B8]/55"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 rounded-lg border border-slate-400/20 px-3 text-xs font-medium text-[#39D5F2] transition-colors hover:bg-[#162238] disabled:opacity-50"
                  >
                    Add
                  </button>
                </form>
                <div className="mt-3 divide-y divide-slate-400/10">
                  {adminNotes.map((n) => (
                    <div key={n.id} className="py-2.5 text-xs">
                      <p className="text-[#F4F7FC]">{n.note}</p>
                      <p className="mt-1 text-[11px] text-[#91A0B8]">
                        {n.createdByName} · {new Date(n.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
