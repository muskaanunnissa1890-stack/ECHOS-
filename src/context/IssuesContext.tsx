import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
  type StorageReference,
} from 'firebase/storage';
import {
  DEMO_ADMIN_NOTES,
  DEMO_HYDERABAD_ISSUES,
  DEMO_ISSUE_HISTORY,
} from '../data/hyderabadDemoData';
import {
  db,
  getUserFriendlyError,
  handleFirestoreError,
  OperationType,
  storage,
} from '../lib/firebase';
import type {
  AdminNoteRecord,
  IssueCategory,
  IssueHistoryRecord,
  IssueRecord,
  IssueSeverity,
  IssueStatus,
} from '../types/echos';
import { useAuth } from './AuthContext';

const LOCAL_ISSUES_KEY = 'echos_local_issues_v1';
const LOCAL_HISTORY_KEY = 'echos_local_history_v1';
const LOCAL_NOTES_KEY = 'echos_local_notes_v1';
const LOCAL_DEMO_OVERRIDES_KEY = 'echos_demo_overrides_v1';

interface CreateIssueInput {
  title: string;
  description: string;
  category: IssueCategory;
  severity: IssueSeverity;
  aiSummary: string;
  aiConfidence: number;
  aiReasoning?: string;
  aiRecommendedAction?: string;
  imageUrl?: string;
  latitude: number;
  longitude: number;
  address: string;
  area: string;
  reportedAt?: string;
  skipPhotoUpload?: boolean;
}

interface UpdateIssueAdminInput {
  issueId: string;
  status?: IssueStatus;
  severity?: IssueSeverity;
  category?: IssueCategory;
  note?: string;
}

interface IssuesContextValue {
  issues: IssueRecord[];
  historyByIssue: Record<string, IssueHistoryRecord[]>;
  notesByIssue: Record<string, AdminNoteRecord[]>;
  loading: boolean;
  firestoreIssueCount: number;
  refreshIssues: () => Promise<void>;
  createIssue: (input: CreateIssueInput) => Promise<IssueRecord>;
  updateIssueAsAdmin: (input: UpdateIssueAdminInput) => Promise<void>;
  addAdminNote: (issueId: string, note: string) => Promise<void>;
  loadIssueSubcollections: (issueId: string) => Promise<void>;
  getIssueById: (id: string) => IssueRecord | undefined;
}

const IssuesContext = createContext<IssuesContextValue | null>(null);

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeSetItem(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function safeSaveLocalIssues(records: IssueRecord[]): void {
  const capped = records.slice(0, 25);
  if (safeSetItem(LOCAL_ISSUES_KEY, capped)) return;
  // Retry without inline base64 images if browser localStorage quota is full
  const stripped = capped.map((r) =>
    r.imageUrl?.startsWith('data:') ? { ...r, imageUrl: undefined } : r,
  );
  safeSetItem(LOCAL_ISSUES_KEY, stripped);
}

function generateReportCode(): string {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `ECH-${num}`;
}

function safeDocId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function dataUrlToBlob(dataUrl: string): { blob: Blob; contentType: string; ext: string } {
  const match = /^data:([^;,]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Photo upload failed: The selected image could not be encoded.');
  }
  const contentType = match[1].toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
    throw new Error('Photo upload failed: Only JPEG, PNG, and WebP images are allowed.');
  }
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Photo upload failed: Image must be non-empty and under 5 MB.');
  }
  const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
  return { blob: new Blob([bytes], { type: contentType }), contentType, ext };
}

