/**
 * @file src/services/rfq/subscriptions.ts
 * @description Real-time Firestore onSnapshot listeners for RFQs, Clients,
 *              Providers, Countries, and Locations in the EI Freight Platform.
 */

import {
  collection,
  collectionGroup,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  limit,
  type DocumentData,
  type FirestoreError,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";

export interface SubscriptionPaginationMeta {
  hasMore: boolean;
  loadedCount: number;
  limit: number;
}

export interface CursorPageResult<T> {
  items: T[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}
import { auth, db } from "../../config/firebase";
import { RfqRecord, RfqQuote, ProactiveOfferRecord } from "../../types/domain";
import { demoStore } from "./demoStore";
import {
  ClientProfile,
  ProviderProfile,
  MasterCountry,
  MasterLocation,
  DEFAULT_COUNTRIES,
  DEFAULT_LOCATIONS,
} from "../masterData";

const LEGACY_SEEDED_RFQ_IDS = new Set([
  "REQ-P-1792591729749-E0ZB",
  "RFQ-1048",
  "RFQ-1049",
  "RFQ-1050",
  "RFQ-1051",
]);

const LEGACY_SEEDED_ACCOUNT_IDS = new Set([
  "client-atlas",
  "client-nile",
  "client-delta",
  "provider-bluewave",
  "provider-silkroute",
  "provider-falcon",
  "provider-transmena",
  "provider-redsea",
]);

function toIsoTimestamp(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value).toISOString();
  }
  if (typeof value === "object") {
    const obj = value as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === "function") {
      try {
        return obj.toDate().toISOString();
      } catch {
        return "";
      }
    }
    if (typeof obj.seconds === "number" && Number.isFinite(obj.seconds)) {
      return new Date(obj.seconds * 1000).toISOString();
    }
  }
  return "";
}

function normalizeRfqDoc(docId: string, raw: Record<string, unknown>): RfqRecord {
  const meta = (raw.meta as Record<string, unknown> | undefined) || undefined;
  const createdAt =
    toIsoTimestamp(raw.createdAt) ||
    toIsoTimestamp(meta?.createdAt) ||
    toIsoTimestamp(raw.updatedAt) ||
    "";
  const completedAt = toIsoTimestamp(raw.completedAt) || undefined;
  const executionStartedAt = toIsoTimestamp(raw.executionStartedAt) || undefined;
  const selectedAt = toIsoTimestamp(raw.selectedAt) || undefined;
  const approvedAt = toIsoTimestamp(raw.approvedAt) || undefined;
  const updatedAt = toIsoTimestamp(raw.updatedAt) || undefined;
  const cancelledAt = toIsoTimestamp(raw.cancelledAt) || undefined;
  const declinedAt = toIsoTimestamp(raw.declinedAt) || undefined;
  const dispatchedAt = toIsoTimestamp(raw.dispatchedAt) || undefined;
  const selectedQuoteId =
    (raw.selectedQuoteId as string | undefined) ||
    (raw.awardedQuoteId as string | undefined) ||
    undefined;

  const base: RfqRecord = {
    ...(raw as unknown as RfqRecord),
    id: String(raw.id || docId),
    createdAt,
    ...(selectedQuoteId ? { selectedQuoteId } : {}),
  };

  // Ensure Firestore Timestamp objects never leak onto normalized RfqRecord string fields
  const normalizedTimestamps: Record<string, string | undefined> = {
    completedAt,
    executionStartedAt,
    selectedAt,
    approvedAt,
    updatedAt,
    cancelledAt,
    declinedAt,
    dispatchedAt,
  };
  const out = base as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(normalizedTimestamps)) {
    if (key in raw) {
      if (value) {
        out[key] = value;
      } else {
        delete out[key];
      }
    }
  }

  return base;
}

