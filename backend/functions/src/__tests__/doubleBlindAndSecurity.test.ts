/**
 * @file doubleBlindAndSecurity.test.ts
 * @description Unit & security policy tests verifying:
 *              1. Double-Blind Provider Projection (`/providerRfqs`) strips all client identity
 *                 and competitor quotes while computing `bestOfferSummary` strictly from `visibleFields`.
 *              2. Double-Blind Client Quote Blinding (`blindQuoteForClient`) strips all carrier
 *                 identity and raw pre-markup rates.
 *              3. `reviewAccount` supports `"blocked"` and `"suspended"` with custom claims sync
 *                 and `disabled: true`.
 *              4. `firestore.rules` & `storage.rules` enforce unforgeable server-only notifications,
 *                 true Double-Blind collection separation, and `provider_documents` Storage access.
 */

import * as fs from "fs";
import * as path from "path";
import { Timestamp } from "firebase-admin/firestore";
import {
  blindQuoteForClient,
  buildBlindProviderRfqProjection,
  computeAnonymizedBestOfferSummary,
  RawCarrierQuote,
} from "../services/providerLifecycle.service";
import { validateReviewAccountPayload } from "../validators/user.validator";
import { AuthClaimsSync, UserService } from "../services/user.service";
import { IUserRepository } from "../repositories/user.repository";
import { IEmailAdapter } from "../services/email.adapter";
import { UserDocument } from "../models/firestore.types";

const sampleQuotes: RawCarrierQuote[] = [
  {
    id: "q-silk",
    providerId: "uid-prov-silk",
    providerCompany: "SilkRoute Forwarding",
    providerName: "Tarek Mansour",
    freightRate: 1600,
    originCharges: 100,
    destCharges: 150,
    totalPrice: 1850,
    sellingPrice: 1950,
    currency: "USD",
    transitDays: 18,
    routingType: "direct",
    shippingLine: "MSC",
    vesselName: "MSC Aurora",
    carrierNotes: "Confidential carrier note",
    validUntil: "2026-12-30",
    status: "active",
    submittedAt: "2026-12-16T10:00:00Z",
  },
  {
    id: "q-withdrawn",
    providerId: "uid-prov-blue",
    providerCompany: "BlueWave Logistics",
    freightRate: 1100,
    originCharges: 0,
    destCharges: 0,
    totalPrice: 1100,
    currency: "USD",
    transitDays: 12,
    routingType: "direct",
    shippingLine: "Maersk",
    validUntil: "2026-12-30",
    status: "withdrawn",
    submittedAt: "2026-12-16T09:00:00Z",
  },
];

