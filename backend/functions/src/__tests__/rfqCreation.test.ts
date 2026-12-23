/**
 * @file rfqCreation.test.ts
 * @description In-memory transactional tests for `createRfqRequest`:
 *              - Approved client creates RFQ with privileged fields stripped & quota incremented
 *              - Client at monthly limit is blocked (`resource-exhausted`)
 *              - Operations cannot bypass monthly limit even with `bypassQuota: true`
 *              - Operations can create assisted request for external unregistered clients
 *              - Admin can bypass quota with `bypassQuota: true`
 *              - Providers are rejected (`permission-denied`)
 */

import { HttpsError } from "firebase-functions/v2/https";
import { Timestamp } from "firebase-admin/firestore";
import { UserDocument } from "../models/firestore.types";

const store = new Map<string, Record<string, unknown>>();
let autoId = 1;

function applyIncrement(curr: unknown, inc: unknown): unknown {
  if (inc && typeof inc === "object" && "__inc" in (inc as Record<string, unknown>)) {
    return (Number(curr) || 0) + Number((inc as { __inc: number }).__inc);
  }
  return inc;
}

function mergeDoc(
  existing: Record<string, unknown> | undefined,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const next = { ...(existing || {}) };
  for (const [k, v] of Object.entries(patch)) {
    next[k] = applyIncrement(next[k], v);
  }
  return next;
}

function makeDocRef(path: string) {
  return {
    path,
    id: path.split("/").pop()!,
    async get() {
      const data = store.get(path);
      return {
        id: path.split("/").pop()!,
        exists: data !== undefined,
        data: () => (data ? { ...data } : undefined),
      };
    },
  };
}

const mockDb = {
  collection: (col: string) => ({
    doc: (id?: string) => makeDocRef(`${col}/${id || `auto-${autoId++}`}`),
    async add(data: Record<string, unknown>) {
      const path = `${col}/auto-${autoId++}`;
      store.set(path, { ...data });
      return makeDocRef(path);
    },
  }),
  async runTransaction<T>(fn: (tx: Record<string, unknown>) => Promise<T>): Promise<T> {
    const tx = {
      async get(ref: ReturnType<typeof makeDocRef>) {
        return ref.get();
      },
      update(ref: ReturnType<typeof makeDocRef>, patch: Record<string, unknown>) {
        store.set(ref.path, mergeDoc(store.get(ref.path), patch));
      },
      set(ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) {
        store.set(ref.path, mergeDoc(undefined, data));
      },
    };
    return fn(tx);
  },
};

jest.mock("firebase-admin/firestore", () => ({
  getFirestore: () => mockDb,
  FieldValue: {
    serverTimestamp: () => "__SERVER_TS__",
    increment: (n: number) => ({ __inc: n }),
  },
  Timestamp: {
    now: () => ({ toDate: () => new Date("2026-12-23T10:00:00Z") }),
  },
}));

import { createRfqRequest } from "../services/rfqCreation.service";

function makeUser(overrides: Partial<UserDocument>): UserDocument {
  const now = Timestamp.now();
  return {
    uid: "u-1",
    email: "u@test.com",
    firstName: "Test",
    lastName: "User",
    displayName: "Test User",
    country: "Egypt",
    phone: "+201000000000",
    role: "client",
    status: "approved",
    lang: "en",
    meta: { createdAt: now, updatedAt: now, createdBy: "sys", updatedBy: "sys" },
    ...overrides,
  };
}

const clientUser = makeUser({ uid: "uid-c1", role: "client", status: "approved", companyName: "Atlas Co" });
const opsUser = makeUser({ uid: "uid-ops", role: "staff", internalRole: "operations" });
const adminUser = makeUser({ uid: "uid-admin", role: "admin", internalRole: "super_admin" });
const providerUser = makeUser({ uid: "uid-prov", role: "provider", status: "approved" });

beforeEach(() => {
  store.clear();
  autoId = 1;
});