function mergeAdminQuotes(
  clientQuotes: RfqQuote[] = [],
  rawSubQuotes: RfqQuote[] = [],
  selectedQuoteId?: string
): RfqQuote[] {
  const clientById = new Map<string, RfqQuote>();
  const subById = new Map<string, RfqQuote>();
  for (const q of clientQuotes) if (q?.id) clientById.set(q.id, q);
  for (const q of rawSubQuotes) if (q?.id) subById.set(q.id, q);

  const allIds = new Set<string>([...clientById.keys(), ...subById.keys()]);
  const out: RfqQuote[] = [];
  for (const id of allIds) {
    const cq = clientById.get(id);
    const sq = subById.get(id);
    if (!sq && cq) {
      out.push({
        ...cq,
        status:
          cq.status === "selected" || (selectedQuoteId && id === selectedQuoteId)
            ? "selected"
            : cq.status || "active",
      });
      continue;
    }
    if (!sq) continue;
    const useRawIdentity = sq.providerId && sq.providerId !== "blinded";
    const rawSelling =
      typeof sq.sellingPrice === "number" && sq.sellingPrice > 0
        ? sq.sellingPrice
        : undefined;
    const clientSelling =
      cq && typeof cq.sellingPrice === "number" && cq.sellingPrice > 0
        ? cq.sellingPrice
        : undefined;
    const mergedSelling =
      rawSelling ?? clientSelling ?? sq.sellingPrice ?? cq?.sellingPrice;
    const mergedStatus: RfqQuote["status"] =
      sq.status === "selected" ||
      cq?.status === "selected" ||
      (selectedQuoteId && id === selectedQuoteId)
        ? "selected"
        : sq.status ?? cq?.status ?? "active";

    out.push({
      ...(cq || {}),
      ...sq,
      ...(useRawIdentity
        ? {
            providerId: sq.providerId,
            providerCompany: sq.providerCompany,
            providerName: sq.providerName,
            freightRate: sq.freightRate,
            originCharges: sq.originCharges,
            destCharges: sq.destCharges,
            totalPrice: sq.totalPrice,
          }
        : {}),
      ...(mergedSelling !== undefined ? { sellingPrice: mergedSelling } : {}),
      status: mergedStatus,
    });
  }
  return out;
}

/**
 * Real-time listener for RFQ documents.
 * When `clientUid` is passed, queries ONLY that client's RFQs (fast indexed read,
 * zero seeding overhead, and returns `[]` cleanly for brand-new accounts).
 */
