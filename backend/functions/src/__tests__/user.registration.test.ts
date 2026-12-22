/**
 * @file user.registration.test.ts
 * @description Unit tests for Spider Registration validators & UserService
 *              (all 8 tracks, security guards, shipping preferences, and admin review).
 */

import {
  sanitizeShippingPreferences,
  validateCompleteRegistrationPayload,
  validateReviewAccountPayload,
} from "../validators/user.validator";
import { UserService, AuthClaimsSync } from "../services/user.service";
import { IUserRepository } from "../repositories/user.repository";
import { IEmailAdapter } from "../services/email.adapter";
import { UserDocument } from "../models/firestore.types";

function createInMemoryDeps() {
  const store = new Map<string, UserDocument>();
  const claimsLog: Array<{ uid: string; claims: Record<string, unknown>; disabled?: boolean }> = [];
  const emailLog: string[] = [];

  const repo: IUserRepository = {
    async getByUid(uid) {
      return store.get(uid) ?? null;
    },
    async createUserAtomic(user) {
      store.set(user.uid, user);
    },
    async updateReviewDecisionAtomic({ targetUid, decision, adminUid, reason, now }) {
      const existing = store.get(targetUid);
      if (existing) {
        store.set(targetUid, {
          ...existing,
          status: decision,
          reviewedBy: adminUid,
          reviewedAt: now,
          rejectionReason: reason,
        });
      }
    },
    async updateShippingPreferences(uid, prefs) {
      const existing = store.get(uid);
      if (existing) {
        store.set(uid, { ...existing, shippingPreferences: prefs });
      }
    },
    async listPendingProviders() {
      return [...store.values()].filter(
        (u) => u.role === "provider" && u.status === "pending_approval"
      );
    },
  };

  const email: IEmailAdapter = {
    async sendClientWelcome() {
      emailLog.push("client_welcome");
    },
    async sendProviderPending() {
      emailLog.push("provider_pending");
    },
    async sendAccountReviewDecision(p) {
      emailLog.push(`review_${p.decision}`);
    },
  };

  const authSync: AuthClaimsSync = {
    async syncUserClaims(uid, claims, _displayName, disabled) {
      claimsLog.push({ uid, claims, disabled });
    },
  };

  return {
    service: new UserService(repo, email, authSync),
    store,
    claimsLog,
    emailLog,
  };
}

