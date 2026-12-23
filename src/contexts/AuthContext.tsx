/**
 * @file src/contexts/AuthContext.tsx
 * @description Global authentication state manager with zero-cost lazy Firebase loading.
 *
 *  Performance Architecture:
 *    - Zero static runtime imports of `firebase/auth`, `firebase/firestore`, or `config/firebase`.
 *    - Public Landing Page visitors download 0 KB of Firebase JS during initial paint.
 *    - Protected routes (`#/dashboard`, `#/shipments/*`) initialize Firebase Auth at t=0ms.
 *    - Firestore (`firebase-firestore`, ~70 KB gzip) is dynamically imported ONLY when a
 *      signed-in Firebase user exists or when `signup` writes a profile.
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
  ReactNode,
} from "react";
import type { User as FirebaseUser, AuthError } from "firebase/auth";
import { AppUser, UserRole } from "../types/domain";

// ─────────────────────────────────────────────────────────────
// CONTEXT SHAPE
// ─────────────────────────────────────────────────────────────

interface AuthContextValue {
  /** Enriched user profile loaded from Firestore (null if unauthenticated). */
  user: AppUser | null;
  /** Raw Firebase Auth user (useful for token refresh etc.). */
  firebaseUser: FirebaseUser | null;
  /** True while the auth observer hasn't resolved yet (prevents flash of login page). */
  loading: boolean;
  /** Non-null when the last auth action raised an error. */
  authError: string | null;

  // ── Actions ──────────────────────────────────────────────
  login: (email: string, password: string) => Promise<void>;
  loginAsDemo: (demo: Partial<AppUser>) => void;
  refreshProfile: () => Promise<AppUser | null>;
  signup: (
    email: string,
    password: string,
    displayName: string,
    role?: UserRole,
    extraData?: Partial<AppUser>
  ) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  clearError: () => void;
}

// ─────────────────────────────────────────────────────────────
// CONTEXT & HOOK
// ─────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth() must be used inside <AuthProvider>.");
  }
  return ctx;
}

// ─────────────────────────────────────────────────────────────
// LAZY MODULE LOADERS (cached singletons)
// ─────────────────────────────────────────────────────────────

let authBundlePromise: Promise<{
  authMod: typeof import("firebase/auth");
  auth: import("firebase/auth").Auth;
}> | null = null;

function loadFirebaseAuth() {
  if (!authBundlePromise) {
    authBundlePromise = Promise.all([
      import("firebase/auth"),
      import("../config/firebaseApp"),
    ]).then(([authMod, appMod]) => ({
      authMod,
      auth: appMod.auth,
    }));
  }
  return authBundlePromise;
}

/** Fetches the AppUser profile from Firestore on-demand for a signed-in UID. */
async function fetchUserProfile(uid: string): Promise<AppUser | null> {
  const [{ doc, getDoc }, { db }] = await Promise.all([
    import("firebase/firestore"),
    import("../config/firebase"),
  ]);
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return snap.data() as AppUser;
}

function isProtectedHash(): boolean {
  if (typeof window === "undefined") return false;
  const h = window.location.hash || "";
  return h.startsWith("#/dashboard") || h.startsWith("#/shipments");
}

/** Human-readable error messages from Firebase Auth error codes. */
function parseAuthError(error: unknown): string {
  const code = (error as AuthError)?.code ?? "";
  const map: Record<string, string> = {
    "auth/invalid-email": "Invalid email address.",
    "auth/user-disabled": "This account has been disabled.",
    "auth/user-not-found": "No account found with this email.",
    "auth/wrong-password": "Incorrect password.",
    "auth/email-already-in-use": "An account with this email already exists.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
    "auth/network-request-failed": "Network error. Check your connection.",
    "auth/invalid-credential": "Invalid credentials. Please try again.",
  };
  return map[code] ?? (error as Error)?.message ?? "An unknown error occurred.";
}