export function subscribeToRfqs(
  onUpdate: (rfqs: RfqRecord[]) => void,
  onError?: (err: Error) => void,
  clientUid?: string,
  maxLimit?: number,
  onMeta?: (meta: SubscriptionPaginationMeta) => void
): () => void {
  const effectiveLimit = maxLimit ?? (clientUid ? 50 : 200);
  // Unauthenticated Demo Persona session: use isolated in-memory demoStore (zero Firestore reads)
  if (!auth.currentUser) {
    const pushDemo = () => {
      const all = demoStore.getRfqs();
      const filtered = clientUid ? all.filter((r) => r.client === clientUid) : all;
      onUpdate(filtered);
      onMeta?.({ hasMore: false, loadedCount: filtered.length, limit: effectiveLimit });
    };
    pushDemo();
    return demoStore.subscribe(pushDemo);
  }

  if (clientUid) {
    const q = query(
      collection(db, "rfqs"),
      where("client", "==", clientUid),
      limit(effectiveLimit)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const data: RfqRecord[] = [];
        snapshot.forEach((d) => {
          data.push(normalizeRfqDoc(d.id, d.data() as Record<string, unknown>));
        });
        data.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        onUpdate(data);
        onMeta?.({
          hasMore: snapshot.size >= effectiveLimit,
          loadedCount: snapshot.size,
          limit: effectiveLimit,
        });
      },
      (err) => {
        console.warn("[EI Freight Firestore] client subscribeToRfqs error:", err);
        if (onError) onError(err);
        onUpdate([]);
        onMeta?.({ hasMore: false, loadedCount: 0, limit: effectiveLimit });
      }
    );
  }

  // Authenticated Admin / Operations session: merge `/rfqs` with `/rfqs/{id}/quotes` subcollection
  // so Admin sees full unblinded carrier quotes while `/rfqs.quotes` holds only blinded client offers.
  let baseRfqs: RfqRecord[] = [];
  const subQuotesByRfq = new Map<string, RfqQuote[]>();
  let useSubcollectionFallback = false;
  let fallbackHydrating = false;

  const hydrateSubcollectionQuotesFallback = async (targets: RfqRecord[]) => {
    if (fallbackHydrating) return;
    const candidates = targets.filter(
      (r) =>
        ["offer", "quotation", "approved", "in_progress", "history"].includes(
          r.stage
        ) || Boolean(r.selectedQuoteId)
    );
    if (candidates.length === 0) return;
    fallbackHydrating = true;
    try {
      await Promise.allSettled(
        candidates.map(async (r) => {
          const snap = await getDocs(collection(db, "rfqs", r.id, "quotes"));
          const list = snap.docs.map((docSnap) => docSnap.data() as RfqQuote);
          if (list.length > 0) {
            subQuotesByRfq.set(r.id, list);
          }
        })
      );
      emitAdmin();
    } finally {
      fallbackHydrating = false;
    }
  };

  const emitAdmin = () => {
    const merged = baseRfqs.map((r) => {
      const sub = subQuotesByRfq.get(r.id) || [];
      const mergedQuotes = mergeAdminQuotes(
        r.quotes || [],
        sub,
        r.selectedQuoteId
      );
      const winning = r.selectedQuoteId
        ? mergedQuotes.find((q) => q.id === r.selectedQuoteId)
        : undefined;
      return {
        ...r,
        quotes: mergedQuotes,
        ...(winning ? { selectedQuote: winning } : {}),
      };
    });
    merged.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    onUpdate(merged);
  };

  const unsubRfqs = onSnapshot(
    query(collection(db, "rfqs"), limit(effectiveLimit)),
    (snapshot) => {
      baseRfqs = snapshot.docs
        .map((d) => normalizeRfqDoc(d.id, d.data() as Record<string, unknown>))
        .filter((r) => !LEGACY_SEEDED_RFQ_IDS.has(r.id));
      emitAdmin();
      onMeta?.({
        hasMore: snapshot.size >= effectiveLimit,
        loadedCount: snapshot.size,
        limit: effectiveLimit,
      });
      if (useSubcollectionFallback) {
        void hydrateSubcollectionQuotesFallback(baseRfqs);
      }
    },
    (err) => {
      console.warn("[EI Freight Firestore] subscribeToRfqs error:", err);
      if (onError) onError(err);
      onUpdate([]);
      onMeta?.({ hasMore: false, loadedCount: 0, limit: effectiveLimit });
    }
  );

  const unsubAllQuotes = onSnapshot(
    collectionGroup(db, "quotes"),
    (snap) => {
      subQuotesByRfq.clear();
      snap.forEach((docSnap) => {
        const rfqId = docSnap.ref.parent.parent?.id;
        if (!rfqId) return;
        const list = subQuotesByRfq.get(rfqId) || [];
        list.push(docSnap.data() as RfqQuote);
        subQuotesByRfq.set(rfqId, list);
      });
      emitAdmin();
    },
    (err) => {
      console.warn(
        "[EI Freight Firestore] collectionGroup(quotes) fallback engaged:",
        err
      );
      useSubcollectionFallback = true;
      void hydrateSubcollectionQuotesFallback(baseRfqs);
    }
  );

  return () => {
    unsubRfqs();
    unsubAllQuotes();
  };
}

