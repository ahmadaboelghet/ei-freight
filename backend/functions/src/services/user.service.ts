/**
 * @file user.service.ts
 * @description Domain & Application Service for Spider User Registration,
 *              Custom Claims Synchronization, Shipping Preferences, and Admin Review.
 *              Depends strictly on IUserRepository & IEmailAdapter interfaces.
 */

import { getAuth } from "firebase-admin/auth";
import { Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import {
  ClientShippingPreferences,
  FreightMode,
  UserDocument,
  UserStatus,
} from "../models/firestore.types";
import {
  IUserRepository,
  userRepository as defaultUserRepository,
} from "../repositories/user.repository";
import {
  IEmailAdapter,
  emailAdapter as defaultEmailAdapter,
} from "./email.adapter";
import {
  CompleteRegistrationInput,
  ReviewAccountInput,
} from "../validators/user.validator";

export interface AuthClaimsSync {
  syncUserClaims(
    uid: string,
    claims: Record<string, unknown>,
    displayName?: string,
    disabled?: boolean
  ): Promise<void>;
}

const defaultAuthClaimsSync: AuthClaimsSync = {
  async syncUserClaims(uid, claims, displayName, disabled) {
    const auth = getAuth();
    await auth.setCustomUserClaims(uid, claims);
    if (displayName !== undefined || disabled !== undefined) {
      await auth.updateUser(uid, {
        ...(displayName !== undefined ? { displayName } : {}),
        ...(disabled !== undefined ? { disabled } : {}),
      });
    }
  },
};

function deriveProviderType(
  modes: FreightMode[]
): "sea" | "air" | "road" | "multimodal" {
  if (modes.length > 1) return "multimodal";
  return modes[0] ?? "sea";
}

export class UserService {
  constructor(
    private readonly repo: IUserRepository = defaultUserRepository,
    private readonly email: IEmailAdapter = defaultEmailAdapter,
    private readonly authSync: AuthClaimsSync = defaultAuthClaimsSync
  ) {}

  /**
   * Completes user registration after Firebase Auth account creation.
   * - All Clients (Personal, Logistics Freelancer, Business) -> `approved` immediately.
   * - All Service Providers (5 categories) -> `pending_approval` until Admin review.
   */
  async registerAccount(
    uid: string,
    input: CompleteRegistrationInput
  ): Promise<UserDocument> {
    const existing = await this.repo.getByUid(uid);
    if (existing && existing.status !== "incomplete") {
      throw new HttpsError(
        "already-exists",
        "An account profile has already been registered for this user."
      );
    }

    const now = Timestamp.now();
    const displayName = `${input.firstName} ${input.lastName}`.trim();
    const status: UserStatus =
      input.role === "provider" ? "pending_approval" : "approved";

    const userDoc: UserDocument = {
      uid,
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      displayName,
      country: input.country,
      ...(input.city ? { city: input.city } : {}),
      phone: input.phone,
      ...(input.whatsapp ? { whatsapp: input.whatsapp } : {}),
      role: input.role,
      status,
      lang: input.lang,

      // Client fields
      ...(input.role === "client"
        ? {
            clientType: input.clientType,
            ...(input.companyName ? { companyName: input.companyName } : {}),
            ...(input.industry ? { industry: input.industry } : {}),
            shippingPreferences: input.shippingPreferences,
            monthlyShipmentLimit: 0,
            monthlyShipmentUsed: 0,
          }
        : {}),

      // Provider fields
      ...(input.role === "provider"
        ? {
            providerCategory: input.providerCategory,
            companyName: input.companyName,
            jobTitle: input.jobTitle,
            providerType: deriveProviderType(input.shippingModes),
            operationScopes: input.operationScopes,
            shippingModes: input.shippingModes,
            supportedServices: input.capabilities,
            operatingCountries: input.networkCountries,
            agreementSigned: Boolean(input.documents.signed_agreement),
            ...(input.documents.signed_agreement
              ? { agreementSignedAt: now }
              : {}),
          }
        : {}),

      ...(Object.keys(input.documents).length > 0
        ? { documents: input.documents }
        : {}),

      meta: {
        createdAt: now,
        updatedAt: now,
        createdBy: uid,
        updatedBy: uid,
      },
    };

    // 1. Persist user + audit log + review queue / notification atomically
    await this.repo.createUserAtomic(userDoc);

    // 2. Sync Firebase Auth Custom Claims for O(1) RBAC in Firestore/Storage rules
    await this.authSync.syncUserClaims(
      uid,
      {
        role: userDoc.role,
        status: userDoc.status,
        ...(userDoc.clientType ? { clientType: userDoc.clientType } : {}),
        ...(userDoc.providerCategory
          ? { providerCategory: userDoc.providerCategory }
          : {}),
      },
      displayName
    );

    // 3. Non-blocking transactional email dispatch
    try {
      if (userDoc.role === "provider") {
        await this.email.sendProviderPending({
          to: userDoc.email,
          displayName: userDoc.displayName,
          companyName: userDoc.companyName || userDoc.displayName,
          lang: userDoc.lang,
        });
      } else {
        await this.email.sendClientWelcome({
          to: userDoc.email,
          displayName: userDoc.displayName,
          lang: userDoc.lang,
        });
      }
    } catch (err) {
      logger.warn("Non-fatal email notification error during registration", {
        uid,
        err: String(err),
      });
    }

    return userDoc;
  }

  /**
   * Admin-only account approval / rejection / suspension.
   * Updates Firestore + Firebase Auth Custom Claims + disabled flag + notifications.
   */
  async reviewAccount(
    adminUid: string,
    input: ReviewAccountInput
  ): Promise<{ targetUid: string; status: UserStatus }> {
    if (adminUid === input.targetUid && input.decision !== "approved") {
      throw new HttpsError(
        "failed-precondition",
        "Administrators cannot reject or suspend their own account."
      );
    }

    const target = await this.repo.getByUid(input.targetUid);
    if (!target) {
      throw new HttpsError("not-found", "Target user account not found.");
    }

    const now = Timestamp.now();

    await this.repo.updateReviewDecisionAtomic({
      targetUid: input.targetUid,
      decision: input.decision,
      adminUid,
      reason: input.reason,
      now,
      lang: target.lang,
    });

    await this.authSync.syncUserClaims(
      input.targetUid,
      {
        role: target.role,
        status: input.decision,
        ...(target.clientType ? { clientType: target.clientType } : {}),
        ...(target.providerCategory
          ? { providerCategory: target.providerCategory }
          : {}),
      },
      undefined,
      input.decision === "suspended" || input.decision === "blocked"
    );

    try {
      await this.email.sendAccountReviewDecision({
        to: target.email,
        displayName: target.displayName,
        decision: input.decision,
        reason: input.reason,
        lang: target.lang,
      });
    } catch (err) {
      logger.warn("Non-fatal email error during account review", {
        targetUid: input.targetUid,
        err: String(err),
      });
    }

    return { targetUid: input.targetUid, status: input.decision };
  }

  /**
   * Updates optional client shipping preferences from profile or onboarding.
   */
  async updateShippingPreferences(
    uid: string,
    prefs: ClientShippingPreferences
  ): Promise<ClientShippingPreferences> {
    const existing = await this.repo.getByUid(uid);
    if (!existing) {
      throw new HttpsError("not-found", "User profile not found.");
    }
    if (existing.role !== "client") {
      throw new HttpsError(
        "permission-denied",
        "Only client accounts can update shipping preferences."
      );
    }

    await this.repo.updateShippingPreferences(uid, prefs, Timestamp.now());
    return prefs;
  }

  async getMyProfile(uid: string): Promise<UserDocument> {
    const user = await this.repo.getByUid(uid);
    if (!user) {
      throw new HttpsError("not-found", "User profile not found.");
    }
    return user;
  }

  async listPendingProviders(limit = 50): Promise<UserDocument[]> {
    return this.repo.listPendingProviders(limit);
  }
}

export const userService = new UserService();