describe("rfqCreation.service createRfqRequest", () => {
  it("creates RFQ for approved client, strips privileged fields, and increments quota", async () => {
    store.set("users/uid-c1", {
      uid: "uid-c1",
      limitEnabled: true,
      monthlyShipmentLimit: 2,
      monthlyShipmentUsed: 0,
    });

    const res = await createRfqRequest(clientUser, {
      id: "REQ-CLIENT-1",
      rfq: {
        client: "spoofed-uid",
        stage: "approved",
        status: "awarded",
        quotes: [{ id: "fake-quote" }],
        origin: "Shanghai",
        destination: "Alexandria",
        clientCompany: "Atlas Co",
      },
    });

    expect(res.id).toBe("REQ-CLIENT-1");
    const saved = store.get("rfqs/REQ-CLIENT-1")!;
    expect(saved.client).toBe("uid-c1");
    expect(saved.stage).toBe("request");
    expect(saved.status).toBe("admin_review");
    expect(saved.quotes).toEqual([]);
    expect(saved.versionNumber).toBe(1);
    expect(store.get("users/uid-c1")?.monthlyShipmentUsed).toBe(1);
    expect(Array.from(store.keys()).some((k) => k.startsWith("auditLog/"))).toBe(true);
    expect(Array.from(store.keys()).some((k) => k.startsWith("notifications/"))).toBe(true);
  });

  it("blocks client when monthly allowance is reached", async () => {
    store.set("users/uid-c1", {
      uid: "uid-c1",
      limitEnabled: true,
      monthlyShipmentLimit: 2,
      monthlyShipmentUsed: 2,
    });

    await expect(
      createRfqRequest(clientUser, { id: "REQ-OVER", rfq: { origin: "A", destination: "B" } })
    ).rejects.toMatchObject({ code: "resource-exhausted" } as Partial<HttpsError>);
  });

  it("blocks Operations from bypassing a registered client's monthly limit", async () => {
    store.set("users/uid-c1", {
      uid: "uid-c1",
      limitEnabled: true,
      monthlyShipmentLimit: 2,
      monthlyShipmentUsed: 2,
    });

    await expect(
      createRfqRequest(opsUser, {
        id: "REQ-OPS-BLOCK",
        targetClientUid: "uid-c1",
        bypassQuota: true,
        rfq: { origin: "A", destination: "B" },
      })
    ).rejects.toMatchObject({ code: "resource-exhausted" } as Partial<HttpsError>);
  });

  it("allows Operations assisted request for external unregistered client", async () => {
    const res = await createRfqRequest(opsUser, {
      id: "REQ-EXT-1",
      isExternalClient: true,
      rfq: { origin: "Dubai", destination: "Riyadh", externalClient: { company: "Ext Co" } },
    });
    expect(res.id).toBe("REQ-EXT-1");
    expect(store.get("rfqs/REQ-EXT-1")?.createdByRole).toBe("operations");
  });

  it("allows Admin to bypass monthly limit with bypassQuota: true", async () => {
    store.set("users/uid-c1", {
      uid: "uid-c1",
      limitEnabled: true,
      monthlyShipmentLimit: 2,
      monthlyShipmentUsed: 2,
    });

    const res = await createRfqRequest(adminUser, {
      id: "REQ-ADMIN-BYPASS",
      targetClientUid: "uid-c1",
      bypassQuota: true,
      rfq: { origin: "A", destination: "B" },
    });
    expect(res.id).toBe("REQ-ADMIN-BYPASS");
    expect(store.get("users/uid-c1")?.monthlyShipmentUsed).toBe(3);
    expect(store.get("rfqs/REQ-ADMIN-BYPASS")?.createdByRole).toBe("admin");
  });

  it("rejects provider callers", async () => {
    await expect(
      createRfqRequest(providerUser, { id: "REQ-PROV", rfq: {} })
    ).rejects.toMatchObject({ code: "permission-denied" } as Partial<HttpsError>);
  });
});
