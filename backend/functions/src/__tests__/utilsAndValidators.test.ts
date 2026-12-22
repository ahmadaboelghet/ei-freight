/**
 * @file utilsAndValidators.test.ts
 * @description Unit tests for shared backend utilities (`stripUndefined`, `requireUid`,
 *              `requireRole`) and all 7 Client Lifecycle validators including storage
 *              path traversal protection.
 */

import { CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { Timestamp } from "firebase-admin/firestore";
import { stripUndefined } from "../utils/firestore";
import { requireRole, requireUid } from "../utils/callable";
import { UserDocument } from "../models/firestore.types";
import {
  validateAttachCompanyDocument,
  validateCancelClientRequest,
  validateDeclineAllOffers,
  validateMarkNotificationsRead,
  validateRequestClarification,
  validateRespondToCuratedOffer,
  validateSelectClientOffer,
} from "../validators/clientLifecycle.validator";

describe("utils/firestore stripUndefined", () => {
  it("strips undefined and NaN recursively in plain objects and arrays while preserving class instances", () => {
    const nowDate = new Date("2026-12-22T00:00:00Z");
    const ts = Timestamp.fromDate(nowDate);
    const input = {
      a: 1,
      b: undefined,
      c: Number.NaN,
      nested: {
        ok: "yes",
        drop: undefined,
        dropNaN: NaN,
      },
      arr: [1, undefined, { x: "keep", y: undefined }],
      date: nowDate,
      ts,
    };

    const cleaned = stripUndefined(input) as Record<string, unknown>;
    expect(cleaned).toEqual({
      a: 1,
      nested: { ok: "yes" },
      arr: [1, { x: "keep" }],
      date: nowDate,
      ts,
    });
    expect("b" in cleaned).toBe(false);
    expect("c" in cleaned).toBe(false);
    expect(cleaned.date).toBe(nowDate);
    expect(cleaned.ts).toBe(ts);
  });
});

describe("utils/callable auth & role guards", () => {
  it("requireUid throws unauthenticated when auth context is missing and returns uid when present", () => {
    const unauthReq = { auth: undefined, data: {} } as unknown as CallableRequest;
    expect(() => requireUid(unauthReq)).toThrow(HttpsError);
    try {
      requireUid(unauthReq);
    } catch (err) {
      expect((err as HttpsError).code).toBe("unauthenticated");
    }

    const authReq = { auth: { uid: "u-123" }, data: {} } as unknown as CallableRequest;
    expect(requireUid(authReq)).toBe("u-123");
  });

  it("requireRole allows matching roles and throws permission-denied otherwise", () => {
    const clientUser = { uid: "u-1", role: "client" } as UserDocument;
    expect(() => requireRole(clientUser, "client", "admin")).not.toThrow();
    expect(() => requireRole(clientUser, "admin", "staff")).toThrow(HttpsError);
    try {
      requireRole(clientUser, "admin");
    } catch (err) {
      expect((err as HttpsError).code).toBe("permission-denied");
    }
  });
});

describe("validators/clientLifecycle.validator", () => {
  it("validateSelectClientOffer requires rfqId and quoteId", () => {
    expect(validateSelectClientOffer({}).ok).toBe(false);
    const valid = validateSelectClientOffer({
      rfqId: " RFQ-1 ",
      quoteId: " Q-1 ",
      note: "  Approved  ",
    });
    expect(valid.ok).toBe(true);
    expect(valid.data).toEqual({
      rfqId: "RFQ-1",
      quoteId: "Q-1",
      note: "Approved",
    });
  });

  it("validateRequestClarification rejects short messages and accepts valid trimmed messages", () => {
    expect(
      validateRequestClarification({ rfqId: "RFQ-1", message: " hi " }).ok
    ).toBe(false);
    const valid = validateRequestClarification({
      rfqId: "RFQ-1",
      quoteId: "Q-1",
      message: "  Is free time extendable?  ",
    });
    expect(valid.ok).toBe(true);
    expect(valid.data?.message).toBe("Is free time extendable?");
  });

  it("validateDeclineAllOffers accepts valid reasons and falls back unknown reasons to 'other'", () => {
    expect(validateDeclineAllOffers({ reason: "price_too_high" }).ok).toBe(false);
    const known = validateDeclineAllOffers({
      rfqId: "RFQ-1",
      reason: "price_too_high",
    });
    expect(known.ok).toBe(true);
    expect(known.data?.reason).toBe("price_too_high");

    const unknown = validateDeclineAllOffers({
      rfqId: "RFQ-1",
      reason: "not_a_real_reason",
    });
    expect(unknown.ok).toBe(true);
    expect(unknown.data?.reason).toBe("other");
  });

  it("validateCancelClientRequest requires rfqId", () => {
    expect(validateCancelClientRequest({}).ok).toBe(false);
    const valid = validateCancelClientRequest({
      rfqId: "RFQ-2",
      reason: "Delayed production",
    });
    expect(valid.ok).toBe(true);
    expect(valid.data).toEqual({
      rfqId: "RFQ-2",
      reason: "Delayed production",
    });
  });

  it("validateRespondToCuratedOffer accepts only interested, dismissed, or restore", () => {
    expect(
      validateRespondToCuratedOffer({ offerId: "O-1", action: "accept" }).ok
    ).toBe(false);
    for (const action of ["interested", "dismissed", "restore"] as const) {
      const res = validateRespondToCuratedOffer({ offerId: "O-1", action });
      expect(res.ok).toBe(true);
      expect(res.data?.action).toBe(action);
    }
  });

  it("validateAttachCompanyDocument enforces owner prefix, size limits, and blocks path traversal", () => {
    const valid = validateAttachCompanyDocument(
      {
        key: "signed_agreement",
        fileName: "agreement.pdf",
        fileSizeBytes: 1024,
        storagePath: "users/u1/documents/agreement.pdf",
      },
      "u1"
    );
    expect(valid.ok).toBe(true);

    // Wrong owner prefix
    expect(
      validateAttachCompanyDocument(
        {
          key: "signed_agreement",
          fileName: "agreement.pdf",
          fileSizeBytes: 1024,
          storagePath: "users/u2/documents/agreement.pdf",
        },
        "u1"
      ).ok
    ).toBe(false);

    // Path traversal attack
    expect(
      validateAttachCompanyDocument(
        {
          key: "signed_agreement",
          fileName: "x.pdf",
          fileSizeBytes: 1024,
          storagePath: "users/u1/documents/../../u2/documents/x.pdf",
        },
        "u1"
      ).ok
    ).toBe(false);

    // Backslash traversal & empty filename
    expect(
      validateAttachCompanyDocument(
        {
          key: "other_document",
          fileName: "x.pdf",
          fileSizeBytes: 1024,
          storagePath: "users/u1/documents\\x.pdf",
        },
        "u1"
      ).ok
    ).toBe(false);
    expect(
      validateAttachCompanyDocument(
        {
          key: "other_document",
          fileName: "x.pdf",
          fileSizeBytes: 1024,
          storagePath: "users/u1/documents/",
        },
        "u1"
      ).ok
    ).toBe(false);

    // Size limits
    expect(
      validateAttachCompanyDocument(
        {
          key: "other_document",
          fileName: "x.pdf",
          fileSizeBytes: 0,
          storagePath: "users/u1/documents/x.pdf",
        },
        "u1"
      ).ok
    ).toBe(false);
    expect(
      validateAttachCompanyDocument(
        {
          key: "other_document",
          fileName: "x.pdf",
          fileSizeBytes: 10 * 1024 * 1024 + 1,
          storagePath: "users/u1/documents/x.pdf",
        },
        "u1"
      ).ok
    ).toBe(false);
  });

  it("validateMarkNotificationsRead requires notificationId or markAll: true", () => {
    expect(validateMarkNotificationsRead({}).ok).toBe(false);
    expect(validateMarkNotificationsRead({ notificationId: "n-1" }).ok).toBe(true);
    expect(validateMarkNotificationsRead({ markAll: true }).ok).toBe(true);
  });
});
