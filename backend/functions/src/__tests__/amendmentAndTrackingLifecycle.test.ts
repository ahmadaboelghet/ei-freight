/**
 * @file amendmentAndTrackingLifecycle.test.ts
 * @description In-memory transactional tests for:
 *              - `amendmentLifecycleService` (two-stage Operations approvals, Double-Blind
 *                `/providerRfqs` sync, and preserving/flagging active quotes as `pending_reconfirmation`)
 *              - `updateProviderShipmentTracking` (staff-only guard & Sea-only B/L release rule)
 */

import { HttpsError } from "firebase-functions/v2/https";
import { Timestamp } from "firebase-admin/firestore";
import { UserDocument } from "../models/firestore.types";

type DocMap = Map<string, Record<string, unknown>>;

const store: DocMap = new Map();
let autoIdCounter = 1;

function clone<T>(val: T): T {
  if (val === null || typeof val !== "object") return val;
  if (Array.isArray(val)) return val.map((x) => clone(x)) as unknown as T;
  const proto = Object.getPrototypeOf(val);
  if (proto !== Object.prototype && proto !== null) return val;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    out[k] = clone(v);
  }
  return out as T;
}

function makeDocRef(path: string) {
  return {
    path,
    id: path.split("/").pop()!,
    collection(sub: string) {
      return makeCollectionRef(`${path}/${sub}`);
    },
    async get() {
      const data = store.get(path);
      return {
        id: path.split("/").pop()!,
        ref: this,
        exists: data !== undefined,
        data: () => (data ? clone(data) : undefined),
      };
    },
    async update(patch: Record<string, unknown>) {
      const curr = store.get(path);
      if (!curr) throw new Error(`Document missing: ${path}`);
      store.set(path, { ...curr, ...clone(patch) });
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      const curr = store.get(path);
      store.set(path, opts?.merge && curr ? { ...curr, ...clone(data) } : clone(data));
    },
  };
}

