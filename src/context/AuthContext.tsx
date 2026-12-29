import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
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
  isAdmin: boolean;
  isDemoSession: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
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

  try {
    const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
    if (adminSnap.exists()) {
      role = 'admin';
    }
  } catch {
    // Non-admin users may not have read access if marker doc doesn't exist; continue safely.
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
    // Surface structured diagnostics in console without crashing login UX when email isn't verified yet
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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        localStorage.removeItem(DEMO_SESSION_KEY);
        const profile = await ensureUserProfile(fbUser);
        setUser(profile);
      } else {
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
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    const profile = await ensureUserProfile(cred.user);
    setUser(profile);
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
  };

  const isAdmin = Boolean(user && user.role === 'admin' && !user.isDemo && firebaseUser?.emailVerified);
  const isDemoSession = Boolean(user?.isDemo);

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        isAdmin,
        isDemoSession,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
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