/**
 * Real-time Double-Blind scoped listener for Provider RFQs:
 *  - Demo Mode (`!auth.currentUser`): reads blinded projections from `demoStore`.
 *  - Live Authenticated Provider: queries `/providerRfqs` strictly with
 *    `where("dispatchedProviders", "array-contains", auth.currentUser.uid)`
 *    (100% provable to `firestore.rules`, zero client identity, zero rival quotes)
 *    and merges ONLY the provider's own quotes from `collectionGroup("quotes")`
 *    where `providerId == auth.currentUser.uid`.
 */
export function subscribeToProviderRfqs(
  providerIds: string[],
  onUpdate: (rfqs: RfqRecord[]) => void,
  onError?: (err: Error) => void,
  maxLimit = 50,
  onMeta?: (meta: SubscriptionPaginationMeta) => void
): () => void {
  const uniqueIds = Array.from(new Set(providerIds.filter(Boolean))).slice(0, 10);
  if (uniqueIds.length === 0) {
    onUpdate([]);
    onMeta?.({ hasMore: false, loadedCount: 0, limit: maxLimit });
    return () => {};
  }

  if (!auth.currentUser) {
    const pushDemo = () => {
      const list = demoStore.getProviderRfqs(uniqueIds);
      onUpdate(list);
      onMeta?.({ hasMore: false, loadedCount: list.length, limit: maxLimit });
    };
    pushDemo();
    return demoStore.subscribe(pushDemo);
  }

  const liveUid = auth.currentUser.uid;
  let blindRfqs: RfqRecord[] = [];
  const ownQuotesByRfq = new Map<string, RfqQuote[]>();

  const emitProvider = () => {
    const merged = blindRfqs.map((r) => ({
      ...r,
      quotes: ownQuotesByRfq.get(r.id) || [],
    }));
    merged.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    onUpdate(merged);
  };

  const qRfq = query(
    collection(db, "providerRfqs"),
    where("dispatchedProviders", "array-contains", liveUid),
    limit(maxLimit)
  );

  const unsubProj = onSnapshot(
    qRfq,
    (snapshot) => {
      blindRfqs = snapshot.docs.map((d) => ({
        ...(d.data() as RfqRecord),
        id: d.id,
        client: "blinded",
        clientName: "Protected Client",
        clientCompany: "Client identity protected",
        quotes: [],
      }));
      emitProvider();
      onMeta?.({
        hasMore: snapshot.size >= maxLimit,
        loadedCount: snapshot.size,
        limit: maxLimit,
      });
    },
    (err) => {
      console.warn("[EI Freight Firestore] subscribeToProviderRfqs error:", err);
      if (onError) onError(err);
      onUpdate([]);
      onMeta?.({ hasMore: false, loadedCount: 0, limit: maxLimit });
    }
  );

  const qOwnQuotes = query(
    collectionGroup(db, "quotes"),
    where("providerId", "==", liveUid),
    limit(100)
  );

  const unsubOwnQuotes = onSnapshot(
    qOwnQuotes,
    (snap) => {
      ownQuotesByRfq.clear();
      snap.forEach((docSnap) => {
        const rfqId = docSnap.ref.parent.parent?.id;
        if (!rfqId) return;
        const list = ownQuotesByRfq.get(rfqId) || [];
        list.push(docSnap.data() as RfqQuote);
        ownQuotesByRfq.set(rfqId, list);
      });
      emitProvider();
    },
    (err) => {
      console.warn("[EI Freight Firestore] provider own quotes listener warning:", err);
    }
  );

  return () => {
    unsubProj();
    unsubOwnQuotes();
  };
}

/**
 * Real-time listener for Clients collection merged with live Firebase Auth
 * registered users whose role === "client".
 */
