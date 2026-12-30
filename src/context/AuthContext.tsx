import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, OperationType, handleFirestoreError } from '../lib/firebase';
import type { UserProfile, UserRole } from '../types/echos';

interface AuthContextValue {
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  profileLoading: boolean;
  isAdmin: boolean;
  isDemoSession: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  startDemoCitizenSession: () => void;
  logout: () => Promise<void>;
}

const DEMO_SESSION_KEY = 'echos_demo_session_v1';
const ADMIN_BOOTSTRAP_EMAIL = 'muskaanunnissa1890@gmail.com';

const AuthContext = createContext<AuthContextValue | null>(null);

async function ensureUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  const isBootstrappedAdmin =
    Boolean(fbUser.emailVerified) &&
    fbUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;

  let role: UserRole = isBootstrappedAdmin ? 'admin' : 'citizen';

  // Only verified users should query trusted admin marker doc
  if (fbUser.emailVerified) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
      if (adminSnap.exists()) {
        role = 'admin';
      }
    } catch {
      // Non-admin users without marker doc continue safely with citizen role.
    }
  }

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      const effectiveRole: UserRole =
        isBootstrappedAdmin || data.role === 'admin' ? 'admin' : 'citizen';
      return {
        uid: fbUser.uid,
        name: typeof data.name === 'string' ? data.name : fbUser.displayName || 'Citizen User',
        email: typeof data.email === 'string' ? data.email : fbUser.email || '',
        role: effectiveRole,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    }

    if (fbUser.emailVerified) {
      await setDoc(userRef, {
        uid: fbUser.uid,
        name: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Citizen User').slice(0, 100),
        email: (fbUser.email || '').slice(0, 160),
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      uid: fbUser.uid,
      name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Citizen User',
      email: fbUser.email || '',
      role,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    // Surface structured diagnostics in console without crashing login UX
    try {
      handleFirestoreError(err, OperationType.GET, userPath);
    } catch {
      return {
        uid: fbUser.uid,
        name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Citizen User',
        email: fbUser.email || '',
        role,
        createdAt: new Date().toISOString(),
      };
    }
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setProfileLoading(true);
        localStorage.removeItem(DEMO_SESSION_KEY);
        setFirebaseUser(fbUser);
        const profile = await ensureUserProfile(fbUser);
        setUser(profile);
        setProfileLoading(false);
      } else {
        setFirebaseUser(null);
        const storedDemo = localStorage.getItem(DEMO_SESSION_KEY);
        if (storedDemo) {
          try {
            const parsed = JSON.parse(storedDemo) as UserProfile;
            // Enforce citizen-only role for client demo session (never grant admin locally)
            setUser({ ...parsed, role: 'citizen', isDemo: true });
          } catch {
            setUser(null);
          }
        } else {
          setUser(null);
        }
        setProfileLoading(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    setProfileLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      setFirebaseUser(cred.user);
      const profile = await ensureUserProfile(cred.user);
      setUser(profile);
    } finally {
      setProfileLoading(false);
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setProfileLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setFirebaseUser(cred.user);
      const profile = await ensureUserProfile(cred.user);
      setUser(profile);
    } finally {
      setProfileLoading(false);
    }
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    setProfileLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking: user can trigger resend from the verification banner
      }
      setFirebaseUser(cred.user);
      const profile = await ensureUserProfile(cred.user);
      setUser(profile);
    } finally {
      setProfileLoading(false);
    }
  };

  const resendVerificationEmail = async () => {
    const current = auth.currentUser;
    if (!current) throw new Error('Please sign in first.');
    if (current.emailVerified) return;
    await sendEmailVerification(current);
  };

  const refreshAuthUser = async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    setProfileLoading(true);
    try {
      await reload(current);
      // Force ID token refresh so updated email_verified claim is sent to Firestore & Storage rules
      await current.getIdToken(true);
      const refreshed = auth.currentUser;
      setFirebaseUser(refreshed);
      if (refreshed) {
        const profile = await ensureUserProfile(refreshed);
        setUser(profile);
        return refreshed.emailVerified;
      }
      return false;
    } finally {
      setProfileLoading(false);
    }
  };

  const startDemoCitizenSession = () => {
    const demoUser: UserProfile = {
      uid: 'demo-citizen-local',
      name: 'Demo Citizen',
      email: 'demo.citizen@echos.local',
      role: 'citizen',
      createdAt: new Date().toISOString(),
      isDemo: true,
    };
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoUser));
    setUser(demoUser);
  };

  const logout = async () => {
    localStorage.removeItem(DEMO_SESSION_KEY);
    if (firebaseUser) {
      await signOut(auth);
    }
    setUser(null);
    setFirebaseUser(null);
  };

  const isAdmin = Boolean(user && user.role === 'admin' && !user.isDemo && firebaseUser?.emailVerified);
  const isDemoSession = Boolean(user?.isDemo);

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        profileLoading,
        isAdmin,
        isDemoSession,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resendVerificationEmail,
        refreshAuthUser,
        startDemoCitizenSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
