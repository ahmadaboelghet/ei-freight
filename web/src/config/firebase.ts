/**
 * @file src/config/firebase.ts
 * @description Full Firebase service instances (Firestore, Cloud Functions, Storage)
 *              re-exporting the lightweight `app` and `auth` from `firebaseApp.ts`.
 *              Only loaded by authenticated workspace views or on-demand auth actions.
 */

import {
  getFunctions,
  connectFunctionsEmulator,
  type Functions,
} from "firebase/functions";
import {
  getFirestore,
  connectFirestoreEmulator,
  type Firestore,
} from "firebase/firestore";
import {
  getStorage,
  connectStorageEmulator,
  type FirebaseStorage,
} from "firebase/storage";
import { app, auth } from "./firebaseApp";

export { app, auth };

/**
 * Functions instance scoped to the backend region.
 * Must match the `region` set in your Cloud Functions `onCall` config.
 */
export const functions: Functions = getFunctions(app, "europe-west1");
export const db: Firestore = getFirestore(app);
export const storage: FirebaseStorage = getStorage(app);

if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === "true") {
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
  console.info("[Firebase] 🔧 Connected to local emulators");
}

export default app;