export function subscribeToClients(
  onUpdate: (clients: ClientProfile[]) => void,
  maxLimit = 100,
  onMeta?: (meta: SubscriptionPaginationMeta) => void
): () => void {
  if (!auth.currentUser) {
    const pushDemo = () => {
      const list = demoStore.getClients();
      onUpdate(list);
      onMeta?.({ hasMore: false, loadedCount: list.length, limit: maxLimit });
    };
    pushDemo();
    return demoStore.subscribe(pushDemo);
  }
  let legacyClients: ClientProfile[] = [];
  let userClients: ClientProfile[] = [];

  const emitMerged = () => {
    const map = new Map<string, ClientProfile>();
    for (const c of legacyClients) map.set(c.id, c);
    for (const u of userClients) {
      const existing = map.get(u.id);
      map.set(u.id, existing ? { ...existing, ...u } : u);
    }
    onUpdate(Array.from(map.values()));
  };

  const unsubLegacy = onSnapshot(
    collection(db, "clients"),
    (snapshot) => {
      legacyClients = snapshot.docs
        .map((d) => ({
          ...(d.data() as ClientProfile),
          id: d.id,
        }))
        .filter((c) => !LEGACY_SEEDED_ACCOUNT_IDS.has(c.id));
      emitMerged();
    },
    () => {
      legacyClients = [];
      emitMerged();
    }
  );

  const unsubUsers = onSnapshot(
    query(collection(db, "users"), where("role", "==", "client"), limit(maxLimit)),
    (snapshot) => {
      onMeta?.({
        hasMore: snapshot.size >= maxLimit,
        loadedCount: snapshot.size,
        limit: maxLimit,
      });
      userClients = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const meta = raw.meta as { createdAt?: { toDate?: () => Date } } | undefined;
        const rawStatus = typeof raw.status === "string" ? (raw.status as ClientProfile["status"]) : "approved";
        return {
          id: d.id,
          name: String(raw.displayName || raw.name || raw.email || "Client"),
          company: String(raw.companyName || raw.company || raw.displayName || "Client"),
          email: String(raw.email || ""),
          phone: String(raw.phone || ""),
          whatsapp: typeof raw.whatsapp === "string" && raw.whatsapp ? raw.whatsapp : undefined,
          jobTitle: typeof raw.jobTitle === "string" && raw.jobTitle ? raw.jobTitle : undefined,
          clientType:
            raw.clientType === "business"
              ? "business"
              : raw.clientType === "freelancer"
              ? "freelancer"
              : "personal",
          industry: String(raw.industry || "commercial"),
          status: rawStatus,
          used: Number(raw.monthlyShipmentUsed ?? raw.used ?? 0),
          limit: Number(raw.monthlyShipmentLimit ?? raw.limit ?? 2),
          limitEnabled: raw.limitEnabled !== false,
          country: String(raw.country || ""),
          createdAt:
            typeof raw.createdAt === "string"
              ? raw.createdAt
              : meta?.createdAt?.toDate?.()?.toISOString?.() || "",
          reviewedBy: typeof raw.reviewedBy === "string" && raw.reviewedBy ? raw.reviewedBy : undefined,
          reviewedAt: toIsoTimestamp(raw.reviewedAt) || undefined,
          rejectionReason:
            typeof raw.rejectionReason === "string" && raw.rejectionReason
              ? raw.rejectionReason
              : undefined,
          assistedUsed: Number(raw.assistedUsed ?? 0),
          assistedLimit: Number(raw.assistedLimit ?? 3),
          documents: (raw.documents as Record<string, unknown> | undefined) || undefined,
          verificationDocs: Array.isArray(raw.verificationDocs)
            ? (raw.verificationDocs as ClientProfile["verificationDocs"])
            : undefined,
        };
      });
      emitMerged();
    },
    () => {
      emitMerged();
    }
  );

  return () => {
    unsubLegacy();
    unsubUsers();
  };
}

/**
 * Real-time listener for Providers collection merged with live Firebase Auth
 * registered users whose role === "provider" — so Admin Dispatch & KYC
 * automatically see every real registered provider account by its Firebase UID.
 */
