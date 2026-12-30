import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Loader2,
  MapPin,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { HyderabadMap } from '../components/HyderabadMap';
import { useAuth } from '../context/AuthContext';
import { useIssues } from '../context/IssuesContext';
import { useToast } from '../context/ToastContext';
import { HYDERABAD_AREAS } from '../data/hyderabadDemoData';
import { getUserFriendlyError } from '../lib/firebase';
import {
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  SEVERITY_COLORS,
  type AIAnalysisResult,
  type DuplicateMatch,
  type IssueCategory,
  type IssueRecord,
  type IssueSeverity,
} from '../types/echos';

const STEPS = [
  { id: 1, label: 'Issue Details' },
  { id: 2, label: 'Location' },
  { id: 3, label: 'AI Analysis' },
  { id: 4, label: 'Review & Submit' },
];

function getDefaultLocalDateTime() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function ReportPage() {
  const { issues, createIssue } = useIssues();
  const {
    firebaseUser,
    authReady,
    profileLoading,
    resendVerificationEmail,
    refreshAuthUser,
  } = useAuth();
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const submittingRef = useRef(false);

  const [step, setStep] = useState(1);

  // Step 1 fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Road and pothole');
  const [severity, setSeverity] = useState<IssueSeverity>('Medium');
  const [reportedAt, setReportedAt] = useState(getDefaultLocalDateTime);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');

  // Step 2 fields
  const [area, setArea] = useState('Madhapur');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 17.4483,
    lng: 78.3915,
  });
  const [geoLoading, setGeoLoading] = useState(false);

  // Step 3 fields
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AIAnalysisResult | null>(null);
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateMatch[]>([]);
  const [duplicateSummary, setDuplicateSummary] = useState<string | null>(null);

  // Step 4 fields
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<IssueRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [verificationBusy, setVerificationBusy] = useState(false);

  const handleLoadDemoDraft = () => {
    setTitle('Stormwater drain grate dislodged near Mindspace Junction');
    setDescription(
      'During last evening rain, the cast-iron stormwater grate along the left service lane shifted partially out of its concrete collar, creating an open hazard for two-wheelers and pedestrians crossing toward the metro walkway.',
    );
    setCategory('Drainage');
    setSeverity('High');
    setArea('Madhapur');
    setAddress('Opposite Raheja Mindspace Gate B, Inorbit Mall Road, Madhapur');
    setCoords({ lat: 17.4436, lng: 78.3812 });
    setReportedAt(getDefaultLocalDateTime());
    setFormError(null);
    notify('Sample draft loaded', 'Editable demonstration details pre-filled across Steps 1 and 2.', 'info');
  };

  const handleCopyReportId = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(true);
      notify('Report ID copied', `${code} copied to clipboard.`);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      notify('Copy unavailable', 'Please copy the report ID manually.', 'info');
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so re-selecting the exact same file triggers onChange
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Invalid file', 'Please select a JPEG, PNG, or WebP photograph.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Image too large', 'Please select an image under 5 MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      notify('Upload failed', 'Could not read the selected image file.', 'error');
    };
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      // Downscale slightly via canvas so server payload stays crisp and fast
      const img = new Image();
      img.onerror = () => {
        notify('Invalid image', 'The selected file could not be decoded as an image.', 'error');
      };
      img.onload = () => {
        const maxDim = 1024;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          setImagePreview(compressed);
          setImageBase64(compressed.split(',')[1] || null);
          setImageMimeType('image/jpeg');
        } else {
          setImagePreview(dataUrl);
          setImageBase64(dataUrl.split(',')[1] || null);
          setImageMimeType(file.type === 'image/png' ? 'image/png' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg');
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleUseGeolocation = () => {
    if (!navigator.geolocation) {
      notify('Geolocation unavailable', 'Your browser does not support location detection.', 'error');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(5));
        const nextLng = Number(pos.coords.longitude.toFixed(5));
        setCoords({ lat: nextLat, lng: nextLng });
        if (!address.trim()) {
          setAddress(`Pinned coordinates (${nextLat}, ${nextLng})`);
        }
        setGeoLoading(false);
        notify('Location updated', 'Coordinates captured with your permission.');
      },
      () => {
        setGeoLoading(false);
        notify(
          'Permission declined',
          'You can still pick a point on the map or enter an address manually.',
          'info',
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleAnalyzeWithAI = async () => {
    setAnalyzing(true);
    setAiError(null);
    setDuplicateSummary(null);
    setDuplicateMatches([]);

    try {
      const res = await fetch('/api/ai/analyze-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          address: address.trim() || area,
          imageBase64: imageBase64 || undefined,
          imageMimeType: imageBase64 ? imageMimeType : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI analysis failed.');
      }

      const parsedResult = data as AIAnalysisResult;
      setAiResult(parsedResult);
      setCategory(parsedResult.suggestedCategory);
      setSeverity(parsedResult.suggestedSeverity);

      // Run nearby duplicate check in parallel/follow-up
      try {
        const dupRes = await fetch('/api/ai/check-duplicates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            category: parsedResult.suggestedCategory,
            latitude: coords.lat,
            longitude: coords.lng,
            existingIssues: issues.slice(0, 35).map((i) => ({
              id: i.id,
              reportCode: i.reportCode,
              title: i.title,
              description: i.description,
              category: i.category,
              severity: i.severity,
              status: i.status,
              area: i.area,
              latitude: i.latitude,
              longitude: i.longitude,
            })),
          }),
        });
        if (dupRes.ok) {
          const dupData = await dupRes.json();
          setDuplicateMatches(dupData.matches || []);
          setDuplicateSummary(dupData.summary || null);
        }
      } catch {
        // Non-blocking duplicate check
      }

      notify('AI analysis complete', `Suggested ${parsedResult.suggestedCategory} · ${parsedResult.suggestedSeverity}`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach ECHOS AI service.');
    } finally {
      setAnalyzing(false);
    }
  };

  const validateAndNext = () => {
    setFormError(null);
    if (step === 1) {
      if (title.trim().length < 4) {
        setFormError('Please provide a clear issue title (at least 4 characters).');
        return;
      }
      if (description.trim().length < 10) {
        setFormError('Please describe the problem in at least 10 characters.');
        return;
      }
    }
    if (step === 2) {
      if (address.trim().length < 3) {
        setFormError('Please enter a street address or landmark.');
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleResendVerification = async () => {
    setVerificationBusy(true);
    try {
      await resendVerificationEmail();
      notify('Verification sent', 'Check your inbox and click the verification link, then click Refresh.');
    } catch (err) {
      notify('Could not send email', getUserFriendlyError(err, 'Please try again shortly.'), 'error');
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerificationBusy(true);
    try {
      await refreshAuthUser();
      notify('Account refreshed', 'Your verification status and role have been reloaded.');
    } catch (err) {
      notify('Refresh failed', getUserFriendlyError(err, 'Please try again.'), 'error');
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleSubmitReport = async (skipPhotoUpload = false) => {
    if (submittingRef.current) return;
    if (!authReady || profileLoading) {
      setFormError('Account verification is still loading. Please wait a moment and try again.');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setFormError(null);
    try {
      const created = await createIssue({
        title: title.trim(),
        description: description.trim(),
        category,
        severity,
        aiSummary:
          aiResult?.shortSummary || `Citizen report categorized under ${category}.`,
        aiConfidence: aiResult?.confidence ?? 0,
        aiReasoning: aiResult?.severityReasoning,
        aiRecommendedAction: aiResult?.recommendedAction,
        imageUrl: skipPhotoUpload ? undefined : imagePreview || undefined,
        skipPhotoUpload,
        latitude: coords.lat,
        longitude: coords.lng,
        address: address.trim(),
        area,
        reportedAt: reportedAt || undefined,
      });
      setSubmittedRecord(created);
      notify('Report registered', `Report ID: ${created.reportCode}`);
    } catch (err) {
      setFormError(getUserFriendlyError(err, 'Could not save report. Please try again.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedRecord(null);
    setStep(1);
    setTitle('');
    setDescription('');
    setCategory('Road and pothole');
    setSeverity('Medium');
    setReportedAt(getDefaultLocalDateTime());
    setArea('Madhapur');
    setAddress('');
    setCoords({ lat: 17.4483, lng: 78.3915 });
    setImagePreview(null);
    setImageBase64(null);
    setImageMimeType('image/jpeg');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setAiError(null);
    setAiResult(null);
    setDuplicateMatches([]);
    setDuplicateSummary(null);
    setFormError(null);
  };

  if (submittedRecord) {
    return (
      <AppShell title="Report Submitted" subtitle="Confirmation & live tracking reference">
        <div className="mx-auto max-w-2xl py-6 sm:py-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-xl border border-[#32C98B]/30 bg-[#0D1525] p-6 sm:p-9"
          >
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#32C98B]/15 text-[#32C98B]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <p className="mt-4 text-xs font-medium tracking-[0.08em] text-[#32C98B]">
                Submission Confirmed · Live Report
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#F4F7FC] sm:text-3xl">
                Your voice has been heard.
              </h2>
              <p className="mt-2.5 max-w-md text-sm text-[#91A0B8]">
                Registered and synced immediately across the Dashboard, Interactive Hyderabad Map,
                and Issue Explorer.
              </p>

              {/* Prominent Copyable Report ID */}
              <div className="mt-6 flex items-center gap-3 rounded-lg border border-slate-400/18 bg-[#080D18] px-4 py-2.5">
                <div className="text-left">
                  <p className="text-[10px] font-medium text-[#91A0B8]">Tracking Reference</p>
                  <p className="font-[var(--font-mono)] text-base font-semibold tracking-wide text-[#39D5F2]">
                    {submittedRecord.reportCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyReportId(submittedRecord.reportCode)}
                  aria-label="Copy report ID"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-400/20 px-2.5 text-xs font-medium text-[#F4F7FC] transition-colors hover:border-[#39D5F2] hover:text-[#39D5F2]"
                >
                  {copiedId ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#32C98B]" />
                      <span className="text-[#32C98B]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Structured Submission Receipt */}
            <div className="mt-7 divide-y divide-slate-400/12 rounded-xl border border-slate-400/14 bg-[#080D18] text-xs">
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-[#91A0B8]">Title</span>
                <span className="truncate text-right font-medium text-[#F4F7FC]">
                  {submittedRecord.title}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-[#91A0B8]">Classification</span>
                <span className="text-right text-[#F4F7FC]">
                  {submittedRecord.category} ·{' '}
                  <span style={{ color: SEVERITY_COLORS[submittedRecord.severity] }}>
                    {submittedRecord.severity}
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-[#91A0B8]">Corridor</span>
                <span className="text-right text-[#F4F7FC]">{submittedRecord.area}</span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-[#91A0B8]">Status</span>
                <span className="text-right font-medium text-[#39D5F2]">
                  {submittedRecord.status}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-[#91A0B8]">AI Triage</span>
                <span className="text-right text-[#F4F7FC]">
                  {submittedRecord.aiConfidence > 0
                    ? `Gemini analysis attached (${submittedRecord.aiConfidence}% clarity)`
                    : 'Manual submission'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="text-[#91A0B8]">Storage Destination</span>
                <span className="text-right font-medium text-[#F4F7FC]">
                  {submittedRecord.storageSource === 'firestore'
                    ? 'Cloud Firestore'
                    : 'Local Browser Demo Storage'}
                </span>
              </div>
            </div>

            {submittedRecord.storageSource !== 'firestore' && (
              <p className="mt-4 text-center text-xs text-[#F5B94C]">
                Stored locally in this browser session. Sign in with Google to persist reports
                directly to Cloud Firestore.
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={`/issues/${submittedRecord.id}`}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#438BFF] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#3577E6] whitespace-nowrap shrink-0"
              >
                Track This Report
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to={`/map?issue=${encodeURIComponent(submittedRecord.id)}`}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-400/24 px-4 text-xs font-medium text-[#39D5F2] transition-colors hover:border-[#39D5F2] hover:bg-[#111C2E] whitespace-nowrap shrink-0"
              >
                <MapPin className="h-3.5 w-3.5" />
                View on Live Map
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex h-10 items-center rounded-lg border border-slate-400/20 px-4 text-xs font-medium text-[#F4F7FC] transition-colors hover:bg-[#162238] whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCopiedId(false);
                  resetForm();
                }}
                className="inline-flex h-10 items-center rounded-lg px-4 text-xs font-medium text-[#91A0B8] transition-colors hover:text-[#F4F7FC] whitespace-nowrap shrink-0"
              >
                Submit Another
              </button>
            </div>
          </motion.div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Report an Issue"
      subtitle="Submit infrastructure or environmental observations for AI-assisted triage"
    >
      <div className="mx-auto max-w-4xl">
        {/* Progress Stepper */}
        <nav aria-label="Reporting progress" className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STEPS.map((item) => {
            const active = step === item.id;
            const done = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id < step) setStep(item.id);
                }}
                className={`flex h-10 items-center gap-2 rounded-lg border px-3 text-left text-xs font-medium transition-colors duration-150 ${
                  active
                    ? 'border-[#438BFF] bg-[#162238] text-[#F4F7FC]'
                    : done
                      ? 'border-slate-400/20 bg-[#0D1525] text-[#32C98B] hover:border-[#32C98B]/50'
                      : 'border-slate-400/12 bg-[#0D1525] text-[#91A0B8]'
                }`}
              >
                <span className="font-[var(--font-mono)] text-[11px]">0{item.id}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="rounded-xl border border-slate-400/14 bg-[#0D1525] p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-[#F4F7FC]">Issue Information</h2>
                    <p className="mt-1 text-sm text-[#91A0B8]">
                      Share clear details and an optional photograph so ECHOS AI can assist with categorization.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLoadDemoDraft}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-400/20 bg-[#080D18] px-3 text-xs font-medium text-[#39D5F2] transition-colors hover:border-[#39D5F2] hover:bg-[#162238] whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Load sample demo draft
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="report-title" className="block text-xs font-medium text-[#91A0B8]">
                      Issue Title *
                    </label>
                    <span className="font-[var(--font-mono)] text-[11px] text-[#91A0B8]/70 tabular-nums">
                      {title.length}/140
                    </span>
                  </div>
                  <input
                    id="report-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Large pothole near Gachibowli flyover ramp"
                    maxLength={140}
                    className="echos-input mt-1.5 h-10 w-full px-3.5 text-sm placeholder:text-[#91A0B8]/55"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="report-description" className="block text-xs font-medium text-[#91A0B8]">
                      Detailed Description *
                    </label>
                    <span className="font-[var(--font-mono)] text-[11px] text-[#91A0B8]/70 tabular-nums">
                      {description.length}/2000
                    </span>
                  </div>
                  <textarea
                    id="report-description"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe what you observed, approximate size or impact, and whether pedestrians or vehicles are affected..."
                    maxLength={2000}
                    className="echos-input mt-1.5 w-full px-3.5 py-2.5 text-sm placeholder:text-[#91A0B8]/55"
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="report-category" className="block text-xs font-medium text-[#91A0B8]">
                      Initial Category
                    </label>
                    <select
                      id="report-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as IssueCategory)}
                      className="mt-1.5 w-full rounded-xl border border-slate-400/18 bg-[#0D1525] px-3.5 py-2.5 text-sm text-[#F4F7FC] focus:border-[#438BFF] focus:outline-none"
                    >
                      {ISSUE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="report-observed-at" className="block text-xs font-medium text-[#91A0B8]">
                      Date & Time Observed
                    </label>
                    <input
                      id="report-observed-at"
                      type="datetime-local"
                      value={reportedAt}
                      onChange={(e) => setReportedAt(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-400/18 bg-[#0D1525] px-3.5 py-2.5 text-sm text-[#F4F7FC] focus:border-[#438BFF] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Photo upload */}
                <div>
                  <label className="block text-xs font-medium text-[#91A0B8]">
                    Photograph Upload (Optional, max 5 MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  {imagePreview ? (
                    <div className="relative mt-2 overflow-hidden rounded-xl border border-slate-400/20 bg-[#0D1525]">
                      <img
                        src={imagePreview}
                        alt="Uploaded issue preview"
                        className="max-h-64 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setImagePreview(null);
                          setImageBase64(null);
                          if (fileInputRef.current) {
                            fileInputRef.current.value = '';
                          }
                        }}
                        aria-label="Remove uploaded image"
                        className="absolute right-3 top-3 rounded-lg bg-[#080D18]/85 p-1.5 text-[#F4F7FC] hover:bg-[#F06B75]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-2 flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-400/28 bg-[#0D1525] px-6 py-8 text-center transition-colors hover:border-[#438BFF]"
                    >
                      <Upload className="h-6 w-6 text-[#438BFF]" />
                      <span className="mt-2.5 text-sm font-medium text-[#F4F7FC]">
                        Upload a photo of the problem
                      </span>
                      <span className="mt-1 text-xs text-[#91A0B8]">
                        JPEG, PNG, or WebP · Analyzed securely by Gemini AI
                      </span>
                    </button>
                  )}
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-[#F4F7FC]">Location Details</h2>
                    <p className="mt-1 text-sm text-[#91A0B8]">
                      Click anywhere on the Hyderabad map to pin the exact location.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleUseGeolocation}
                    disabled={geoLoading}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-400/22 bg-[#0D1525] px-4 py-2 text-xs font-medium text-[#39D5F2] transition-colors hover:border-[#39D5F2] shrink-0"
                  >
                    <Compass className="h-4 w-4" />
                    {geoLoading ? 'Locating...' : 'Use My Location'}
                  </button>
                </div>

                {/* Quick area selection */}
                <div>
                  <label className="block text-xs font-medium text-[#91A0B8]">
                    Hyderabad Area / Corridor
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {HYDERABAD_AREAS.map((a) => (
                      <button
                        key={a.name}
                        type="button"
                        onClick={() => {
                          setArea(a.name);
                          setCoords({ lat: a.lat, lng: a.lng });
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          area === a.name
                            ? 'border-[#438BFF] bg-[#438BFF]/15 text-[#F4F7FC]'
                            : 'border-slate-400/18 bg-[#0D1525] text-[#91A0B8] hover:text-[#F4F7FC]'
                        }`}
                      >
                        {a.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#91A0B8]">
                    Street Address or Landmark *
                  </label>
                  <div className="relative mt-1.5">
                    <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#91A0B8]" />
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g., Opposite Raheja Mindspace Gate B, Madhapur"
                      maxLength={240}
                      className="w-full rounded-xl border border-slate-400/18 bg-[#0D1525] py-2.5 pl-10 pr-4 text-sm text-[#F4F7FC] placeholder:text-[#91A0B8]/55 focus:border-[#438BFF] focus:outline-none"
                    />
                  </div>
                </div>

                <HyderabadMap
                  issues={issues.slice(0, 12)}
                  heightClass="h-80"
                  pickLocation={coords}
                  onPickLocation={(pt) => {
                    setCoords(pt);
                    if (!address.trim()) {
                      setAddress(`Near ${area} (${pt.lat}, ${pt.lng})`);
                    }
                  }}
                />
                <p className="font-[var(--font-mono)] text-xs text-[#91A0B8] tabular-nums">
                  Pinned coordinates: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                </p>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-xl font-semibold text-[#F4F7FC]">AI-Assisted Analysis</h2>
                  <p className="mt-1 text-sm text-[#91A0B8]">
                    Run Gemini AI to analyze your description and uploaded photograph, check for nearby related reports, and suggest triage priority. You can override every suggestion.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={handleAnalyzeWithAI}
                    disabled={analyzing}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#8872FF] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#745CE8] disabled:opacity-60"
                  >
                    {analyzing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {analyzing ? 'Analyzing with ECHOS AI...' : 'Analyze with ECHOS AI'}
                  </button>
                  <span className="text-xs text-[#91A0B8]">
                    Optional · You may proceed directly to manual review if preferred.
                  </span>
                </div>

                {aiError && (
                  <div className="flex items-start gap-3 rounded-xl border border-[#F06B75]/35 bg-[#F06B75]/10 p-4 text-sm text-[#F06B75]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-medium">AI analysis unavailable</p>
                      <p className="mt-1 text-xs opacity-90">{aiError}</p>
                    </div>
                  </div>
                )}

                {aiResult && (
                  <div className="rounded-xl border border-[#39D5F2]/30 bg-[#080D18] p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-400/14 pb-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium tracking-[0.06em] text-[#39D5F2]">
                          Gemini AI Triage Proposal
                        </p>
                        <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#F4F7FC]">
                          {aiResult.shortSummary}
                        </p>
                      </div>
                      <div className="w-full sm:w-44 shrink-0">
                        <div className="flex items-center justify-between text-[11px] text-[#91A0B8]">
                          <span>Evidence clarity</span>
                          <span className="font-[var(--font-mono)] font-semibold text-[#F4F7FC] tabular-nums">
                            {aiResult.confidence}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#162238]">
                          <div
                            className="h-full rounded-full bg-[#39D5F2] transition-all duration-300"
                            style={{ width: `${Math.max(8, Math.min(100, aiResult.confidence))}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 border-b border-slate-400/14 pb-4 sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] text-[#91A0B8]">Proposed Category</p>
                        <p className="mt-1 text-sm font-semibold text-[#F4F7FC]">
                          {aiResult.suggestedCategory}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#91A0B8]">Proposed Severity</p>
                        <p
                          className="mt-1 text-sm font-semibold"
                          style={{ color: SEVERITY_COLORS[aiResult.suggestedSeverity] }}
                        >
                          {aiResult.suggestedSeverity}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-[#91A0B8]">Visible / Described Observation</p>
                        <p className="mt-1 text-sm leading-relaxed text-[#F4F7FC]">
                          {aiResult.visibleProblem}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[#91A0B8]">Priority Reasoning</p>
                        <p className="mt-1 text-sm leading-relaxed text-[#F4F7FC]">
                          {aiResult.severityReasoning}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-4 border-t border-slate-400/14 pt-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-[#91A0B8]">Recommended Next Step</p>
                        <p className="mt-1 text-sm text-[#32C98B]">{aiResult.recommendedAction}</p>
                      </div>
                      <div>
                        <p className="text-xs text-[#91A0B8]">Limitation / Caveat</p>
                        <p className="mt-1 text-xs leading-relaxed text-[#91A0B8]">
                          {aiResult.uncertaintyNote}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {duplicateSummary && (
                  <div className="rounded-xl border border-slate-400/18 bg-[#0D1525] p-5">
                    <p className="text-xs font-semibold text-[#F5B94C]">
                      Nearby Report Comparison (For Review Only)
                    </p>
                    <p className="mt-1 text-xs text-[#91A0B8]">{duplicateSummary}</p>
                    {duplicateMatches.length > 0 && (
                      <div className="mt-3 divide-y divide-slate-400/12">
                        {duplicateMatches.map((m) => (
                          <div key={m.id} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#F4F7FC]">
                                {m.reportCode} · {m.title}
                              </p>
                              <p className="mt-0.5 text-[#91A0B8]">{m.reason}</p>
                            </div>
                            <span className="shrink-0 font-[var(--font-mono)] text-[#39D5F2] tabular-nums">
                              {m.distanceKm} km
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Citizen Review & Override Controls */}
                <div className="grid gap-5 border-t border-slate-400/14 pt-6 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#91A0B8]">
                      Final Category (Review / Correct)
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as IssueCategory)}
                      className="mt-1.5 w-full rounded-xl border border-slate-400/18 bg-[#0D1525] px-3.5 py-2.5 text-sm text-[#F4F7FC] focus:border-[#438BFF] focus:outline-none"
                    >
                      {ISSUE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#91A0B8]">
                      Suggested Severity (Non-Emergency Estimate)
                    </label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as IssueSeverity)}
                      className="mt-1.5 w-full rounded-xl border border-slate-400/18 bg-[#0D1525] px-3.5 py-2.5 text-sm text-[#F4F7FC] focus:border-[#438BFF] focus:outline-none"
                    >
                      {ISSUE_SEVERITIES.map((sev) => (
                        <option key={sev} value={sev}>
                          {sev}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-xl font-semibold text-[#F4F7FC]">Review & Submit</h2>
                  <p className="mt-1 text-sm text-[#91A0B8]">
                    Verify your report details before registering it in ECHOS.
                  </p>
                </div>

                <div className="divide-y divide-slate-400/14 rounded-xl border border-slate-400/14 bg-[#0D1525]">
                  <div className="p-4 sm:grid sm:grid-cols-3 sm:gap-4">
                    <span className="text-xs text-[#91A0B8]">Title</span>
                    <span className="mt-1 block text-sm font-medium text-[#F4F7FC] sm:col-span-2 sm:mt-0">
                      {title}
                    </span>
                  </div>
                  <div className="p-4 sm:grid sm:grid-cols-3 sm:gap-4">
                    <span className="text-xs text-[#91A0B8]">Category & Severity</span>
                    <span className="mt-1 block text-sm text-[#F4F7FC] sm:col-span-2 sm:mt-0">
                      {category} ·{' '}
                      <span style={{ color: SEVERITY_COLORS[severity] }}>{severity}</span>
                    </span>
                  </div>
                  <div className="p-4 sm:grid sm:grid-cols-3 sm:gap-4">
                    <span className="text-xs text-[#91A0B8]">Location</span>
                    <span className="mt-1 block text-sm text-[#F4F7FC] sm:col-span-2 sm:mt-0">
                      {address} ({area}) ·{' '}
                      <span className="font-[var(--font-mono)] text-xs text-[#91A0B8]">
                        {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                      </span>
                    </span>
                  </div>
                  <div className="p-4 sm:grid sm:grid-cols-3 sm:gap-4">
                    <span className="text-xs text-[#91A0B8]">Date & Time Observed</span>
                    <span className="mt-1 block font-[var(--font-mono)] text-xs text-[#F4F7FC] tabular-nums sm:col-span-2 sm:mt-0">
                      {reportedAt ? new Date(reportedAt).toLocaleString() : 'Not specified'}
                    </span>
                  </div>
                  <div className="p-4 sm:grid sm:grid-cols-3 sm:gap-4">
                    <span className="text-xs text-[#91A0B8]">Description</span>
                    <span className="mt-1 block text-sm leading-relaxed text-[#91A0B8] sm:col-span-2 sm:mt-0">
                      {description}
                    </span>
                  </div>
                  <div className="p-4 sm:grid sm:grid-cols-3 sm:gap-4">
                    <span className="text-xs text-[#91A0B8]">Storage Destination</span>
                    <span className="mt-1 block text-xs text-[#F4F7FC] sm:col-span-2 sm:mt-0">
                      {!authReady || profileLoading
                        ? 'Checking authentication and role...'
                        : firebaseUser?.emailVerified
                          ? 'Cloud Firestore (verified account · initial status: Pending)'
                          : 'Local browser demo storage (sign in with a verified account for Cloud Firestore)'}
                    </span>
                  </div>
                </div>

                {authReady && !profileLoading && !firebaseUser && (
                  <div className="flex flex-col gap-3 rounded-xl border border-[#F5B94C]/30 bg-[#F5B94C]/8 p-4 text-xs text-[#F5B94C] sm:flex-row sm:items-center sm:justify-between">
                    <p className="leading-relaxed">
                      You are not signed in to a verified Firebase account. Submitting now saves
                      only in this browser&apos;s local demo storage.
                    </p>
                    <Link
                      to="/login"
                      className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-[#F5B94C]/40 px-3 font-medium text-[#F4F7FC] transition-colors hover:bg-[#F5B94C]/15 whitespace-nowrap"
                    >
                      Sign In
                    </Link>
                  </div>
                )}

                {authReady && !profileLoading && firebaseUser && !firebaseUser.emailVerified && (
                  <div className="space-y-3 rounded-xl border border-[#F5B94C]/30 bg-[#F5B94C]/8 p-4 text-xs text-[#F5B94C]">
                    <p className="leading-relaxed">
                      Your email ({firebaseUser.email}) is not verified yet. Cloud Firestore rules
                      require email verification before saving live citizen reports.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={verificationBusy}
                        onClick={() => void handleResendVerification()}
                        className="inline-flex h-8 items-center rounded-lg border border-[#F5B94C]/40 px-3 font-medium text-[#F4F7FC] transition-colors hover:bg-[#F5B94C]/15 disabled:opacity-60"
                      >
                        {verificationBusy ? 'Sending...' : 'Resend Verification Email'}
                      </button>
                      <button
                        type="button"
                        disabled={verificationBusy}
                        onClick={() => void handleRefreshVerification()}
                        className="inline-flex h-8 items-center rounded-lg bg-[#438BFF] px-3 font-medium text-white transition-colors hover:bg-[#3577E6] disabled:opacity-60"
                      >
                        I&apos;ve Verified — Refresh
                      </button>
                    </div>
                  </div>
                )}

                {imagePreview && (
                  <div className="space-y-2">
                    <div className="overflow-hidden rounded-xl border border-slate-400/14">
                      <img
                        src={imagePreview}
                        alt="Attached report evidence"
                        className="max-h-48 w-full object-cover"
                      />
                    </div>
                    {firebaseUser?.emailVerified && (
                      <p className="text-xs text-[#91A0B8]">
                        Your photo will be uploaded securely to Firebase Storage and linked to your
                        Cloud Firestore report.
                      </p>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {formError && (
            <div className="mt-5 space-y-2.5 rounded-lg border border-[#F06B75]/30 bg-[#F06B75]/10 px-3.5 py-2.5 text-xs text-[#F06B75]">
              <p>{formError}</p>
              {formError.toLowerCase().includes('photo upload') && imagePreview && (
                <button
                  type="button"
                  disabled={submitting || !authReady || profileLoading}
                  onClick={() => void handleSubmitReport(true)}
                  className="inline-flex h-8 items-center rounded-md border border-[#F06B75]/45 px-3 font-medium text-[#F4F7FC] transition-colors hover:bg-[#F06B75]/20 disabled:opacity-60"
                >
                  Submit report without photo
                </button>
              )}
            </div>
          )}

          {/* Step Navigation Footer */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-400/14 pt-6">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-400/20 px-4 py-2.5 text-sm font-medium text-[#F4F7FC] transition-colors hover:bg-[#162238] disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={validateAndNext}
                className="inline-flex items-center gap-2 rounded-xl bg-[#438BFF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3577E6]"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSubmitReport(false)}
                disabled={submitting || !authReady || profileLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#32C98B] px-6 py-2.5 text-sm font-semibold text-[#080D18] transition-colors hover:bg-[#29B37A] disabled:opacity-60"
              >
                {(submitting || !authReady || profileLoading) && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {!authReady || profileLoading
                  ? 'Verifying account...'
                  : submitting
                    ? 'Submitting...'
                    : 'Submit Report'}
              </button>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