// ─────────────────────────────────────────────────────────────
// PROVIDER
// ─────────────────────────────────────────────────────────────

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const observerStartedRef = useRef(false);

  // ── Deferred Observer: immediate on protected routes, idle/interaction-triggered on public Landing ──
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    let profileUnsub: (() => void) | null = null;
    let lastObservedStatus: string | undefined;

    const attachProfileListener = async (fbUser: FirebaseUser) => {
      profileUnsub?.();
      profileUnsub = null;
      try {
        const [{ doc, onSnapshot }, { db }] = await Promise.all([
          import("firebase/firestore"),
          import("../config/firebase"),
        ]);
        if (!active) return;
        profileUnsub = onSnapshot(
          doc(db, "users", fbUser.uid),
          async (snap) => {
            if (!active || !snap.exists()) return;
            const nextProfile = snap.data() as AppUser;
            const prevStatus = lastObservedStatus;
            lastObservedStatus = nextProfile.status;
            // Force JWT token refresh whenever account status transitions (e.g. pending_approval -> approved)
            // so Firestore Security Rules immediately see updated `request.auth.token.status`.
            if (prevStatus && prevStatus !== nextProfile.status) {
              try {
                await fbUser.getIdToken(true);
              } catch {
                // Non-fatal token refresh error
              }
            }
            if (active) setUser(nextProfile);
          },
          () => {}
        );
      } catch {
        // Ignore if Firestore unavailable
      }
    };

    const startObserver = () => {
      if (observerStartedRef.current || !active) return;
      observerStartedRef.current = true;
      loadFirebaseAuth()
        .then(({ authMod, auth }) => {
          if (!active) return;
          unsubscribe = authMod.onAuthStateChanged(auth, async (fbUser) => {
            if (!active) return;
            setFirebaseUser(fbUser);
            if (fbUser) {
              try {
                const profile = await fetchUserProfile(fbUser.uid);
                lastObservedStatus = profile?.status;
                if (active) setUser(profile);
                void attachProfileListener(fbUser);
              } catch {
                if (active) setUser(null);
              }
            } else {
              profileUnsub?.();
              profileUnsub = null;
              lastObservedStatus = undefined;
              setUser((prev) => (prev && prev.uid.startsWith("demo-") ? prev : null));
            }
            if (active) setLoading(false);
          });
        })
        .catch(() => {
          if (active) setLoading(false);
        });
    };

    if (isProtectedHash()) {
      startObserver();
      return () => {
        active = false;
        profileUnsub?.();
        unsubscribe?.();
      };
    }

    const onWake = () => {
      cleanupWake();
      startObserver();
    };

    const onHashChange = () => {
      if (isProtectedHash()) {
        onWake();
      }
    };

    const idleTimer = window.setTimeout(onWake, 5000);
    const cleanupWake = () => {
      window.clearTimeout(idleTimer);
      window.removeEventListener("pointerdown", onWake);
      window.removeEventListener("keydown", onWake);
      window.removeEventListener("hashchange", onHashChange);
    };

    window.addEventListener("pointerdown", onWake, { once: true, passive: true });
    window.addEventListener("keydown", onWake, { once: true, passive: true });
    window.addEventListener("hashchange", onHashChange);

    return () => {
      active = false;
      cleanupWake();
      profileUnsub?.();
      unsubscribe?.();
    };
  }, []);

  // ─────────────────────────────────────────────────────────
  // ACTIONS
  // ─────────────────────────────────────────────────────────

  const loginAsDemo = useCallback((demo: Partial<AppUser>) => {
    setAuthError(null);
    // Ensure any previous real Firebase Auth session (e.g. client/provider) is signed out
    // so Demo Admin actions never hit real Firestore with a non-admin token.
    setFirebaseUser(null);
    void loadFirebaseAuth()
      .then(({ authMod, auth }) => {
        if (auth.currentUser) {
          return authMod.signOut(auth);
        }
      })
      .catch(() => {});
    const email = demo.email || "demo@eifreight.demo";
    const emailSlug = email
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const hasExplicitDemoId =
      typeof demo.uid === "string" &&
      demo.uid.startsWith("demo-") &&
      !/^demo-\d+$/.test(demo.uid);
    const resolvedUid = hasExplicitDemoId
      ? (demo.uid as string)
      : emailSlug
      ? `demo-${emailSlug}`
      : demo.uid?.startsWith("demo-")
      ? demo.uid
      : `demo-${demo.uid || Date.now()}`;
    const mock: AppUser = {
      uid: resolvedUid,
      email,
      displayName: demo.displayName || "Demo User",
      role: demo.role || "client",
      status: demo.status || "approved",
      clientType: demo.clientType || "personal",
      companyName: demo.companyName || "Demo Company",
      monthlyShipmentLimit: 10,
      monthlyShipmentUsed: 0,
      lang: "en",
    };
    setUser(mock);
    setLoading(false);
  }, []);

  const refreshProfile = useCallback(async (): Promise<AppUser | null> => {
    try {
      const { auth } = await loadFirebaseAuth();
      const current = auth.currentUser;
      if (!current) return null;
      await current.getIdToken(true).catch(() => {});
      const profile = await fetchUserProfile(current.uid);
      if (profile) {
        setUser(profile);
        setLoading(false);
      }
      return profile;
    } catch {
      return null;
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      const { authMod, auth } = await loadFirebaseAuth();
      const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
      const profile = await fetchUserProfile(cred.user.uid);
      if (profile?.status === "suspended" || profile?.status === "blocked") {
        await authMod.signOut(auth);
        throw new Error(`Your account is ${profile.status}. Contact support.`);
      }
      if (profile) {
        setFirebaseUser(cred.user);
        setUser(profile);
        setLoading(false);
      }
    } catch (err) {
      const msg = parseAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const signup = useCallback(
    async (
      email: string,
      password: string,
      displayName: string,
      role: UserRole = "client",
      extraData: Partial<AppUser> = {}
    ) => {
      setAuthError(null);
      try {
        const [{ authMod, auth }, { doc, setDoc, serverTimestamp }, { db }] =
          await Promise.all([
            loadFirebaseAuth(),
            import("firebase/firestore"),
            import("../config/firebase"),
          ]);

        let cred;
        try {
          cred = await authMod.createUserWithEmailAndPassword(
            auth,
            email,
            password
          );
        } catch (authErr: unknown) {
          if ((authErr as { code?: string })?.code === "auth/email-already-in-use") {
            cred = await authMod.signInWithEmailAndPassword(auth, email, password);
          } else {
            throw authErr;
          }
        }

        if (cred.user.displayName !== displayName) {
          await authMod.updateProfile(cred.user, { displayName });
        }

        const profileData = {
          email,
          displayName,
          role,
          status: extraData.status || "approved",
          lang: "en",
          monthlyShipmentLimit: 10,
          monthlyShipmentUsed: 0,
          ...extraData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        const cleanProfileData = Object.fromEntries(
          Object.entries(profileData).filter(([_, v]) => v !== undefined)
        );

        await setDoc(
          doc(db, "users", cred.user.uid),
          {
            uid: cred.user.uid,
            ...cleanProfileData,
          },
          { merge: true }
        );

        setFirebaseUser(cred.user);
        setUser({
          uid: cred.user.uid,
          ...profileData,
        } as AppUser);
        setLoading(false);
      } catch (err) {
        const msg = parseAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    const { authMod, auth } = await loadFirebaseAuth();
    await authMod.signOut(auth);
    setUser(null);
    setFirebaseUser(null);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      const { authMod, auth } = await loadFirebaseAuth();
      await authMod.sendPasswordResetEmail(auth, email);
    } catch (err) {
      const msg = parseAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const clearError = useCallback(() => setAuthError(null), []);

  // ── Memoized context value to prevent unnecessary re-renders ──
  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      firebaseUser,
      loading,
      authError,
      login,
      loginAsDemo,
      refreshProfile,
      signup,
      logout,
      resetPassword,
      clearError,
    }),
    [
      user,
      firebaseUser,
      loading,
      authError,
      login,
      loginAsDemo,
      refreshProfile,
      signup,
      logout,
      resetPassword,
      clearError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;