export function subscribeToProviders(
  onUpdate: (providers: ProviderProfile[]) => void,
  maxLimit = 100,
  onMeta?: (meta: SubscriptionPaginationMeta) => void
): () => void {
  if (!auth.currentUser) {
    const pushDemo = () => {
      const list = demoStore.getProviders();
      onUpdate(list);
      onMeta?.({ hasMore: false, loadedCount: list.length, limit: maxLimit });
    };
    pushDemo();
    return demoStore.subscribe(pushDemo);
  }
  let legacyProviders: ProviderProfile[] = [];
  let userProviders: ProviderProfile[] = [];

  const emitMerged = () => {
    const map = new Map<string, ProviderProfile>();
    for (const p of legacyProviders) map.set(p.id, p);
    for (const u of userProviders) {
      const existing = map.get(u.id);
      map.set(u.id, existing ? { ...existing, ...u } : u);
    }
    onUpdate(Array.from(map.values()));
  };

  const unsubLegacy = onSnapshot(
    collection(db, "providers"),
    (snapshot) => {
      legacyProviders = snapshot.docs
        .map((d) => ({
          ...(d.data() as ProviderProfile),
          id: d.id,
        }))
        .filter((p) => !LEGACY_SEEDED_ACCOUNT_IDS.has(p.id));
      emitMerged();
    },
    () => {
      legacyProviders = [];
      emitMerged();
    }
  );

  const unsubUsers = onSnapshot(
    query(collection(db, "users"), where("role", "==", "provider"), limit(maxLimit)),
    (snapshot) => {
      onMeta?.({
        hasMore: snapshot.size >= maxLimit,
        loadedCount: snapshot.size,
        limit: maxLimit,
      });
      userProviders = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const meta = raw.meta as { createdAt?: { toDate?: () => Date } } | undefined;
        const capabilities = raw.capabilities as Record<string, unknown> | undefined;
        const rawStatus =
          typeof raw.status === "string"
            ? (raw.status as ProviderProfile["status"])
            : "pending_approval";
        const rawModes: string[] =
          Array.isArray(raw.shippingModes) && raw.shippingModes.length > 0
            ? (raw.shippingModes as string[])
            : Array.isArray(raw.supportedServices) && raw.supportedServices.length > 0
            ? (raw.supportedServices as string[])
            : typeof raw.providerType === "string" && raw.providerType
            ? [raw.providerType]
            : ["sea", "air", "road"];
        const normalizedModes = rawModes
          .map((m) => String(m).toLowerCase())
          .filter(
            (m): m is "sea" | "air" | "road" | "multimodal" =>
              m === "sea" || m === "air" || m === "road" || m === "multimodal"
          );
        const category = raw.classification || raw.providerCategory;
        const normalizedClassification: ProviderProfile["classification"] =
          category === "carrier"
            ? "carrier"
            : category === "agent" || category === "booking_agent"
            ? "agent"
            : category === "nvocc"
            ? "nvocc"
            : category === "consolidator"
            ? "consolidator"
            : "freight_forwarder";
        return {
          id: d.id,
          name: String(raw.displayName || raw.name || raw.email || "Provider"),
          company: String(raw.companyName || raw.company || raw.displayName || "Service Provider"),
          email: String(raw.email || ""),
          phone: String(raw.phone || ""),
          whatsapp: typeof raw.whatsapp === "string" && raw.whatsapp ? raw.whatsapp : undefined,
          jobTitle: typeof raw.jobTitle === "string" && raw.jobTitle ? raw.jobTitle : undefined,
          classification: normalizedClassification,
          operationScopes: Array.isArray(raw.operationScopes)
            ? (raw.operationScopes as string[])
            : undefined,
          modes: normalizedModes.length > 0 ? normalizedModes : ["sea", "air", "road"],
          countries:
            Array.isArray(capabilities?.countries) &&
            capabilities.countries.length > 0
              ? (capabilities.countries as string[])
              : Array.isArray(raw.operatingCountries) &&
                raw.operatingCountries.length > 0
              ? (raw.operatingCountries as string[])
              : typeof raw.country === "string" && raw.country
              ? [raw.country]
              : ["EG"],
          docs: raw.commercialRegistrationNo
            ? `CR: ${String(raw.commercialRegistrationNo)}`
            : "",
          status: rawStatus,
          rating: Number(raw.rating ?? 4.8),
          country: String(raw.country || ""),
          createdAt:
            typeof raw.createdAt === "string"
              ? raw.createdAt
              : meta?.createdAt?.toDate?.()?.toISOString?.() || "",
          reviewedBy: typeof raw.reviewedBy === "string" && raw.reviewedBy ? raw.reviewedBy : undefined,
          reviewedAt: toIsoTimestamp(raw.reviewedAt) || undefined,
          rejectionReason:
            typeof raw.rejectionReason === "string" && raw.rejectionReason
              ? raw.rejectionReason
              : undefined,
          capabilities: capabilities || undefined,
          capabilitiesPendingApproval: Boolean(raw.capabilitiesPendingApproval),
          adminLimitedCountries: Array.isArray(raw.adminLimitedCountries)
            ? (raw.adminLimitedCountries as string[])
            : undefined,
          documents: (raw.documents as Record<string, unknown> | undefined) || undefined,
          verificationDocs: Array.isArray(raw.verificationDocs)
            ? (raw.verificationDocs as ProviderProfile["verificationDocs"])
            : undefined,
        };
      });
      emitMerged();
    },
    () => {
      emitMerged();
    }
  );

  return () => {
    unsubLegacy();
    unsubUsers();
  };
}

