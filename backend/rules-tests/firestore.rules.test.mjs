/**
 * @file backend/rules-tests/firestore.rules.test.mjs
 * @description Real Firestore Security Rules Emulator integration tests using `@firebase/rules-unit-testing`.
 *
 * Run via:
 *   cd backend && firebase emulators:exec --project ei-freight-rules-test --only firestore \
 *     "node rules-tests/firestore.rules.test.mjs"
 */

import test, { after, before, beforeEach } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from "firebase/firestore";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rulesPath = path.resolve(__dirname, "../firestore.rules");
const projectId = "demo-ei-freight";

/** @type {import("@firebase/rules-unit-testing").RulesTestEnvironment} */
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: fs.readFileSync(rulesPath, "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/client1"), {
      uid: "client1",
      role: "client",
      status: "approved",
      lang: "en",
      monthlyShipmentLimit: 2,
      monthlyShipmentUsed: 0,
    });
    await setDoc(doc(db, "users/client2"), {
      uid: "client2",
      role: "client",
      status: "approved",
      lang: "en",
    });
    await setDoc(doc(db, "users/provider1"), {
      uid: "provider1",
      role: "provider",
      status: "approved",
    });
    await setDoc(doc(db, "users/ops1"), {
      uid: "ops1",
      role: "staff",
      internalRole: "operations",
      status: "approved",
    });
    await setDoc(doc(db, "users/admin1"), {
      uid: "admin1",
      role: "admin",
      internalRole: "super_admin",
      status: "approved",
    });
    await setDoc(doc(db, "staffRoles/operations"), {
      id: "operations",
      nameEn: "Operations",
      nameAr: "العمليات",
      permissions: {},
    });

    await setDoc(doc(db, "rfqs/rfq1"), {
      id: "rfq1",
      client: "client1",
      stage: "quotation",
      dispatchedProviders: ["provider1"],
      quotes: [],
    });
    await setDoc(doc(db, "providerRfqs/rfq1"), {
      id: "rfq1",
      dispatchedProviders: ["provider1"],
      mode: "sea",
    });
    await setDoc(doc(db, "rfqs/rfq1/quotes/q1"), {
      id: "q1",
      providerId: "provider1",
      freightRate: 1800,
      status: "active",
    });
    await setDoc(doc(db, "provider_offers/offer1"), {
      id: "offer1",
      providerId: "provider1",
      status: "pending_admin_review",
      price: 2000,
    });
    await setDoc(doc(db, "shipments/ship1"), {
      id: "ship1",
      clientId: "client1",
      status: "draft",
    });
    await setDoc(doc(db, "notifications/notif1"), {
      recipientUid: "client1",
      title: "Update",
      body: "Body",
      read: false,
    });
    await setDoc(doc(db, "auditLog/log1"), {
      action: "seed",
    });
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

test("unauthenticated callers are denied access to private collections", async () => {
  const anon = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(anon, "users/client1")));
  await assertFails(getDoc(doc(anon, "rfqs/rfq1")));
  await assertFails(getDoc(doc(anon, "providerRfqs/rfq1")));
  await assertFails(getDoc(doc(anon, "shipments/ship1")));
  await assertFails(getDoc(doc(anon, "notifications/notif1")));
  await assertFails(getDoc(doc(anon, "auditLog/log1")));
  await assertFails(getDoc(doc(anon, "staffRoles/operations")));
});

