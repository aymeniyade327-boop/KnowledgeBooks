import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  googleProvider,
  hasFirebaseInitError,
  isFirebaseConfigured,
  syncUserProfile,
} from '../lib/firebase.ts';
import type { Language } from '../types.ts';

export type AuthErrorKey =
  | 'offlineError'
  | 'popupClosedError'
  | 'popupBlockedError'
  | 'unauthorizedDomainError'
  | 'notConfiguredError'
  | 'providerDisabledError'
  | 'invalidConfigError'
  | 'userDisabledError'
  | 'genericAuthError';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  offline: boolean;
  authErrorKey: AuthErrorKey | null;
  accountSyncError: string | null;
  signInWithGoogle: (preferredLang: Language) => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(error: unknown): AuthErrorKey {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'offlineError';
  }
  if (error && typeof error === 'object' && 'code' in error) {
    const code = String((error as { code?: unknown }).code ?? '');
    if (code === 'auth/network-request-failed') return 'offlineError';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'popupClosedError';
    }
    if (code === 'auth/popup-blocked') return 'popupBlockedError';
    if (code === 'auth/unauthorized-domain') return 'unauthorizedDomainError';
    if (code === 'auth/operation-not-allowed') return 'providerDisabledError';
    if (code === 'auth/invalid-api-key' || code === 'auth/api-key-not-valid') {
      return 'invalidConfigError';
    }
    if (code === 'auth/user-disabled') return 'userDisabledError';
  }
  return 'genericAuthError';
}

export const AuthProvider: React.FC<{
  lang: Language;
  children: React.ReactNode;
}> = ({ lang, children }) => {
  const langRef = useRef<Language>(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured || !auth);
  const [signingIn, setSigningIn] = useState(false);
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [authErrorKey, setAuthErrorKey] = useState<AuthErrorKey | null>(
    hasFirebaseInitError ? 'invalidConfigError' : isFirebaseConfigured ? null : 'notConfiguredError'
  );
  const [accountSyncError, setAccountSyncError] = useState<string | null>(null);

  useEffect(() => {
    function handleOnline() {
      setOffline(false);
      setAuthErrorKey((prev) => (prev === 'offlineError' ? null : prev));
    }
    function handleOffline() {
      setOffline(true);
    }
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      setUser(null);
      return;
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        setUser(firebaseUser);
        setAuthReady(true);
        if (firebaseUser) {
          setAuthErrorKey(null);
          void syncUserProfile(
            firebaseUser.uid,
            firebaseUser.displayName ?? '',
            firebaseUser.email ?? '',
            firebaseUser.photoURL,
            langRef.current
          )
            .then(() => {
              setAccountSyncError(null);
            })
            .catch((err) => {
              const msg = err instanceof Error ? err.message : String(err);
              setAccountSyncError(msg);
              console.warn('Firestore profile sync skipped:', err);
            });
        }
      },
      () => {
        setAuthReady(true);
      }
    );

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async (preferredLang: Language) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setAuthErrorKey('offlineError');
      return;
    }
    if (hasFirebaseInitError) {
      setAuthErrorKey('invalidConfigError');
      return;
    }
    if (!isFirebaseConfigured || !auth) {
      setAuthErrorKey('notConfiguredError');
      return;
    }

    setSigningIn(true);
    setAuthErrorKey(null);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      if (credential.user) {
        try {
          await syncUserProfile(
            credential.user.uid,
            credential.user.displayName ?? '',
            credential.user.email ?? '',
            credential.user.photoURL,
            preferredLang
          );
          setAccountSyncError(null);
        } catch (syncErr) {
          const msg = syncErr instanceof Error ? syncErr.message : String(syncErr);
          setAccountSyncError(msg);
          console.warn('Firestore profile sync skipped:', syncErr);
        }
      }
    } catch (error) {
      setAuthErrorKey(mapFirebaseAuthError(error));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    if (!auth) return;
    setAuthErrorKey(null);
    setAccountSyncError(null);
    await signOut(auth);
    setUser(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthErrorKey(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        offline,
        authErrorKey,
        accountSyncError,
        signInWithGoogle,
        signOutUser,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
