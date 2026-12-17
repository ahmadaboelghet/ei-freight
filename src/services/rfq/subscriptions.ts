/**
 * @file src/services/rfq/subscriptions.ts
 * @description Real-time Firestore onSnapshot listeners for RFQs, Clients,
 *              Providers, Countries, and Locations in the EI Freight Platform.
 */

import {
  collection,
  collectionGroup,
  onSnapshot,
  query,
  where,
  limit,
} from "firebase/firestore";
import { auth, db } from "../../config/firebase";
import { RfqRecord, RfqQuote, ProactiveOfferRecord } from "../../types/domain";
import { seedFirestoreIfEmpty, INITIAL_SEEDED_RFQS } from "./seed";
import { demoStore } from "./demoStore";
import {
  ClientProfile,
  ProviderProfile,
  MasterCountry,
  MasterLocation,
  INITIAL_CLIENTS,
  INITIAL_PROVIDERS,
  DEFAULT_COUNTRIES,
  DEFAULT_LOCATIONS,
} from "../masterData";

/**
 * Real-time listener for RFQ documents.
 * When `clientUid` is passed, queries ONLY that client's RFQs (fast indexed read,
 * zero seeding overhead, and returns `[]` cleanly for brand-new accounts).
 */
export function subscribeToRfqs(
  onUpdate: (rfqs: RfqRecord[]) => void,
  onError?: (err: Error) => void,
  clientUid?: string
): () => void {
  // Unauthenticated Demo Persona session: use isolated in-memory demoStore (zero Firestore reads)
  if (!auth.currentUser) {
    const pushDemo = () => {
      const all = demoStore.getRfqs();
      onUpdate(clientUid ? all.filter((r) => r.client === clientUid) : all);
    };
    pushDemo();
    return demoStore.subscribe(pushDemo);
  }

  if (clientUid) {
    const q = query(
      collection(db, "rfqs"),
      where("client", "==", clientUid),
      limit(50)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const data: RfqRecord[] = [];
        snapshot.forEach((d) => {
          data.push(d.data() as RfqRecord);
        });
        data.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        onUpdate(data);
      },
      (err) => {
        console.warn("[EI Freight Firestore] client subscribeToRfqs error:", err);
        if (onError) onError(err);
        onUpdate([]);
      }
    );
  }

  // Authenticated Admin / Operations session: merge `/rfqs` with `/rfqs/{id}/quotes` subcollection
  // so Admin sees full unblinded carrier quotes while `/rfqs.quotes` holds only blinded client offers.
  seedFirestoreIfEmpty();

  let baseRfqs: RfqRecord[] = [];
  const subQuotesByRfq = new Map<string, RfqQuote[]>();

  const emitAdmin = () => {
    const merged = baseRfqs.map((r) => {
      const sub = subQuotesByRfq.get(r.id);
      if (!sub || sub.length === 0) return r;
      const byId = new Map<string, RfqQuote>();
      for (const q of r.quotes || []) byId.set(q.id, q);
      for (const sq of sub) byId.set(sq.id, sq);
      return { ...r, quotes: Array.from(byId.values()) };
    });
    merged.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    onUpdate(merged);
  };

  const unsubRfqs = onSnapshot(
    collection(db, "rfqs"),
    (snapshot) => {
      baseRfqs = snapshot.empty
        ? INITIAL_SEEDED_RFQS
        : snapshot.docs.map((d) => d.data() as RfqRecord);
      emitAdmin();
    },
    (err) => {
      console.warn("[EI Freight Firestore] subscribeToRfqs offline/fallback:", err);
      if (onError) onError(err);
      onUpdate(INITIAL_SEEDED_RFQS);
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
    () => {
      // Non-fatal if collectionGroup index is still building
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
  onError?: (err: Error) => void
): () => void {
  const uniqueIds = Array.from(new Set(providerIds.filter(Boolean))).slice(0, 10);
  if (uniqueIds.length === 0) {
    onUpdate([]);
    return () => {};
  }

  if (!auth.currentUser) {
    const pushDemo = () => onUpdate(demoStore.getProviderRfqs(uniqueIds));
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
    limit(50)
  );

  const unsubProj = onSnapshot(
    qRfq,
    (snapshot) => {
      blindRfqs = snapshot.docs.map((d) => ({
        ...(d.data() as RfqRecord),
        client: "blinded",
        clientName: "Protected Client",
        clientCompany: "Client identity protected",
        quotes: [],
      }));
      emitProvider();
    },
    (err) => {
      console.warn("[EI Freight Firestore] subscribeToProviderRfqs error:", err);
      if (onError) onError(err);
      onUpdate([]);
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
  onUpdate: (clients: ClientProfile[]) => void
): () => void {
  if (!auth.currentUser) {
    const pushDemo = () => onUpdate(demoStore.getClients());
    pushDemo();
    return demoStore.subscribe(pushDemo);
  }
  let legacyClients: ClientProfile[] = [];
  let userClients: ClientProfile[] = [];

  const emitMerged = () => {
    const map = new Map<string, ClientProfile>();
    const base = legacyClients.length > 0 ? legacyClients : INITIAL_CLIENTS;
    for (const c of base) map.set(c.id, c);
    for (const u of userClients) {
      const existing = map.get(u.id);
      map.set(u.id, existing ? { ...existing, ...u } : u);
    }
    onUpdate(Array.from(map.values()));
  };

  const unsubLegacy = onSnapshot(
    collection(db, "clients"),
    (snapshot) => {
      legacyClients = snapshot.empty
        ? INITIAL_CLIENTS
        : snapshot.docs.map((d) => ({ ...(d.data() as ClientProfile), id: d.id }));
      emitMerged();
    },
    () => {
      legacyClients = INITIAL_CLIENTS;
      emitMerged();
    }
  );

  const unsubUsers = onSnapshot(
    query(collection(db, "users"), where("role", "==", "client"), limit(100)),
    (snapshot) => {
      userClients = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, any>;
        return {
          id: d.id,
          name: raw.displayName || raw.name || raw.email || "Client",
          company: raw.companyName || raw.company || raw.displayName || "Client",
          email: raw.email || "",
          phone: raw.phone || "",
          clientType: raw.clientType === "business" ? "business" : "personal",
          industry: raw.industry || "commercial",
          status: raw.status || "approved",
          used: Number(raw.monthlyShipmentUsed ?? raw.used ?? 0),
          limit: Number(raw.monthlyShipmentLimit ?? raw.limit ?? 2),
          limitEnabled: raw.limitEnabled !== false,
          country: raw.country || "",
          createdAt:
            typeof raw.createdAt === "string"
              ? raw.createdAt
              : raw.meta?.createdAt?.toDate?.()?.toISOString?.() || "",
          assistedUsed: Number(raw.assistedUsed ?? 0),
          assistedLimit: Number(raw.assistedLimit ?? 3),
          documents: raw.documents || undefined,
          verificationDocs: Array.isArray(raw.verificationDocs)
            ? raw.verificationDocs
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
  onUpdate: (providers: ProviderProfile[]) => void
): () => void {
  if (!auth.currentUser) {
    const pushDemo = () => onUpdate(demoStore.getProviders());
    pushDemo();
    return demoStore.subscribe(pushDemo);
  }
  let legacyProviders: ProviderProfile[] = [];
  let userProviders: ProviderProfile[] = [];

  const emitMerged = () => {
    const map = new Map<string, ProviderProfile>();
    const base = legacyProviders.length > 0 ? legacyProviders : INITIAL_PROVIDERS;
    for (const p of base) map.set(p.id, p);
    for (const u of userProviders) {
      const existing = map.get(u.id);
      map.set(u.id, existing ? { ...existing, ...u } : u);
    }
    // Put real registered Firebase accounts first so Admin sees them immediately
    const merged = Array.from(map.values()).sort((a, b) => {
      const aSeeded = a.id.startsWith("provider-") ? 1 : 0;
      const bSeeded = b.id.startsWith("provider-") ? 1 : 0;
      return aSeeded - bSeeded;
    });
    onUpdate(merged);
  };

  const unsubLegacy = onSnapshot(
    collection(db, "providers"),
    (snapshot) => {
      legacyProviders = snapshot.empty
        ? INITIAL_PROVIDERS
        : snapshot.docs.map((d) => ({ ...(d.data() as ProviderProfile), id: d.id }));
      emitMerged();
    },
    () => {
      legacyProviders = INITIAL_PROVIDERS;
      emitMerged();
    }
  );

  const unsubUsers = onSnapshot(
    query(collection(db, "users"), where("role", "==", "provider"), limit(100)),
    (snapshot) => {
      userProviders = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, any>;
        const rawModes: string[] = Array.isArray(raw.supportedServices)
          ? raw.supportedServices
          : raw.providerType
          ? [raw.providerType]
          : ["sea", "air", "road"];
        const normalizedModes = rawModes
          .map((m) => String(m).toLowerCase())
          .filter(
            (m): m is "sea" | "air" | "road" | "multimodal" =>
              m === "sea" || m === "air" || m === "road" || m === "multimodal"
          );
        return {
          id: d.id,
          name: raw.displayName || raw.name || raw.email || "Provider",
          company: raw.companyName || raw.company || raw.displayName || "Service Provider",
          email: raw.email || "",
          phone: raw.phone || "",
          classification:
            raw.classification === "carrier" ||
            raw.classification === "agent" ||
            raw.classification === "nvocc" ||
            raw.classification === "consolidator"
              ? raw.classification
              : raw.providerCategory === "nvocc"
              ? "nvocc"
              : "freight_forwarder",
          modes: normalizedModes.length > 0 ? normalizedModes : ["sea", "air", "road"],
          countries:
            Array.isArray(raw.capabilities?.countries) &&
            raw.capabilities.countries.length > 0
              ? raw.capabilities.countries
              : Array.isArray(raw.operatingCountries) &&
                raw.operatingCountries.length > 0
              ? raw.operatingCountries
              : raw.country
              ? [raw.country]
              : ["EG"],
          docs: raw.commercialRegistrationNo
            ? `CR: ${raw.commercialRegistrationNo}`
            : "Verified via registration",
          status: raw.status || "pending_approval",
          rating: Number(raw.rating ?? 4.8),
          country: raw.country || "",
          createdAt:
            typeof raw.createdAt === "string"
              ? raw.createdAt
              : raw.meta?.createdAt?.toDate?.()?.toISOString?.() || "",
          capabilities: raw.capabilities || undefined,
          capabilitiesPendingApproval: Boolean(raw.capabilitiesPendingApproval),
          adminLimitedCountries: Array.isArray(raw.adminLimitedCountries)
            ? raw.adminLimitedCountries
            : undefined,
          documents: raw.documents || undefined,
          verificationDocs: Array.isArray(raw.verificationDocs)
            ? raw.verificationDocs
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
      (snapshot: any) => {
        if (snapshot.empty) {
          callback(DEFAULT_COUNTRIES);
        } else {
          const list = snapshot.docs.map((d: any) => d.data() as MasterCountry);
          callback(list.length ? list : DEFAULT_COUNTRIES);
        }
      },
      (err: any) => {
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
      (snapshot: any) => {
        if (snapshot.empty) {
          callback(DEFAULT_LOCATIONS);
        } else {
          const list = snapshot.docs.map((d: any) => d.data() as MasterLocation);
          callback(list.length ? list : DEFAULT_LOCATIONS);
        }
      },
      (err: any) => {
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