test("users collection blocks client creation and privileged field mutations", async () => {
  const client1 = testEnv
    .authenticatedContext("client1", { role: "client", status: "approved" })
    .firestore();
  const ops1 = testEnv
    .authenticatedContext("ops1", { role: "staff", status: "approved" })
    .firestore();

  await assertFails(setDoc(doc(client1, "users/newuser"), { role: "admin" }));
  await assertSucceeds(updateDoc(doc(client1, "users/client1"), { lang: "ar" }));
  await assertFails(updateDoc(doc(client1, "users/client1"), { role: "admin" }));
  await assertFails(updateDoc(doc(client1, "users/client1"), { monthlyShipmentLimit: 999 }));
  await assertFails(updateDoc(doc(client1, "users/client1"), { staffRoleId: "super_admin" }));
  await assertFails(updateDoc(doc(client1, "users/client1"), { clientScope: "all" }));
  await assertFails(updateDoc(doc(client1, "users/client1"), { assignedClientIds: ["client2"] }));
  await assertFails(
    updateDoc(doc(client1, "users/client1"), { customPermissions: { team_permissions: true } })
  );

  await assertSucceeds(
    updateDoc(doc(ops1, "users/client1"), {
      monthlyShipmentUsed: 1,
      updatedAt: "2026-12-22T00:00:00Z",
    })
  );
  await assertFails(updateDoc(doc(ops1, "users/client1"), { role: "admin" }));
  await assertFails(updateDoc(doc(ops1, "users/ops1"), { staffRoleId: "super_admin" }));
  await assertFails(updateDoc(doc(ops1, "users/ops1"), { clientScope: "all" }));
  await assertFails(updateDoc(doc(ops1, "users/ops1"), { assignedClientIds: ["client1"] }));
  await assertFails(
    updateDoc(doc(ops1, "users/ops1"), { customPermissions: { team_permissions: true } })
  );
});

test("staffRoles collection allows admin/staff reads and blocks all client writes", async () => {
  const admin1 = testEnv
    .authenticatedContext("admin1", { role: "admin", status: "approved" })
    .firestore();
  const ops1 = testEnv
    .authenticatedContext("ops1", { role: "staff", status: "approved" })
    .firestore();
  const client1 = testEnv
    .authenticatedContext("client1", { role: "client", status: "approved" })
    .firestore();
  const provider1 = testEnv
    .authenticatedContext("provider1", { role: "provider", status: "approved" })
    .firestore();

  await assertSucceeds(getDoc(doc(admin1, "staffRoles/operations")));
  await assertSucceeds(getDoc(doc(ops1, "staffRoles/operations")));
  await assertFails(getDoc(doc(client1, "staffRoles/operations")));
  await assertFails(getDoc(doc(provider1, "staffRoles/operations")));

  await assertFails(setDoc(doc(admin1, "staffRoles/custom"), { nameEn: "Custom" }));
  await assertFails(updateDoc(doc(admin1, "staffRoles/operations"), { nameEn: "Tampered" }));
  await assertFails(deleteDoc(doc(admin1, "staffRoles/operations")));

  await assertFails(setDoc(doc(ops1, "staffRoles/custom"), { nameEn: "Custom" }));
  await assertFails(updateDoc(doc(ops1, "staffRoles/operations"), { nameEn: "Tampered" }));
  await assertFails(deleteDoc(doc(ops1, "staffRoles/operations")));

  await assertFails(setDoc(doc(client1, "staffRoles/custom"), { nameEn: "Custom" }));
  await assertFails(updateDoc(doc(client1, "staffRoles/operations"), { nameEn: "Tampered" }));
  await assertFails(deleteDoc(doc(client1, "staffRoles/operations")));
});

test("rfqs enforce strict ownership, Double-Blind provider isolation, and server-only mutations", async () => {
  const client1 = testEnv
    .authenticatedContext("client1", { role: "client", status: "approved" })
    .firestore();
  const client2 = testEnv
    .authenticatedContext("client2", { role: "client", status: "approved" })
    .firestore();
  const provider1 = testEnv
    .authenticatedContext("provider1", { role: "provider", status: "approved" })
    .firestore();
  const ops1 = testEnv
    .authenticatedContext("ops1", { role: "staff", status: "approved" })
    .firestore();
  const admin1 = testEnv
    .authenticatedContext("admin1", { role: "admin", status: "approved" })
    .firestore();

  await assertSucceeds(getDoc(doc(client1, "rfqs/rfq1")));
  await assertFails(getDoc(doc(client2, "rfqs/rfq1")));
  await assertFails(setDoc(doc(client1, "rfqs/rfq-forged"), { client: "client1" }));
  await assertFails(setDoc(doc(ops1, "rfqs/rfq-ops-forged"), { client: "client1" }));
  await assertFails(updateDoc(doc(client1, "rfqs/rfq1"), { stage: "approved" }));

  await assertFails(getDoc(doc(provider1, "rfqs/rfq1")));
  await assertFails(updateDoc(doc(provider1, "rfqs/rfq1"), { stage: "offer" }));

  await assertSucceeds(
    updateDoc(doc(ops1, "rfqs/rfq1"), {
      tracking: { status: "departed" },
      updatedAt: "2026-12-22T00:00:00Z",
    })
  );
  await assertFails(updateDoc(doc(ops1, "rfqs/rfq1"), { stage: "approved" }));

  await assertSucceeds(updateDoc(doc(admin1, "rfqs/rfq1"), { stage: "approved" }));
  await assertSucceeds(deleteDoc(doc(admin1, "rfqs/rfq1")));
});