/**
 * Subscribe to Master Countries with local fallback
 */
export function subscribeToCountries(callback: (countries: MasterCountry[]) => void): () => void {
  try {
    const unsub = onSnapshot(
      collection(db, "countries"),
      (snapshot: QuerySnapshot<DocumentData>) => {
        if (snapshot.empty) {
          callback(DEFAULT_COUNTRIES);
        } else {
          const list = snapshot.docs.map(
            (d: QueryDocumentSnapshot<DocumentData>) => d.data() as MasterCountry
          );
          callback(list.length ? list : DEFAULT_COUNTRIES);
        }
      },
      (err: FirestoreError) => {
        console.warn("[subscribeToCountries] Firestore error, using defaults:", err);
        callback(DEFAULT_COUNTRIES);
      }
    );
    return unsub;
  } catch (err) {
    console.warn("[subscribeToCountries] Init error, using defaults:", err);
    callback(DEFAULT_COUNTRIES);
    return () => {};
  }
}

/**
 * Subscribe to Master Locations with local fallback
 */
export function subscribeToLocations(callback: (locations: MasterLocation[]) => void): () => void {
  try {
    const unsub = onSnapshot(
      collection(db, "locations"),
      (snapshot: QuerySnapshot<DocumentData>) => {
        if (snapshot.empty) {
          callback(DEFAULT_LOCATIONS);
        } else {
          const list = snapshot.docs.map(
            (d: QueryDocumentSnapshot<DocumentData>) => d.data() as MasterLocation
          );
          callback(list.length ? list : DEFAULT_LOCATIONS);
        }
      },
      (err: FirestoreError) => {
        console.warn("[subscribeToLocations] Firestore error, using defaults:", err);
        callback(DEFAULT_LOCATIONS);
      }
    );
    return unsub;
  } catch (err) {
    console.warn("[subscribeToLocations] Init error, using defaults:", err);
    callback(DEFAULT_LOCATIONS);
    return () => {};
  }
}

/**
 * Real-time listener for a provider's proactive offers (provider_offers collection).
 */