export function IssuesProvider({ children }: { children: React.ReactNode }) {
  const { user, firebaseUser, isAdmin, authReady, profileLoading } = useAuth();
  const [firestoreIssues, setFirestoreIssues] = useState<IssueRecord[]>([]);
  const [localIssues, setLocalIssues] = useState<IssueRecord[]>(() =>
    loadJson<IssueRecord[]>(LOCAL_ISSUES_KEY, []),
  );
  const [demoOverrides, setDemoOverrides] = useState<
    Record<string, Partial<Pick<IssueRecord, 'status' | 'severity' | 'category' | 'updatedAt'>>>
  >(() => loadJson(LOCAL_DEMO_OVERRIDES_KEY, {}));
  const [historyByIssue, setHistoryByIssue] = useState<Record<string, IssueHistoryRecord[]>>(() => {
    const base: Record<string, IssueHistoryRecord[]> = {};
    for (const h of DEMO_ISSUE_HISTORY) {
      base[h.issueId] = [...(base[h.issueId] || []), h];
    }
    const localH = loadJson<IssueHistoryRecord[]>(LOCAL_HISTORY_KEY, []);
    for (const h of localH) {
      base[h.issueId] = [...(base[h.issueId] || []), h];
    }
    return base;
  });
  const [notesByIssue, setNotesByIssue] = useState<Record<string, AdminNoteRecord[]>>(() => {
    const base: Record<string, AdminNoteRecord[]> = {};
    for (const n of DEMO_ADMIN_NOTES) {
      base[n.issueId] = [...(base[n.issueId] || []), n];
    }
    const localN = loadJson<AdminNoteRecord[]>(LOCAL_NOTES_KEY, []);
    for (const n of localN) {
      base[n.issueId] = [...(base[n.issueId] || []), n];
    }
    return base;
  });
  const [loading, setLoading] = useState(true);

  const refreshIssues = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'issues'), orderBy('createdAt', 'desc'), limit(60));
      const snap = await getDocs(q);
      const live: IssueRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          reportCode: String(data.reportCode || d.id.toUpperCase()),
          title: String(data.title || 'Untitled Report'),
          description: String(data.description || ''),
          category: data.category as IssueCategory,
          severity: data.severity as IssueSeverity,
          aiSummary: String(data.aiSummary || ''),
          aiConfidence: Number(data.aiConfidence || 0),
          aiReasoning: data.aiReasoning ? String(data.aiReasoning) : undefined,
          aiRecommendedAction: data.aiRecommendedAction ? String(data.aiRecommendedAction) : undefined,
          imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
          latitude: Number(data.latitude || 17.4326),
          longitude: Number(data.longitude || 78.4071),
          address: String(data.address || ''),
          area: String(data.area || 'Hyderabad'),
          status: data.status as IssueStatus,
          submittedBy: String(data.submittedBy || ''),
          submittedByName: String(data.submittedByName || 'Citizen'),
          createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          isDemo: Boolean(data.isDemo),
          storageSource: 'firestore',
        };
      });
      setFirestoreIssues(live);
    } catch (err) {
      // Keep demo + local records gracefully available if offline or rules deny unauthenticated fetch
      console.error('Failed to fetch issues from Cloud Firestore:', err);
      setFirestoreIssues([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshIssues();
  }, [refreshIssues, firebaseUser?.uid]);

  const issues = useMemo(() => {
    const mergedDemo = DEMO_HYDERABAD_ISSUES.map((item) => ({
      ...item,
      ...(demoOverrides[item.id] || {}),
    }));
    const seen = new Set<string>();
    const combined: IssueRecord[] = [];
    for (const row of [...firestoreIssues, ...localIssues, ...mergedDemo]) {
      if (!seen.has(row.id)) {
        seen.add(row.id);
        combined.push(row);
      }
    }
    return combined.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [firestoreIssues, localIssues, demoOverrides]);

  const loadIssueSubcollections = useCallback(
    async (issueId: string) => {
      const target = issues.find((i) => i.id === issueId);
      if (!target || target.storageSource !== 'firestore') return;
      try {
        const hQ = query(
          collection(db, 'issues', issueId, 'history'),
          orderBy('createdAt', 'asc'),
          limit(40),
        );
        const hSnap = await getDocs(hQ);
        const hRows: IssueHistoryRecord[] = hSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            issueId,
            previousStatus: data.previousStatus,
            newStatus: data.newStatus,
            note: String(data.note || ''),
            updatedBy: String(data.updatedBy || ''),
            updatedByName: String(data.updatedByName || 'User'),
            createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          };
        });
        setHistoryByIssue((prev) => ({ ...prev, [issueId]: hRows }));
      } catch {
        // Ignore gracefully if offline
      }

      if (isAdmin) {
        try {
          const nQ = query(
            collection(db, 'issues', issueId, 'notes'),
            orderBy('createdAt', 'desc'),
            limit(30),
          );
          const nSnap = await getDocs(nQ);
          const nRows: AdminNoteRecord[] = nSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              issueId,
              note: String(data.note || ''),
              createdBy: String(data.createdBy || ''),
              createdByName: String(data.createdByName || 'Admin'),
              createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
            };
          });
          setNotesByIssue((prev) => ({ ...prev, [issueId]: nRows }));
        } catch {
          // Ignore gracefully if non-admin
        }
      }
    },
    [issues, isAdmin],
  );

  const createIssue = async (input: CreateIssueInput): Promise<IssueRecord> => {
    if (!authReady || profileLoading) {
      throw new Error(
        'Account verification is still loading. Please wait a moment and try again.',
      );
    }

    const id = safeDocId('ech');
    const reportCode = generateReportCode();
    const nowIso = new Date().toISOString();
    const submittedBy = firebaseUser?.uid || user?.uid || 'anonymous-demo';
    const submittedByName = (user?.name || 'Citizen Reporter').trim().slice(0, 100);
    const observedNote = input.reportedAt
      ? ` Observed: ${new Date(input.reportedAt).toLocaleString('en-IN')}.`
      : '';

    if (firebaseUser && firebaseUser.emailVerified) {
      const issuePath = `issues/${id}`;
      let uploadedRef: StorageReference | null = null;
      let cleanImageUrl: string | undefined =
        input.imageUrl &&
        input.imageUrl.startsWith('https://') &&
        input.imageUrl.length <= 1024
          ? input.imageUrl
          : undefined;

      if (input.imageUrl?.startsWith('data:') && !input.skipPhotoUpload) {
        try {
          const { blob, contentType, ext } = dataUrlToBlob(input.imageUrl);
          const storageRef = ref(storage, `report-images/${firebaseUser.uid}/${id}/evidence.${ext}`);
          await uploadBytes(storageRef, blob, { contentType });
          uploadedRef = storageRef;
          const downloadUrl = await getDownloadURL(storageRef);
          if (downloadUrl.startsWith('https://') && downloadUrl.length <= 1024) {
            cleanImageUrl = downloadUrl;
          } else {
            throw new Error('Generated image URL exceeded allowed format or length.');
          }
        } catch (uploadErr) {
          if (uploadedRef) {
            await deleteObject(uploadedRef).catch(() => undefined);
          }
          const msg = getUserFriendlyError(
            uploadErr,
            'Could not upload photo to Firebase Storage.',
          );
          throw new Error(
            msg.toLowerCase().startsWith('photo upload') ? msg : `Photo upload failed: ${msg}`,
          );
        }
      }

      try {
        const batch = writeBatch(db);
        const issueRef = doc(db, 'issues', id);
        const payload: Record<string, unknown> = {
          reportCode,
          title: input.title.trim().slice(0, 140),
          description: input.description.trim().slice(0, 2000),
          category: input.category,
          severity: input.severity,
          aiSummary: (input.aiSummary || 'Submitted via ECHOS citizen reporting flow.').slice(0, 600),
          aiConfidence: Math.max(0, Math.min(100, Math.round(input.aiConfidence || 0))),
          latitude: Number(input.latitude),
          longitude: Number(input.longitude),
          address: input.address.trim().slice(0, 240),
          area: input.area.trim().slice(0, 80),
          status: 'Pending',
          submittedBy: firebaseUser.uid,
          submittedByName,
          isDemo: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (input.aiReasoning) payload.aiReasoning = input.aiReasoning.slice(0, 600);
        if (input.aiRecommendedAction)
          payload.aiRecommendedAction = input.aiRecommendedAction.slice(0, 400);
        if (cleanImageUrl) payload.imageUrl = cleanImageUrl;

        batch.set(issueRef, payload);

        const histId = safeDocId('hist');
        const historyNote =
          `Report submitted by verified citizen and persisted in Cloud Firestore.${observedNote}`.slice(
            0,
            600,
          );
        batch.set(doc(db, 'issues', id, 'history', histId), {
          issueId: id,
          previousStatus: 'None',
          newStatus: 'Pending',
          note: historyNote,
          updatedBy: firebaseUser.uid,
          updatedByName: submittedByName,
          createdAt: serverTimestamp(),
        });

        await batch.commit();

        const created: IssueRecord = {
          id,
          reportCode,
          title: input.title.trim(),
          description: input.description.trim(),
          category: input.category,
          severity: input.severity,
          aiSummary: String(payload.aiSummary),
          aiConfidence: Number(payload.aiConfidence),
          aiReasoning: input.aiReasoning,
          aiRecommendedAction: input.aiRecommendedAction,
          imageUrl: cleanImageUrl,
          latitude: input.latitude,
          longitude: input.longitude,
          address: input.address.trim(),
          area: input.area.trim(),
          status: 'Pending',
          submittedBy: firebaseUser.uid,
          submittedByName,
          createdAt: nowIso,
          updatedAt: nowIso,
          isDemo: false,
          storageSource: 'firestore',
        };
        setFirestoreIssues((prev) => [created, ...prev]);
        setHistoryByIssue((prev) => ({
          ...prev,
          [id]: [
            {
              id: histId,
              issueId: id,
              previousStatus: 'None',
              newStatus: 'Pending',
              note: historyNote,
              updatedBy: firebaseUser.uid,
              updatedByName: submittedByName,
              createdAt: nowIso,
            },
          ],
        }));
        return created;
      } catch (err) {
        if (uploadedRef) {
          await deleteObject(uploadedRef).catch(() => undefined);
        }
        handleFirestoreError(err, OperationType.WRITE, issuePath);
      }
    }

    // Clearly labeled local browser persistence when visitor isn't signed in with verified Firebase auth
    const observedIso =
      input.reportedAt && !Number.isNaN(new Date(input.reportedAt).getTime())
        ? new Date(input.reportedAt).toISOString()
        : nowIso;
    const localRecord: IssueRecord = {
      id,
      reportCode,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      severity: input.severity,
      aiSummary: input.aiSummary || 'Submitted in local demonstration session.',
      aiConfidence: Math.max(0, Math.min(100, Math.round(input.aiConfidence || 0))),
      aiReasoning: input.aiReasoning,
      aiRecommendedAction: input.aiRecommendedAction,
      imageUrl: input.skipPhotoUpload ? undefined : input.imageUrl,
      latitude: input.latitude,
      longitude: input.longitude,
      address: input.address.trim(),
      area: input.area.trim(),
      status: 'Pending',
      submittedBy,
      submittedByName,
      createdAt: observedIso,
      updatedAt: nowIso,
      isDemo: true,
      storageSource: 'local',
    };
    const nextLocal = [localRecord, ...localIssues];
    setLocalIssues(nextLocal);
    safeSaveLocalIssues(nextLocal);

    const histEntry: IssueHistoryRecord = {
      id: safeDocId('hist'),
      issueId: id,
      previousStatus: 'None',
      newStatus: 'Pending',
      note: 'Report saved to local browser storage (sign in with a verified account to save to Cloud Firestore).',
      updatedBy: submittedBy,
      updatedByName: submittedByName,
      createdAt: nowIso,
    };
    const nextLocalHist = [...loadJson<IssueHistoryRecord[]>(LOCAL_HISTORY_KEY, []), histEntry];
    safeSetItem(LOCAL_HISTORY_KEY, nextLocalHist.slice(-100));
    setHistoryByIssue((prev) => ({
      ...prev,
      [id]: [...(prev[id] || []), histEntry],
    }));

    return localRecord;
  };

  const updateIssueAsAdmin = async ({
    issueId,
    status,
    severity,
    category,
    note,
  }: UpdateIssueAdminInput) => {
    if (!isAdmin) {
      throw new Error('Administrator verification is required to modify issue status or severity.');
    }
    const target = issues.find((i) => i.id === issueId);
    if (!target) throw new Error('Issue not found.');

    const nowIso = new Date().toISOString();
    const newStatus = status || target.status;
    const newSeverity = severity || target.severity;
    const newCategory = category || target.category;
    const changeNote =
      note?.trim() ||
      `Updated by ${user?.name || 'Administrator'}: status ${target.status} → ${newStatus}${newSeverity !== target.severity ? `, severity → ${newSeverity}` : ''}.`;

    if (target.storageSource === 'firestore' && firebaseUser) {
      const path = `issues/${issueId}`;
      try {
        const updatePayload: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (status) updatePayload.status = status;
        if (severity) updatePayload.severity = severity;
        if (category) updatePayload.category = category;

        await updateDoc(doc(db, 'issues', issueId), updatePayload);

        const histId = safeDocId('hist');
        await setDoc(doc(db, 'issues', issueId, 'history', histId), {
          issueId,
          previousStatus: target.status,
          newStatus,
          note: changeNote.slice(0, 600),
          updatedBy: firebaseUser.uid,
          updatedByName: (user?.name || 'Administrator').slice(0, 100),
          createdAt: serverTimestamp(),
        });

        setFirestoreIssues((prev) =>
          prev.map((row) =>
            row.id === issueId
              ? {
                  ...row,
                  status: newStatus,
                  severity: newSeverity,
                  category: newCategory,
                  updatedAt: nowIso,
                }
              : row,
          ),
        );
        setHistoryByIssue((prev) => ({
          ...prev,
          [issueId]: [
            ...(prev[issueId] || []),
            {
              id: histId,
              issueId,
              previousStatus: target.status,
              newStatus,
              note: changeNote,
              updatedBy: firebaseUser.uid,
              updatedByName: user?.name || 'Administrator',
              createdAt: nowIso,
            },
          ],
        }));
        return;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }

    // Update demo or local issue cleanly without cross-contaminating overrides
    if (target.storageSource === 'demo') {
      const updatedOverrides = {
        ...demoOverrides,
        [issueId]: {
          status: newStatus,
          severity: newSeverity,
          category: newCategory,
          updatedAt: nowIso,
        },
      };
      setDemoOverrides(updatedOverrides);
      safeSetItem(LOCAL_DEMO_OVERRIDES_KEY, updatedOverrides);
    } else if (target.storageSource === 'local') {
      const nextLocal = localIssues.map((row) =>
        row.id === issueId
          ? {
              ...row,
              status: newStatus,
              severity: newSeverity,
              category: newCategory,
              updatedAt: nowIso,
            }
          : row,
      );
      setLocalIssues(nextLocal);
      safeSaveLocalIssues(nextLocal);
    }

    const histEntry: IssueHistoryRecord = {
      id: safeDocId('hist'),
      issueId,
      previousStatus: target.status,
      newStatus,
      note: changeNote,
      updatedBy: user?.uid || 'admin',
      updatedByName: user?.name || 'Administrator',
      createdAt: nowIso,
    };
    const nextHist = [...loadJson<IssueHistoryRecord[]>(LOCAL_HISTORY_KEY, []), histEntry];
    safeSetItem(LOCAL_HISTORY_KEY, nextHist.slice(-150));
    setHistoryByIssue((prev) => ({
      ...prev,
      [issueId]: [...(prev[issueId] || []), histEntry],
    }));
  };

  const addAdminNote = async (issueId: string, note: string) => {
    if (!isAdmin) {
      throw new Error('Only verified administrators can add internal review notes.');
    }
    const cleanNote = note.trim();
    if (cleanNote.length < 2) throw new Error('Note must be at least 2 characters.');

    const target = issues.find((i) => i.id === issueId);
    const noteId = safeDocId('note');
    const nowIso = new Date().toISOString();

    if (target?.storageSource === 'firestore' && firebaseUser) {
      const path = `issues/${issueId}/notes/${noteId}`;
      try {
        await setDoc(doc(db, 'issues', issueId, 'notes', noteId), {
          issueId,
          note: cleanNote.slice(0, 1000),
          createdBy: firebaseUser.uid,
          createdByName: (user?.name || 'Administrator').slice(0, 100),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    } else {
      const localNotes = loadJson<AdminNoteRecord[]>(LOCAL_NOTES_KEY, []);
      localNotes.unshift({
        id: noteId,
        issueId,
        note: cleanNote,
        createdBy: user?.uid || 'admin',
        createdByName: user?.name || 'Administrator',
        createdAt: nowIso,
      });
      safeSetItem(LOCAL_NOTES_KEY, localNotes.slice(0, 100));
    }

    setNotesByIssue((prev) => ({
      ...prev,
      [issueId]: [
        {
          id: noteId,
          issueId,
          note: cleanNote,
          createdBy: user?.uid || 'admin',
          createdByName: user?.name || 'Administrator',
          createdAt: nowIso,
        },
        ...(prev[issueId] || []),
      ],
    }));
  };

  const getIssueById = useCallback(
    (id: string) => issues.find((i) => i.id === id),
    [issues],
  );

  return (
    <IssuesContext.Provider
      value={{
        issues,
        historyByIssue,
        notesByIssue,
        loading,
        firestoreIssueCount: firestoreIssues.length,
        refreshIssues,
        createIssue,
        updateIssueAsAdmin,
        addAdminNote,
        loadIssueSubcollections,
        getIssueById,
      }}
    >
      {children}
    </IssuesContext.Provider>
  );
}

export function useIssues(): IssuesContextValue {
  const ctx = useContext(IssuesContext);
  if (!ctx) throw new Error('useIssues must be used inside IssuesProvider');
  return ctx;
}