describe("Spider Registration Validator & UserService", () => {
  it("blocks self-registration as admin or staff", () => {
    const res = validateCompleteRegistrationPayload(
      {
        role: "admin",
        firstName: "Hacker",
        lastName: "One",
        country: "Egypt",
        email: "hacker@example.com",
        phone: "+20 100 123 4567",
        acceptedTerms: true,
      },
      "uid-1"
    );
    expect(res.ok).toBe(false);
    expect(res.errors.role).toBeDefined();
  });

  it("approves Client (including Logistics Freelancer) immediately and syncs Custom Claims", async () => {
    const validation = validateCompleteRegistrationPayload(
      {
        role: "client",
        clientType: "freelancer",
        firstName: "Omar",
        lastName: "Farouk",
        country: "Egypt",
        email: "omar@example.com",
        phone: "+20 100 234 5678",
        shippingPreferences: {
          direction: "both",
          preferredModes: ["sea", "air"],
          importOriginCountries: ["China", "Germany"],
          exportDestinationCountries: ["Saudi Arabia"],
        },
        acceptedTerms: true,
      },
      "uid-client-1"
    );

    expect(validation.ok).toBe(true);
    const { service, claimsLog, emailLog } = createInMemoryDeps();
    const created = await service.registerAccount("uid-client-1", validation.data!);

    expect(created.status).toBe("approved");
    expect(created.clientType).toBe("freelancer");
    expect(claimsLog[0].claims).toEqual({
      role: "client",
      status: "approved",
      clientType: "freelancer",
    });
    expect(emailLog).toEqual(["client_welcome"]);
  });

  it("rejects cross-user Storage path spoofing on Provider documents", () => {
    const res = validateCompleteRegistrationPayload(
      {
        role: "provider",
        providerCategory: "freight_forwarder",
        companyName: "BlueWave Logistics",
        jobTitle: "Commercial Manager",
        firstName: "Layla",
        lastName: "Mansour",
        country: "United Arab Emirates",
        email: "layla@bluewave.com",
        phone: "+971 50 555 0123",
        operationScopes: ["import", "export"],
        shippingModes: ["sea"],
        documents: {
          commercial_registration: {
            fileName: "cr.pdf",
            fileSizeBytes: 1024,
            storagePath: "users/SOMEONE_ELSE/documents/cr.pdf",
          },
        },
        acceptedTerms: true,
      },
      "uid-prov-1"
    );

    expect(res.ok).toBe(false);
    expect(res.errors["documents.commercial_registration"]).toBeDefined();
    expect(res.errors.documents).toBeDefined();
  });

  it("registers Service Provider into pending_approval and allows Admin approval", async () => {
    const uid = "uid-prov-2";
    const makeDoc = (key: string) => ({
      fileName: `${key}.pdf`,
      fileSizeBytes: 2048,
      storagePath: `users/${uid}/documents/${key}.pdf`,
      contentType: "application/pdf",
      uploadedAtIso: new Date().toISOString(),
    });

    const validation = validateCompleteRegistrationPayload(
      {
        role: "provider",
        providerCategory: "nvocc",
        companyName: "BlueWave Logistics",
        jobTitle: "Commercial Manager",
        firstName: "Layla",
        lastName: "Mansour",
        country: "United Arab Emirates",
        email: "layla@bluewave.com",
        phone: "+971 50 555 0123",
        operationScopes: ["import"],
        shippingModes: ["sea", "air"],
        documents: {
          commercial_registration: makeDoc("commercial_registration"),
          tax_card: makeDoc("tax_card"),
          relevant_license: makeDoc("relevant_license"),
          signed_agreement: makeDoc("signed_agreement"),
        },
        acceptedTerms: true,
      },
      uid
    );

    expect(validation.ok).toBe(true);
    const { service, claimsLog, emailLog } = createInMemoryDeps();
    const provider = await service.registerAccount(uid, validation.data!);

    expect(provider.status).toBe("pending_approval");
    expect(provider.providerType).toBe("multimodal");
    expect(emailLog).toEqual(["provider_pending"]);

    const reviewValidation = validateReviewAccountPayload({
      targetUid: uid,
      decision: "approved",
    });
    expect(reviewValidation.ok).toBe(true);

    const reviewed = await service.reviewAccount("uid-admin", reviewValidation.data!);
    expect(reviewed.status).toBe("approved");
    expect(claimsLog[1].claims.status).toBe("approved");
    expect(claimsLog[1].disabled).toBe(false);
    expect(emailLog).toEqual(["provider_pending", "review_approved"]);
  });

  it("preserves valid Firebase Storage downloadUrl and strips arbitrary URLs", () => {
    const uid = "uid-prov-dl";
    const validUrl =
      "https://firebasestorage.googleapis.com/v0/b/ei-freight.appspot.com/o/users%2Fuid-prov-dl%2Fdocuments%2Fcr.pdf?alt=media&token=abc";
    const validation = validateCompleteRegistrationPayload(
      {
        role: "provider",
        providerCategory: "carrier",
        companyName: "Orient Sea Lines",
        jobTitle: "Managing Director",
        firstName: "Layla",
        lastName: "Mansour",
        country: "United Arab Emirates",
        email: "layla@orientsea.com",
        phone: "+971 50 555 0123",
        operationScopes: ["import"],
        shippingModes: ["sea"],
        documents: {
          commercial_registration: {
            fileName: "CR_OrientSeaLines.pdf",
            fileSizeBytes: 2048,
            storagePath: `users/${uid}/documents/cr.pdf`,
            downloadUrl: validUrl,
            contentType: "application/pdf",
          },
          tax_card: {
            fileName: "Tax_OrientSeaLines.pdf",
            fileSizeBytes: 2048,
            storagePath: `users/${uid}/documents/tax.pdf`,
            downloadUrl: "https://evil.example.com/phish.pdf",
            contentType: "application/pdf",
          },
          relevant_license: {
            fileName: "License.pdf",
            fileSizeBytes: 2048,
            storagePath: `users/${uid}/documents/license.pdf`,
            contentType: "application/pdf",
          },
          signed_agreement: {
            fileName: "Agreement.pdf",
            fileSizeBytes: 2048,
            storagePath: `users/${uid}/documents/agreement.pdf`,
            contentType: "application/pdf",
          },
        },
        acceptedTerms: true,
      },
      uid
    );

    expect(validation.ok).toBe(true);
    expect(validation.data?.documents.commercial_registration?.downloadUrl).toBe(
      validUrl
    );
    expect(validation.data?.documents.tax_card?.downloadUrl).toBeUndefined();
    expect(
      validation.data?.documents.relevant_license?.downloadUrl
    ).toBeUndefined();
  });

  it("sanitizes shipping preferences based on direction", () => {
    const prefs = sanitizeShippingPreferences({
      direction: "export",
      preferredModes: ["sea", "invalid_mode"],
      importOriginCountries: ["China"],
      exportDestinationCountries: ["Saudi Arabia", "Saudi Arabia", "Egypt"],
    });
    expect(prefs.direction).toBe("export");
    expect(prefs.preferredModes).toEqual(["sea"]);
    expect(prefs.importOriginCountries).toEqual([]);
    expect(prefs.exportDestinationCountries).toEqual(["Saudi Arabia", "Egypt"]);
  });
});
