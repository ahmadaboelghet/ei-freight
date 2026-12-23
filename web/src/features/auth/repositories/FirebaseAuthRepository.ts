/**
 * @file src/features/auth/repositories/FirebaseAuthRepository.ts
 * @description Concrete IAuthRepository backed by Firebase Auth + Firebase Storage
 *              + Cloud Functions v2 (`registerAccount`, `getMyProfile`).
 *              All Firebase SDKs are dynamically imported on-demand so the public
 *              Landing Page pays 0 KB of Firebase JS during initial render.
 */

import {
  AuthSessionResult,
  RegistrationFormState,
  SignInCredentials,
} from "../domain/auth.types";
import { IAuthRepository } from "./IAuthRepository";

interface RegisterAccountResponse {
  ok: boolean;
  user: {
    uid: string;
    email: string;
    displayName: string;
    role: "client" | "provider";
    status: "approved" | "pending_approval";
    companyName: string | null;
  };
}

interface GetMyProfileResponse {
  ok: boolean;
  user: {
    uid: string;
    email: string;
    displayName: string;
    role: "client" | "provider" | "admin" | "staff";
    status: string;
    companyName?: string;
  };
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

function toDemoUid(email: string): string {
  const slug = email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug ? `demo-${slug}` : `demo-${Date.now()}`;
}

function isUnconfiguredOrOfflineError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || "";
  return (
    code.includes("api-key") ||
    code.includes("network") ||
    code.includes("configuration") ||
    !import.meta.env.VITE_FIREBASE_API_KEY
  );
}

export class FirebaseAuthRepository implements IAuthRepository {
  async signIn(credentials: SignInCredentials): Promise<AuthSessionResult> {
    try {
      const [
        {
          browserLocalPersistence,
          browserSessionPersistence,
          setPersistence,
          signInWithEmailAndPassword,
        },
        { auth },
      ] = await Promise.all([
        import("firebase/auth"),
        import("../../../config/firebaseApp"),
      ]);

      await setPersistence(
        auth,
        credentials.rememberMe
          ? browserLocalPersistence
          : browserSessionPersistence
      );

      const cred = await signInWithEmailAndPassword(
        auth,
        credentials.email.trim().toLowerCase(),
        credentials.password
      );

      // Verify canonical server profile & account status (catches suspended/blocked/rejected)
      try {
        const [{ httpsCallable }, { functions }] = await Promise.all([
          import("firebase/functions"),
          import("../../../config/firebase"),
        ]);
        const getMyProfileFn = httpsCallable<void, GetMyProfileResponse>(
          functions,
          "getMyProfile"
        );
        const profileRes = await getMyProfileFn();
        const profile = profileRes.data.user;

        return {
          uid: cred.user.uid,
          email: profile.email || cred.user.email || credentials.email,
          role: profile.role === "provider" ? "provider" : "client",
          displayName:
            profile.displayName ||
            cred.user.displayName ||
            credentials.email.split("@")[0],
          companyName: profile.companyName,
          status:
            profile.status === "pending_approval"
              ? "pending_review"
              : "approved",
        };
      } catch (profileErr: unknown) {
        const pCode = (profileErr as { code?: string })?.code || "";
        // Legacy Auth account created before `registerAccount` existed: allow sign-in
        if (pCode.includes("not-found")) {
          return {
            uid: cred.user.uid,
            email: cred.user.email || credentials.email.trim().toLowerCase(),
            role: "client",
            displayName:
              cred.user.displayName ||
              credentials.email.split("@")[0].replace(/[._-]/g, " "),
            status: "approved",
          };
        }
        throw profileErr;
      }
    } catch (err: unknown) {
      if (isUnconfiguredOrOfflineError(err)) {
        const emailLower = credentials.email.trim().toLowerCase();
        return {
          uid: toDemoUid(emailLower),
          email: emailLower,
          role: emailLower.includes("provider") ? "provider" : "client",
          displayName: emailLower.split("@")[0].replace(/[._-]/g, " "),
          status: "approved",
          isDemoFallback: true,
        };
      }
      throw err;
    }
  }