export function subscribeToProviderProactiveOffers(
  providerId: string,
  onUpdate: (offers: ProactiveOfferRecord[]) => void
): () => void {
  if (!providerId) {
    onUpdate([]);
    return () => {};
  }
  if (!auth.currentUser) {
    const pushDemo = () => onUpdate(demoStore.getProactiveOffers(providerId));
    pushDemo();
    return demoStore.subscribe(pushDemo);
  }
  const liveUid = auth.currentUser.uid;
  try {
    const q = query(
      collection(db, "provider_offers"),
      where("providerId", "==", liveUid),
      limit(50)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const list: ProactiveOfferRecord[] = [];
        snapshot.forEach((d) => {
          const raw = d.data() as Omit<ProactiveOfferRecord, "id">;
          list.push({ ...raw, id: d.id });
        });
        list.sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime()
        );
        onUpdate(list);
      },
      (err) => {
        console.warn("[subscribeToProviderProactiveOffers] Firestore error:", err);
        onUpdate([]);
      }
    );
  } catch (err) {
    console.warn("[subscribeToProviderProactiveOffers] Init error:", err);
    onUpdate([]);
    return () => {};
  }
}

/**
 * Admin real-time listener for ALL provider-initiated offers & price lists
 * from Firestore `provider_offers` collection (or `demoStore` in Demo mode).
 */
export function subscribeToAllProactiveOffers(
  onUpdate: (offers: ProactiveOfferRecord[]) => void
): () => void {
  if (!auth.currentUser) {
    const pushDemo = () => onUpdate(demoStore.getAllProactiveOffers());
    pushDemo();
    return demoStore.subscribe(pushDemo);
  }

  try {
    const q = query(collection(db, "provider_offers"), limit(150));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: ProactiveOfferRecord[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<ProactiveOfferRecord, "id">),
          id: d.id,
        }));
        list.sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime()
        );
        onUpdate(list);
      },
      (err) => {
        console.warn("[subscribeToAllProactiveOffers] Firestore error:", err);
        onUpdate([]);
      }
    );
  } catch (err) {
    console.warn("[subscribeToAllProactiveOffers] Init error:", err);
    onUpdate([]);
    return () => {};
  }
}

/**
 * One-shot cursor-paginated RFQ fetch using `orderBy("createdAt", "desc")`,
 * optional `clientUid` scope, and `startAfter(cursor)`.
 * In Demo Mode (`!auth.currentUser`), slices in-memory `demoStore.getRfqs()`.
 */
export async function fetchRfqsCursorPage(options: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  clientUid?: string;
}): Promise<CursorPageResult<RfqRecord>> {
  const safePageSize = Math.max(1, Math.min(100, Math.floor(options.pageSize ?? 20)));

  if (!auth.currentUser) {
    const all = demoStore.getRfqs();
    const filtered = options.clientUid
      ? all.filter((r) => r.client === options.clientUid)
      : all;
    return {
      items: filtered.slice(0, safePageSize),
      nextCursor: null,
      hasMore: false,
    };
  }

  const constraints: QueryConstraint[] = [];
  if (options.clientUid) {
    constraints.push(where("client", "==", options.clientUid));
  }
  constraints.push(orderBy("createdAt", "desc"));
  if (options.cursor) {
    constraints.push(startAfter(options.cursor));
  }
  constraints.push(limit(safePageSize + 1));

  const snap = await getDocs(query(collection(db, "rfqs"), ...constraints));
  const hasMore = snap.docs.length > safePageSize;
  const pageDocs = hasMore ? snap.docs.slice(0, safePageSize) : snap.docs;
  const items = pageDocs
    .map((d) => normalizeRfqDoc(d.id, d.data() as Record<string, unknown>))
    .filter((r) => (options.clientUid ? true : !LEGACY_SEEDED_RFQ_IDS.has(r.id)));
  const nextCursor =
    hasMore && pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;

  return { items, nextCursor, hasMore };
}
