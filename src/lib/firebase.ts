import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const firebaseConfigured = Boolean(
  firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id' &&
    firebaseConfig.firestoreDatabaseId,
);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getUserFriendlyError(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  let inner = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string; authInfo?: { emailVerified?: boolean; userId?: string } };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.toLowerCase().includes('insufficient permissions')) {
        if (!parsed.authInfo?.userId) {
          return 'Please sign in with a verified citizen account to submit or update reports in Cloud Firestore.';
        }
        if (parsed.authInfo.emailVerified === false) {
          return 'Please verify your email address before saving reports to Cloud Firestore.';
        }
        return 'Missing or insufficient permissions for this action. Verify you are signed in with the right role and try again.';
      }
      inner = parsed.error;
    }
  } catch {
    // Plain error string
  }

  const lower = inner.toLowerCase();
  if (lower.includes('storage/unauthorized') || lower.includes('photo upload permission')) {
    return 'Photo upload denied by Firebase Storage security rules. Publish storage.rules in Firebase Console or submit without a photo.';
  }
  if (lower.includes('storage/bucket-not-found') || lower.includes('storage/no-default-bucket')) {
    return 'Firebase Storage is not initialized for this project yet. Enable Storage in Firebase Console or submit without a photo.';
  }
  if (lower.includes('storage/quota-exceeded')) {
    return 'Firebase Storage quota has been exceeded. Try submitting without a photo.';
  }
  if (lower.includes('storage/')) {
    return 'Unable to upload the photograph to Firebase Storage. Please check your connection or submit without a photo.';
  }
  if (lower.includes('unauthenticated')) {
    return 'Your session has expired. Please sign in again and retry.';
  }
  if (lower.includes('permission-denied') || lower.includes('insufficient permissions')) {
    return 'Missing or insufficient permissions for this action. Please sign in with a verified citizen account and ensure Firestore rules are deployed.';
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota exceeded')) {
    return 'Daily Firestore quota reached. Please try again after the quota resets.';
  }
  if (lower.includes('unavailable') || lower.includes('offline')) {
    return 'Unable to reach Cloud Firestore right now. Check your internet connection and try again.';
  }
  return inner.trim() || fallback;
}

export function getAuthErrorMessage(
  error: unknown,
  fallback = 'Authentication could not be completed. Please try again.',
): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const raw = error instanceof Error ? error.message : String(error || '');
  const combined = `${code} ${raw}`.toLowerCase();
  const host = typeof window !== 'undefined' ? window.location.hostname : 'your-domain';

  if (combined.includes('auth/unauthorized-domain')) {
    return `This domain (${host}) is not authorized in Firebase Authentication. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains, then retry.`;
  }
  if (combined.includes('auth/operation-not-allowed')) {
    return 'This sign-in method is not enabled in Firebase Console. Open Authentication → Sign-in method and enable Google (or Email/Password).';
  }
  if (combined.includes('auth/popup-blocked')) {
    return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
  }
  if (combined.includes('auth/popup-closed-by-user') || combined.includes('auth/cancelled-popup-request')) {
    return 'Google sign-in popup was closed before finishing. Please try again.';
  }
  if (combined.includes('auth/invalid-credential') || combined.includes('auth/wrong-password') || combined.includes('auth/user-not-found')) {
    return 'Invalid email or password. If you originally signed in with Google, click "Continue with Google" instead.';
  }
  if (combined.includes('auth/email-already-in-use')) {
    return 'An account already exists with this email address. Try signing in instead.';
  }
  if (combined.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (combined.includes('auth/account-exists-with-different-credential')) {
    return 'An account already exists with this email using a different sign-in method. Sign in with that method first.';
  }
  if (combined.includes('auth/network-request-failed')) {
    return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
  }
  if (combined.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (combined.includes('auth/api-key-not-valid') || combined.includes('auth/invalid-api-key')) {
    return `Firebase rejected the API key on this domain (${host}). Check HTTP referrer restrictions for your Firebase API key in Google Cloud Console.`;
  }
  return raw.replace(/^Firebase:\s*/i, '').trim() || fallback;
}

let connectionTested = false;

export async function testConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied still confirms active connectivity to Firestore servers
    return true;
  }
}

void testConnection();