test("providerRfqs and quotes subcollection enforce Double-Blind reads & Admin-only quote writes", async () => {
  const provider1 = testEnv
    .authenticatedContext("provider1", { role: "provider", status: "approved" })
    .firestore();
  const provider2 = testEnv
    .authenticatedContext("provider2", { role: "provider", status: "approved" })
    .firestore();
  const client1 = testEnv
    .authenticatedContext("client1", { role: "client", status: "approved" })
    .firestore();

  await assertSucceeds(getDoc(doc(provider1, "providerRfqs/rfq1")));
  await assertFails(getDoc(doc(provider2, "providerRfqs/rfq1")));
  await assertFails(updateDoc(doc(provider1, "providerRfqs/rfq1"), { mode: "air" }));

  await assertSucceeds(getDoc(doc(provider1, "rfqs/rfq1/quotes/q1")));
  await assertFails(getDoc(doc(provider2, "rfqs/rfq1/quotes/q1")));
  await assertFails(getDoc(doc(client1, "rfqs/rfq1/quotes/q1")));
  await assertFails(
    updateDoc(doc(provider1, "rfqs/rfq1/quotes/q1"), { freightRate: 100 })
  );
});

test("provider_offers restrict creation to Admin and allow providers only withdrawal", async () => {
  const provider1 = testEnv
    .authenticatedContext("provider1", { role: "provider", status: "approved" })
    .firestore();

  await assertFails(
    setDoc(doc(provider1, "provider_offers/offer-new"), {
      providerId: "provider1",
      status: "pending_admin_review",
    })
  );
  await assertFails(
    updateDoc(doc(provider1, "provider_offers/offer1"), {
      status: "withdrawn",
      price: 1,
    })
  );
  await assertSucceeds(
    updateDoc(doc(provider1, "provider_offers/offer1"), {
      status: "withdrawn",
      updatedAt: "2026-12-22T00:00:00Z",
    })
  );
});

test("shipments restrict reads to owner/staff and writes to Admin", async () => {
  const client1 = testEnv
    .authenticatedContext("client1", { role: "client", status: "approved" })
    .firestore();
  const client2 = testEnv
    .authenticatedContext("client2", { role: "client", status: "approved" })
    .firestore();
  const admin1 = testEnv
    .authenticatedContext("admin1", { role: "admin", status: "approved" })
    .firestore();

  await assertSucceeds(getDoc(doc(client1, "shipments/ship1")));
  await assertFails(getDoc(doc(client2, "shipments/ship1")));
  await assertFails(updateDoc(doc(client1, "shipments/ship1"), { status: "completed" }));
  await assertSucceeds(updateDoc(doc(admin1, "shipments/ship1"), { status: "completed" }));
});

test("notifications are unforgeable and recipients can only mark read", async () => {
  const client1 = testEnv
    .authenticatedContext("client1", { role: "client", status: "approved" })
    .firestore();
  const client2 = testEnv
    .authenticatedContext("client2", { role: "client", status: "approved" })
    .firestore();

  await assertFails(
    setDoc(doc(client1, "notifications/forged"), { recipientUid: "client2" })
  );
  await assertFails(deleteDoc(doc(client1, "notifications/notif1")));
  await assertFails(getDoc(doc(client2, "notifications/notif1")));
  await assertFails(updateDoc(doc(client1, "notifications/notif1"), { title: "Tampered" }));
  await assertSucceeds(
    updateDoc(doc(client1, "notifications/notif1"), {
      read: true,
      readAt: "2026-12-22T00:00:00Z",
    })
  );
});
