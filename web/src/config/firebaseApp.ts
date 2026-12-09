/**
 * @file src/config/firebaseApp.ts
 * @description Lightweight Firebase App + Auth-only initializer.
 *              Uses `initializeAuth` WITHOUT `browserPopupRedirectResolver` so
 *              Firebase Auth never injects the heavy 93 KB `__/auth/iframe.js`
 *              + `apis.google.com/js/api.js` + `gapi` third-party bundle on load.
 *              Firestore, Functions, and Storage stay isolated in `firebase.ts`
 *              and are dynamically imported only when needed.
 */

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  initializeAuth,
  getAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  type Auth,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const app: FirebaseApp =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

function createAuth(firebaseApp: FirebaseApp): Auth {
  try {
    return initializeAuth(firebaseApp, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
      ],
    });
  } catch {
    // Already initialized (e.g., during Vite HMR)
    return getAuth(firebaseApp);
  }
}

export const auth: Auth = createAuth(app);

let authEmulatorConnected = false;
if (
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_EMULATORS === "true" &&
  !authEmulatorConnected
) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  authEmulatorConnected = true;
}

export default app;