describe("Double-Blind Marketplace Projections & Quote Blinding", () => {
  it("strips all client identity, admin notes, and competitor quotes from providerRfqs projection", () => {
    const rawRfq = {
      id: "RFQ-9001",
      client: "uid-secret-client",
      clientId: "uid-secret-client",
      clientName: "Nour Hassan",
      clientCompany: "Atlas Homeware",
      adminNotes: "Internal 15% margin target",
      mode: "sea",
      shipmentType: "FCL",
      origin: "Shanghai",
      originCode: "CN",
      destination: "Alexandria",
      destinationCode: "EG",
      route: "Shanghai -> Alexandria",
      cargo: "Furniture components",
      weight: "18,400 kg",
      weightKg: 18400,
      stage: "rfq",
      status: "dispatched",
      createdAt: "2026-12-16T08:00:00Z",
      dispatchedProviders: ["uid-prov-silk", "uid-prov-blue"],
      quotes: sampleQuotes,
      finalCall: {
        active: true,
        status: "active",
        countdownMinutes: 60,
        endsAt: "2026-12-17T12:00:00Z",
        visibleFields: ["price"], // shipping line & transit NOT permitted
      },
    };

    const projected = buildBlindProviderRfqProjection(rawRfq, sampleQuotes);

    expect(projected.client).toBeUndefined();
    expect(projected.clientId).toBeUndefined();
    expect(projected.clientName).toBeUndefined();
    expect(projected.clientCompany).toBeUndefined();
    expect(projected.adminNotes).toBeUndefined();
    expect(projected.quotes).toBeUndefined();
    expect(projected.selectedQuote).toBeUndefined();

    // Ignores withdrawn USD 1,100 quote and exposes ONLY price (no transit, no MSC line)
    const fc = projected.finalCall as Record<string, unknown>;
    expect(fc.bestOfferSummary).toBe("USD 1,850");
  });

  it("includes transit and shipping line in bestOfferSummary only when permitted by visibleFields", () => {
    const summary = computeAnonymizedBestOfferSummary(sampleQuotes, [
      "price",
      "transit",
      "shippingLine",
    ]);
    expect(summary).toBe("USD 1,850 · Transit 18 days · MSC");
  });

  it("strips carrier identity and raw cost in blindQuoteForClient while applying sellingPrice", () => {
    const blinded = blindQuoteForClient(sampleQuotes[0], 2100, 2) as unknown as Record<
      string,
      unknown
    >;

    expect(blinded.providerId).toBe("blinded");
    expect(blinded.providerCompany).toBe("Verified Spider Partner #2");
    expect(blinded.providerName).toBeUndefined();
    expect(blinded.shippingLine).toBeUndefined();
    expect(blinded.vesselName).toBeUndefined();
    expect(blinded.carrierNotes).toBeUndefined();

    // Uses Admin sellingPrice (2100) instead of raw carrier freightRate (1600)
    expect(blinded.freightRate).toBe(2100);
    expect(blinded.sellingPrice).toBe(2100);
    expect(blinded.totalPrice).toBe(2100 + 100 + 150);
    expect(blinded.sentToClient).toBe(true);
  });
});

describe("Admin KYC Custom Claims Sync for blocked & suspended decisions", () => {
  it("validates 'blocked' decision and syncs custom claims + disabled=true", async () => {
    const now = Timestamp.now();
    const targetUser: UserDocument = {
      uid: "uid-prov-block",
      email: "carrier@test.com",
      firstName: "Karim",
      lastName: "Adel",
      displayName: "Karim Adel",
      country: "Egypt",
      phone: "+201000000000",
      role: "provider",
      status: "approved",
      lang: "en",
      companyName: "Nile Carrier",
      meta: {
        createdAt: now,
        updatedAt: now,
        createdBy: "uid-prov-block",
        updatedBy: "uid-prov-block",
      },
    };

    const claimsCalls: Array<{
      uid: string;
      claims: Record<string, unknown>;
      disabled?: boolean;
    }> = [];

    const repo: IUserRepository = {
      async getByUid(uid) {
        return uid === targetUser.uid ? targetUser : null;
      },
      async createUserAtomic() {},
      async updateReviewDecisionAtomic({ decision }) {
        targetUser.status = decision;
      },
      async updateShippingPreferences() {},
      async listPendingProviders() {
        return [];
      },
    };
    const email: IEmailAdapter = {
      async sendClientWelcome() {},
      async sendProviderPending() {},
      async sendAccountReviewDecision() {},
    };
    const authSync: AuthClaimsSync = {
      async syncUserClaims(uid, claims, _displayName, disabled) {
        claimsCalls.push({ uid, claims, disabled });
      },
    };

    const vMissingReason = validateReviewAccountPayload({
      targetUid: targetUser.uid,
      decision: "blocked",
    });
    expect(vMissingReason.ok).toBe(false);

    const vValid = validateReviewAccountPayload({
      targetUid: targetUser.uid,
      decision: "blocked",
      reason: "Compliance violation",
    });
    expect(vValid.ok).toBe(true);

    const svc = new UserService(repo, email, authSync);
    const res = await svc.reviewAccount("uid-admin-1", vValid.data!);

    expect(res.status).toBe("blocked");
    expect(claimsCalls).toHaveLength(1);
    expect(claimsCalls[0].claims.status).toBe("blocked");
    expect(claimsCalls[0].disabled).toBe(true);
  });
});

