/**
 * @file src/services/rfq/demoStore.ts
 * @description Isolated in-memory reactive store for Demo Persona sessions (`!auth.currentUser`).
 *              Ensures Demo Mode never issues unauthenticated reads/writes against locked
 *              production Firestore Security Rules while still supporting full interactive
 *              end-to-end simulation across Client, Provider, and Admin personas.
 */

import {
  ProactiveOfferRecord,
  RfqQuote,
  RfqRecord,
  RfqTracking,
  UserStatus,
} from "../../types/domain";
import {
  ClientProfile,
  INITIAL_CLIENTS,
  INITIAL_PROVIDERS,
  ProviderProfile,
} from "../masterData";
import { INITIAL_SEEDED_RFQS } from "./seed";
import type { PlatformNotification } from "../notificationService";

type Listener = () => void;

class InMemoryDemoStore {
  private rfqs: RfqRecord[] = structuredClone(INITIAL_SEEDED_RFQS);
  private clients: ClientProfile[] = structuredClone(INITIAL_CLIENTS);
  private providers: ProviderProfile[] = structuredClone(INITIAL_PROVIDERS);
  private proactiveOffers: ProactiveOfferRecord[] = [];
  private notifications: PlatformNotification[] = [
    {
      id: "demo-ntf-1",
      recipientUid: "provider-silkroute",
      recipientRole: "provider",
      type: "rfq_dispatched",
      entityId: "RFQ-1056",
      title: "New RFQ invitation",
      titleAr: "دعوة طلب سعر جديد",
      body: "Freight request RFQ-1056 is matched and ready for your quotation.",
      bodyAr: "طلب الشحن RFQ-1056 مطابق وجاهز لتقديم عرض السعر.",
      read: false,
      createdAtMs: Date.now() - 5 * 60_000,
    },
    {
      id: "demo-ntf-2",
      recipientUid: "role:admin",
      recipientRole: "admin",
      type: "client_rfq_submitted",
      entityId: "RFQ-1052",
      title: "New freight request submitted",
      titleAr: "تم تقديم طلب شحن جديد",
      body: "Atlas Homeware submitted RFQ-1052 for Admin review.",
      bodyAr: "قدّمت Atlas Homeware الطلب RFQ-1052 لمراجعة الإدارة.",
      read: false,
      createdAtMs: Date.now() - 15 * 60_000,
    },
  ];

  private listeners = new Set<Listener>();

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) {
      fn();
    }
  }

  getRfqs(): RfqRecord[] {
    return [...this.rfqs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getProviderRfqs(providerIds: string[]): RfqRecord[] {
    const idSet = new Set(providerIds);
    return this.getRfqs()
      .filter((r) => (r.dispatchedProviders || []).some((id) => idSet.has(id)))
      .map((r) => ({
        ...r,
        // Enforce Double-Blind even in Demo Mode: hide client identity & rival quotes
        client: "blinded",
        clientName: "Protected Client",
        clientCompany: "Client identity protected",
        adminNotes: undefined,
        quotes: (r.quotes || []).filter((q) => idSet.has(q.providerId)),
      }));
  }

  getClients(): ClientProfile[] {
    return [...this.clients];
  }

  getProviders(): ProviderProfile[] {
    return [...this.providers];
  }

  getProactiveOffers(providerId: string): ProactiveOfferRecord[] {
    return this.proactiveOffers.filter((o) => o.providerId === providerId);
  }

  getAllProactiveOffers(): ProactiveOfferRecord[] {
    return [...this.proactiveOffers].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  updateProactiveOffer(
    offerId: string,
    updater: (curr: ProactiveOfferRecord) => ProactiveOfferRecord
  ): ProactiveOfferRecord | undefined {
    let updated: ProactiveOfferRecord | undefined;
    this.proactiveOffers = this.proactiveOffers.map((o) => {
      if (o.id !== offerId) return o;
      updated = updater(o);
      return updated;
    });
    if (updated) this.emit();
    return updated;
  }

  getNotifications(recipientUids: string[]): PlatformNotification[] {
    const set = new Set(recipientUids);
    return this.notifications
      .filter((n) => set.has(n.recipientUid))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  addNotification(
    n: Omit<PlatformNotification, "id" | "read" | "createdAtMs">
  ): void {
    this.notifications = [
      {
        ...n,
        id: `demo-ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        read: false,
        createdAtMs: Date.now(),
      },
      ...this.notifications,
    ];
    this.emit();
  }

  markNotificationRead(id: string): void {
    this.notifications = this.notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    this.emit();
  }

  markNotificationsReadFor(ids: string[]): void {
    const idSet = new Set(ids);
    this.notifications = this.notifications.map((n) =>
      idSet.has(n.id) ? { ...n, read: true } : n
    );
    this.emit();
  }

  upsertRfq(record: RfqRecord): void {
    this.rfqs = [record, ...this.rfqs.filter((r) => r.id !== record.id)];
    this.emit();
  }

  updateRfq(rfqId: string, updater: (curr: RfqRecord) => RfqRecord): RfqRecord | undefined {
    let updated: RfqRecord | undefined;
    this.rfqs = this.rfqs.map((r) => {
      if (r.id !== rfqId) return r;
      updated = updater(r);
      return updated;
    });
    if (updated) this.emit();
    return updated;
  }

  upsertQuote(rfqId: string, quote: RfqQuote): void {
    this.updateRfq(rfqId, (r) => ({
      ...r,
      stage: "offer",
      status: "quotes_received",
      quotes: [...(r.quotes || []).filter((q) => q.id !== quote.id), quote],
    }));
  }

  withdrawQuote(rfqId: string, quoteId: string): void {
    this.updateRfq(rfqId, (r) => ({
      ...r,
      quotes: (r.quotes || []).map((q) =>
        q.id === quoteId ? { ...q, status: "withdrawn", sentToClient: false } : q
      ),
    }));
  }

  updateTracking(rfqId: string, tracking: RfqTracking): void {
    this.updateRfq(rfqId, (r) => ({ ...r, tracking }));
  }

  addProactiveOffer(offer: Omit<ProactiveOfferRecord, "id">): string {
    const id = `demo-po-${Date.now()}`;
    this.proactiveOffers = [{ ...offer, id }, ...this.proactiveOffers];
    this.emit();
    return id;
  }

  withdrawProactiveOffer(offerId: string): void {
    this.proactiveOffers = this.proactiveOffers.map((o) =>
      o.id === offerId ? { ...o, status: "withdrawn" } : o
    );
    this.emit();
  }

  updateKycStatus(
    collectionName: "clients" | "providers",
    accountId: string,
    newStatus: UserStatus
  ): void {
    if (collectionName === "clients") {
      this.clients = this.clients.map((c) =>
        c.id === accountId ? { ...c, status: newStatus } : c
      );
    } else {
      this.providers = this.providers.map((p) =>
        p.id === accountId ? { ...p, status: newStatus } : p
      );
    }
    this.emit();
  }

  updateClient(
    clientId: string,
    updater: (curr: ClientProfile) => ClientProfile
  ): void {
    this.clients = this.clients.map((c) =>
      c.id === clientId ? updater(c) : c
    );
    this.emit();
  }

  updateProvider(
    providerId: string,
    updater: (curr: ProviderProfile) => ProviderProfile
  ): void {
    this.providers = this.providers.map((p) =>
      p.id === providerId ? updater(p) : p
    );
    this.emit();
  }
}

export const demoStore = new InMemoryDemoStore();