function makeCollectionRef(colPath: string) {
  return {
    doc(id?: string) {
      const docId = id || `auto-${autoIdCounter++}`;
      return makeDocRef(`${colPath}/${docId}`);
    },
    async add(data: Record<string, unknown>) {
      const docId = `auto-${autoIdCounter++}`;
      const path = `${colPath}/${docId}`;
      store.set(path, clone(data));
      return makeDocRef(path);
    },
    async get() {
      const prefix = `${colPath}/`;
      const docs = Array.from(store.entries())
        .filter(([k]) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/"))
        .map(([k, v]) => ({
          id: k.slice(prefix.length),
          ref: makeDocRef(k),
          exists: true,
          data: () => clone(v),
        }));
      return { docs, empty: docs.length === 0, size: docs.length };
    },
  };
}

const mockDb = {
  collection: (name: string) => makeCollectionRef(name),
  async runTransaction<T>(fn: (tx: Record<string, unknown>) => Promise<T>): Promise<T> {
    const tx = {
      async get(ref: ReturnType<typeof makeDocRef>) {
        return ref.get();
      },
      update(ref: ReturnType<typeof makeDocRef>, patch: Record<string, unknown>) {
        const curr = store.get(ref.path) || {};
        store.set(ref.path, { ...curr, ...clone(patch) });
      },
      set(
        ref: ReturnType<typeof makeDocRef>,
        data: Record<string, unknown>,
        opts?: { merge?: boolean }
      ) {
        const curr = store.get(ref.path);
        store.set(ref.path, opts?.merge && curr ? { ...curr, ...clone(data) } : clone(data));
      },
    };
    return fn(tx);
  },
  batch() {
    const ops: Array<() => void> = [];
    return {
      update(ref: ReturnType<typeof makeDocRef>, patch: Record<string, unknown>) {
        ops.push(() => {
          const curr = store.get(ref.path) || {};
          store.set(ref.path, { ...curr, ...clone(patch) });
        });
      },
      set(
        ref: ReturnType<typeof makeDocRef>,
        data: Record<string, unknown>,
        opts?: { merge?: boolean }
      ) {
        ops.push(() => {
          const curr = store.get(ref.path);
          store.set(ref.path, opts?.merge && curr ? { ...curr, ...clone(data) } : clone(data));
        });
      },
      async commit() {
        ops.forEach((op) => op());
      },
    };
  },
};

jest.mock("firebase-admin/firestore", () => ({
  getFirestore: () => mockDb,
  FieldValue: {
    serverTimestamp: () => "__SERVER_TS__",
    increment: (n: number) => n,
    arrayUnion: (...items: unknown[]) => items,
  },
  Timestamp: {
    now: () => ({ toDate: () => new Date("2026-12-22T12:00:00Z") }),
    fromDate: (d: Date) => ({ toDate: () => d }),
  },
}));

import { amendmentLifecycleService } from "../services/amendmentLifecycle.service";
import { updateProviderShipmentTracking } from "../services/provider/providerCommercial.service";

function makeUser(overrides: Partial<UserDocument>): UserDocument {
  const now = Timestamp.now();
  return {
    uid: "u-default",
    email: "user@test.com",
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

const clientOwner = makeUser({ uid: "uid-client-1", role: "client", firstName: "Nour", lastName: "Hassan" });
const otherClient = makeUser({ uid: "uid-client-2", role: "client" });
const opsUser = makeUser({ uid: "uid-ops-1", role: "staff", internalRole: "operations", firstName: "Omar", lastName: "Ali" });
const providerUser = makeUser({ uid: "uid-prov-1", role: "provider", status: "approved" });

function findCollectionDocs(colName: string): Array<Record<string, unknown>> {
  const prefix = `${colName}/`;
  return Array.from(store.entries())
    .filter(([k]) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/"))
    .map(([, v]) => v);
}

beforeEach(() => {
  store.clear();
  autoIdCounter = 1;
});

describe("amendmentLifecycleService (Two-Stage Operations Approval)", () => {
  it("blocks non-owning clients and locked stages on requestClientAmendment", async () => {
    store.set("rfqs/RFQ-1", {
      id: "RFQ-1",
      client: "uid-client-1",
      stage: "quotation",
      versionNumber: 1,
    });

    await expect(
      amendmentLifecycleService.requestClientAmendment(otherClient, {
        rfqId: "RFQ-1",
        reason: "Want to change port",
      })
    ).rejects.toMatchObject({ code: "permission-denied" } as Partial<HttpsError>);

    for (const lockedStage of ["approved", "in_progress", "history"]) {
      store.set("rfqs/RFQ-LOCK", {
        id: "RFQ-LOCK",
        client: "uid-client-1",
        stage: lockedStage,
        versionNumber: 1,
      });
      await expect(
        amendmentLifecycleService.requestClientAmendment(clientOwner, {
          rfqId: "RFQ-LOCK",
          reason: "Late change",
        })
      ).rejects.toMatchObject({ code: "failed-precondition" } as Partial<HttpsError>);
    }
  });

  it("executes full flow: request -> approve_editing -> submit -> return_for_correction -> approve_publish", async () => {
    store.set("rfqs/RFQ-100", {
      id: "RFQ-100",
      client: "uid-client-1",
      clientName: "Nour Hassan",
      clientCompany: "Atlas Homeware",
      stage: "quotation",
      mode: "sea",
      origin: "Shanghai",
      destination: "Alexandria",
      route: "Shanghai -> Alexandria",
      cargo: "Furniture",
      weight: "18,000 kg",
      weightKg: 18000,
      versionNumber: 1,
      dispatchedProviders: ["uid-prov-1"],
      quotes: [
        { id: "q-active", status: "active", freightRate: 1800 },
        { id: "q-withdrawn", status: "withdrawn", freightRate: 1200 },
      ],
    });
    store.set("rfqs/RFQ-100/quotes/q-active", { id: "q-active", status: "active", providerId: "uid-prov-1" });
    store.set("rfqs/RFQ-100/quotes/q-withdrawn", { id: "q-withdrawn", status: "withdrawn", providerId: "uid-prov-2" });

    // 1. Client requests amendment
    const reqRes = await amendmentLifecycleService.requestClientAmendment(clientOwner, {
      rfqId: "RFQ-100",
      reason: "Updated gross weight",
    });
    expect(reqRes.status).toBe("pending_authorization");

    // Client cannot submit changes before Operations approves editing
    await expect(
      amendmentLifecycleService.submitClientAmendment(clientOwner, {
        rfqId: "RFQ-100",
        proposedSnapshot: { weightKg: 20000 },
        proposedChanges: [],
      })
    ).rejects.toMatchObject({ code: "failed-precondition" } as Partial<HttpsError>);

    // Non-staff cannot review
    await expect(
      amendmentLifecycleService.reviewClientAmendment(clientOwner, {
        rfqId: "RFQ-100",
        decision: "approve_editing",
      })
    ).rejects.toMatchObject({ code: "permission-denied" } as Partial<HttpsError>);

    // 2. Operations approves editing
    await amendmentLifecycleService.reviewClientAmendment(opsUser, {
      rfqId: "RFQ-100",
      decision: "approve_editing",
    });
    expect(
      (store.get("rfqs/RFQ-100")?.amendmentRequest as Record<string, unknown>).status
    ).toBe("editing_approved");

    // 3. Client submits proposed changes (strips PII/unsafe keys)
    const subRes = await amendmentLifecycleService.submitClientAmendment(clientOwner, {
      rfqId: "RFQ-100",
      proposedSnapshot: { weightKg: 20000, weight: "20,000 kg", adminNotes: "injected!" },
      proposedChanges: [
        {
          fieldEn: "Gross weight",
          fieldAr: "الوزن الإجمالي",
          previousEn: "18,000 kg",
          previousAr: "18,000 كجم",
          updatedEn: "20,000 kg",
          updatedAr: "20,000 كجم",
        },
      ],
    });
    expect(subRes.status).toBe("pending_review");
    const savedSnap = (store.get("rfqs/RFQ-100")?.amendmentRequest as Record<string, unknown>)
      .proposedSnapshot as Record<string, unknown>;
    expect(savedSnap.adminNotes).toBeUndefined();

    // 4. return_for_correction requires feedback note
    await expect(
      amendmentLifecycleService.reviewClientAmendment(opsUser, {
        rfqId: "RFQ-100",
        decision: "return_for_correction",
      })
    ).rejects.toMatchObject({ code: "invalid-argument" } as Partial<HttpsError>);

    await amendmentLifecycleService.reviewClientAmendment(opsUser, {
      rfqId: "RFQ-100",
      decision: "return_for_correction",
      note: "Please confirm packaging count",
    });
    expect(
      (store.get("rfqs/RFQ-100")?.amendmentRequest as Record<string, unknown>).status
    ).toBe("returned_for_correction");

    // 5. approve_publish increments version, syncs Double-Blind projection, preserves/flags active quotes only
    const pubRes = await amendmentLifecycleService.reviewClientAmendment(opsUser, {
      rfqId: "RFQ-100",
      decision: "approve_publish",
    });
    expect(pubRes.versionNumber).toBe(2);

    const updatedRfq = store.get("rfqs/RFQ-100")!;
    expect(updatedRfq.versionNumber).toBe(2);
    expect(updatedRfq.weightKg).toBe(20000);
    expect((updatedRfq.versionHistory as unknown[]).length).toBe(1);

    const blindProj = store.get("providerRfqs/RFQ-100")!;
    expect(blindProj.versionNumber).toBe(2);
    expect(blindProj.weightKg).toBe(20000);
    expect(blindProj.client).toBeUndefined();
    expect(blindProj.clientName).toBeUndefined();
    expect(blindProj.clientCompany).toBeUndefined();

    expect(store.get("rfqs/RFQ-100/quotes/q-active")?.revisionStatus).toBe("pending_reconfirmation");
    expect(store.get("rfqs/RFQ-100/quotes/q-withdrawn")?.revisionStatus).toBeUndefined();
  });
});

describe("updateProviderShipmentTracking (Staff-Only & Sea-Only B/L Rule)", () => {
  it("rejects non-staff providers", async () => {
    await expect(
      updateProviderShipmentTracking(providerUser, {
        rfqId: "RFQ-SEA",
        tracking: {
          status: "departed",
          atdOrEtd: "2026-12-20",
          etaOrAta: "2027-01-05",
          blStatus: "released",
        },
      })
    ).rejects.toMatchObject({ code: "permission-denied" } as Partial<HttpsError>);
  });

  it("rejects Sea B/L released without release date", async () => {
    store.set("rfqs/RFQ-SEA", {
      id: "RFQ-SEA",
      client: "uid-client-1",
      mode: "sea",
    });

    await expect(
      updateProviderShipmentTracking(opsUser, {
        rfqId: "RFQ-SEA",
        tracking: {
          status: "departed",
          atdOrEtd: "2026-12-20",
          etaOrAta: "2027-01-05",
          blStatus: "released",
        },
      })
    ).rejects.toMatchObject({ code: "invalid-argument" } as Partial<HttpsError>);
  });

  it("persists B/L release status & emits bl_released notification for Sea shipments", async () => {
    store.set("rfqs/RFQ-SEA", {
      id: "RFQ-SEA",
      client: "uid-client-1",
      mode: "sea",
    });

    await updateProviderShipmentTracking(opsUser, {
      rfqId: "RFQ-SEA",
      tracking: {
        status: "departed",
        atdOrEtd: "2026-12-20",
        etaOrAta: "2027-01-05",
        blStatus: "released",
        blDate: "2026-12-21",
      },
    });

    const tracking = store.get("rfqs/RFQ-SEA")?.tracking as Record<string, unknown>;
    expect(tracking.blStatus).toBe("released");
    expect(tracking.blDate).toBe("2026-12-21");

    const notifs = findCollectionDocs("notifications");
    expect(notifs.some((n) => n.recipientUid === "uid-client-1" && n.type === "bl_released")).toBe(true);
  });

  it("strips blStatus and blDate completely for Air and Road shipments", async () => {
    for (const mode of ["air", "road"] as const) {
      store.clear();
      store.set(`rfqs/RFQ-${mode.toUpperCase()}`, {
        id: `RFQ-${mode.toUpperCase()}`,
        client: "uid-client-1",
        mode,
      });

      await updateProviderShipmentTracking(opsUser, {
        rfqId: `RFQ-${mode.toUpperCase()}`,
        tracking: {
          status: "departed",
          atdOrEtd: "2026-12-20",
          etaOrAta: "2026-12-23",
          blStatus: "released",
          blDate: "2026-12-20",
        },
      });

      const tracking = store.get(`rfqs/RFQ-${mode.toUpperCase()}`)?.tracking as Record<string, unknown>;
      expect("blStatus" in tracking).toBe(false);
      expect("blDate" in tracking).toBe(false);

      const notifs = findCollectionDocs("notifications");
      expect(
        notifs.some(
          (n) => n.recipientUid === "uid-client-1" && n.type === "shipment_execution_update"
        )
      ).toBe(true);
    }
  });
});