describe("Firestore & Storage Security Rules Policy Invariants", () => {
  const backendDir = path.resolve(__dirname, "../../..");
  const firestoreRules = fs.readFileSync(
    path.join(backendDir, "firestore.rules"),
    "utf8"
  );
  const storageRules = fs.readFileSync(
    path.join(backendDir, "storage.rules"),
    "utf8"
  );

  it("blocks all client-side notification creation/deletion (unforgeable notifications)", () => {
    const notifBlock = firestoreRules.split("match /notifications/{notificationId}")[1]?.split("match /countries")[0] || "";
    expect(notifBlock).toContain("allow create, delete: if false;");
    expect(notifBlock).toContain("hasOnly(['read', 'readAt'])");
  });

  it("enforces Double-Blind separation and server-only mutations across /rfqs, /quotes, /shipments, and /provider_offers", () => {
    expect(firestoreRules).toContain("match /providerRfqs/{rfqId}");

    const rfqBlock =
      firestoreRules.split("match /rfqs/{rfqId}")[1]?.split("match /quotes/{quoteId}")[0] || "";
    const rfqUpdateBlock =
      rfqBlock.split("allow update:")[1]?.split("allow delete:")[0] || "";
    // Providers must NOT have direct read or update access to /rfqs/{rfqId}
    expect(rfqBlock).not.toContain("isDispatchedProvider");
    expect(rfqBlock).toContain("allow read: if isAdminOrStaff() || isRfqClient();");
    expect(rfqBlock).toContain("allow create: if isAdmin();");
    expect(rfqUpdateBlock).toContain("isAdmin()");
    expect(rfqUpdateBlock).toContain("isOperations()");
    expect(rfqUpdateBlock).toContain("'tracking'");
    expect(rfqUpdateBlock).toContain("'updatedAt'");
    expect(rfqUpdateBlock).not.toContain("'amendmentRequest'");
    expect(rfqUpdateBlock).not.toContain("isRfqClient()");
    expect(rfqUpdateBlock).not.toContain("dispatchedProviders");
    expect(rfqBlock).toContain("allow delete: if isAdmin();");

    const quotesSubBlock =
      firestoreRules.split("match /quotes/{quoteId}")[1]?.split("match /trackingEvents")[0] || "";
    // Clients must NOT have read access to raw /rfqs/{rfqId}/quotes/{quoteId}, and writes are Admin/server-only
    expect(quotesSubBlock).not.toContain(".data.client == request.auth.uid");
    expect(quotesSubBlock).toContain("resource.data.providerId == request.auth.uid");
    expect(quotesSubBlock).toContain("allow create, update, delete: if isAdmin();");

    const shipmentsBlock =
      firestoreRules.split("match /shipments/{shipmentId}")[1]?.split("match /curatedOffers")[0] || "";
    expect(shipmentsBlock).toContain("resource.data.clientId == request.auth.uid");
    expect(shipmentsBlock).toContain("allow read: if isAdminOrStaff() || isShipmentOwner();");
    expect(shipmentsBlock).toContain("allow create, update, delete: if isAdmin();");
    expect(shipmentsBlock).not.toContain("allow read: if isApprovedAccount();");

    const providerOffersBlock =
      firestoreRules.split("match /provider_offers/{offerId}")[1]?.split("match /providerRfqs")[0] || "";
    expect(providerOffersBlock).toContain("allow create: if isAdmin();");
    expect(providerOffersBlock).toContain("hasOnly(['status', 'updatedAt'])");
  });

  it("permits provider capability document uploads in storage.rules", () => {
    expect(storageRules).toContain("match /users/{userId}/provider_documents/{fileName}");
  });
});