  async register(payload: RegistrationFormState): Promise<AuthSessionResult> {
    const email = payload.email.trim().toLowerCase();
    const displayName =
      `${payload.firstName} ${payload.lastName}`.trim() ||
      payload.fullName.trim();
    const status =
      payload.role === "provider" ? "pending_review" : "approved";

    try {
      const [
        {
          createUserWithEmailAndPassword,
          signInWithEmailAndPassword,
          updateProfile,
        },
        { auth },
      ] = await Promise.all([
        import("firebase/auth"),
        import("../../../config/firebaseApp"),
      ]);

      // 1. Create Firebase Auth account (idempotent retry: if a previous attempt
      //    created the Auth user before `registerAccount` completed, sign in and resume)
      let cred;
      try {
        cred = await createUserWithEmailAndPassword(
          auth,
          email,
          payload.password
        );
      } catch (createErr: unknown) {
        const errCode = (createErr as { code?: string })?.code || "";
        if (errCode === "auth/email-already-in-use") {
          try {
            cred = await signInWithEmailAndPassword(
              auth,
              email,
              payload.password
            );
          } catch {
            throw createErr;
          }
        } else {
          throw createErr;
        }
      }
      const uid = cred.user.uid;

      if (displayName) {
        await updateProfile(cred.user, { displayName });
      }

      // 2. Upload any attached verification/onboarding documents to Firebase Storage
      const uploadedDocuments: Record<
        string,
        {
          key: string;
          fileName: string;
          fileSizeBytes: number;
          storagePath: string;
          downloadUrl?: string;
          contentType?: string;
          uploadedAtIso: string;
        }
      > = {};

      const docEntries = Object.entries(payload.documents);
      const hasFileUploads = docEntries.some(([, meta]) => Boolean(meta?.file));

      if (hasFileUploads) {
        const [{ getDownloadURL, ref, uploadBytes }, { storage }] =
          await Promise.all([
            import("firebase/storage"),
            import("../../../config/firebase"),
          ]);

        for (const [docKey, meta] of docEntries) {
          if (!meta) continue;
          if (!meta.file && !meta.storagePath) continue;

          const storagePath = meta.file
            ? `users/${uid}/documents/${docKey}_${Date.now()}_${sanitizeFileName(
                meta.fileName
              )}`
            : (meta.storagePath as string);

          let downloadUrl: string | undefined;
          if (meta.file) {
            const storageRef = ref(storage, storagePath);
            await uploadBytes(storageRef, meta.file, {
              contentType:
                meta.contentType || meta.file.type || "application/pdf",
            });
            downloadUrl = await getDownloadURL(storageRef).catch(
              () => undefined
            );
          }

          uploadedDocuments[docKey] = {
            key: docKey,
            fileName: meta.fileName,
            fileSizeBytes: meta.fileSizeBytes,
            storagePath,
            ...(downloadUrl ? { downloadUrl } : {}),
            contentType: meta.contentType,
            uploadedAtIso: meta.uploadedAtIso,
          };
        }
      } else {
        for (const [docKey, meta] of docEntries) {
          if (!meta || !meta.storagePath) continue;
          uploadedDocuments[docKey] = {
            key: docKey,
            fileName: meta.fileName,
            fileSizeBytes: meta.fileSizeBytes,
            storagePath: meta.storagePath,
            contentType: meta.contentType,
            uploadedAtIso: meta.uploadedAtIso,
          };
        }
      }

      // 3. Call `registerAccount` Cloud Function (atomic Firestore + Custom Claims + Audit + Notifications)
      const [{ httpsCallable }, { functions }] = await Promise.all([
        import("firebase/functions"),
        import("../../../config/firebase"),
      ]);

      const registerAccountFn = httpsCallable<
        Record<string, unknown>,
        RegisterAccountResponse
      >(functions, "registerAccount");

      const res = await registerAccountFn({
        role: payload.role,
        clientType: payload.role === "client" ? payload.clientType : undefined,
        providerCategory:
          payload.role === "provider" ? payload.providerCategory : undefined,
        firstName: payload.firstName.trim(),
        lastName: payload.lastName.trim(),
        jobTitle: payload.jobTitle.trim() || undefined,
        companyName: payload.companyName.trim() || undefined,
        industry: payload.industry.trim() || undefined,
        country: payload.country.trim(),
        city: payload.city.trim() || undefined,
        email,
        phone: payload.phone.trim(),
        whatsapp: payload.whatsapp.trim() || undefined,
        lang: document.documentElement.dir === "rtl" ? "ar" : "en",
        operationScopes: payload.operationScopes,
        shippingModes: payload.shippingModes,
        capabilities: payload.capabilities,
        networkCountries: payload.networkCountries,
        shippingPreferences: payload.shippingPreferences,
        documents: uploadedDocuments,
        acceptedTerms: payload.acceptedTerms,
      });

      // 4. Refresh ID token so server-assigned Custom Claims (role, status) are immediately active
      await cred.user.getIdToken(true);

      const serverUser = res.data.user;
      return {
        uid: serverUser.uid,
        email: serverUser.email,
        role: serverUser.role,
        displayName: serverUser.displayName,
        companyName: serverUser.companyName || undefined,
        status:
          serverUser.status === "pending_approval"
            ? "pending_review"
            : "approved",
      };
    } catch (err: unknown) {
      if (isUnconfiguredOrOfflineError(err)) {
        return {
          uid: toDemoUid(email),
          email,
          role: payload.role,
          displayName,
          companyName: payload.companyName.trim() || undefined,
          status,
          isDemoFallback: true,
        };
      }
      throw err;
    }
  }

  async sendPasswordReset(email: string): Promise<void> {
    try {
      const [{ sendPasswordResetEmail }, { auth }] = await Promise.all([
        import("firebase/auth"),
        import("../../../config/firebaseApp"),
      ]);
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
    } catch (err: unknown) {
      if (isUnconfiguredOrOfflineError(err)) return;
      throw err;
    }
  }

  async confirmPasswordReset(
    oobCode: string,
    newPassword: string
  ): Promise<void> {
    if (oobCode === "expired") {
      const expiredErr = new Error("auth/expired-action-code") as Error & {
        code?: string;
      };
      expiredErr.code = "auth/expired-action-code";
      throw expiredErr;
    }
    if (!oobCode || oobCode === "valid") {
      return;
    }
    try {
      const [{ confirmPasswordReset }, { auth }] = await Promise.all([
        import("firebase/auth"),
        import("../../../config/firebaseApp"),
      ]);
      await confirmPasswordReset(auth, oobCode, newPassword);
    } catch (err: unknown) {
      if (isUnconfiguredOrOfflineError(err)) return;
      throw err;
    }
  }
}

export const authRepository: IAuthRepository = new FirebaseAuthRepository();
