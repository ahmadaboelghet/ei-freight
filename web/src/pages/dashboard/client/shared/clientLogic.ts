/**
 * @file src/pages/dashboard/client/shared/clientLogic.ts
 * @description Core Client Portal business logic aligned with the EI Freight prototype:
 *              1. Monthly non-converted request quota calculation & enforcement
 *              2. Multi-currency "Saved with EI Freight" calculation (Freight only, zero FX)
 *              3. Real client-side Packing List parser (CSV / TXT / JSON) + binary attachment handling
 *              4. Persistent resumable Drafts scoped per user
 *              5. Double-Blind safe quote visibility filter
 *              6. Real-time Firestore `/notifications` hook synced with `markNotificationsRead`
 */

import { useCallback, useEffect, useState } from "react";
import { collection, limit, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../../../../config/firebase";
import { AppUser, RfqQuote, RfqRecord } from "../../../../types/domain";
import { markNotificationsReadApi } from "../../../../services/clientBackendService";
import {
  markNotificationReadInFirestore,
  markAllNotificationsReadInFirestore,
} from "../../../../services/notificationService";
import {
  ClientHomeRequestCardModel,
  ClientLiveNotification,
  ClientStage,
  INITIAL_CLIENT_LIVE_NOTIFICATIONS,
} from "../home/clientHome.types";
import { NewRequestDraftState } from "../new-request/newRequestPopup.types";

// ─────────────────────────────────────────────────────────────────────────────
// 1. MONTHLY ALLOWANCE / QUOTA LOGIC (Prototype: 2 non-converted requests/month)
// ─────────────────────────────────────────────────────────────────────────────

export interface ClientMonthlyQuota {
  monthlyLimit: number;
  monthlyUsed: number;
  remainingRequests: number;
  isLimitReached: boolean;
  isUnlimited: boolean;
}

const CONVERTED_OR_EXCLUDED_STATUSES = new Set([
  "draft",
  "cancelled",
  "awarded",
  "selected",
  "in_progress",
  "completed",
]);

export function computeClientMonthlyQuota(
  user: AppUser | null | undefined,
  clientRfqs: RfqRecord[],
  isRealAccount: boolean
): ClientMonthlyQuota {
  // Demo mode showcase defaults to 1/2 remaining unless user submits more
  if (!isRealAccount) {
    const demoLimit =
      user?.monthlyShipmentLimit && user.monthlyShipmentLimit > 0
        ? user.monthlyShipmentLimit
        : 2;
    const nowMonth = new Date().toISOString().slice(0, 7);
    const liveDemoUsed = clientRfqs.filter((r) => {
      if (CONVERTED_OR_EXCLUDED_STATUSES.has(r.status)) return false;
      const createdMonth = (r.createdAt || "").slice(0, 7);
      return createdMonth === nowMonth;
    }).length;
    const used = Math.max(1, liveDemoUsed);
    const remaining = Math.max(0, demoLimit - used);
    return {
      monthlyLimit: demoLimit,
      monthlyUsed: used,
      remainingRequests: remaining,
      isLimitReached: remaining <= 0,
      isUnlimited: false,
    };
  }

  // Real account: check explicit unlimited flag (e.g. -1) or configured limit (default 2)
  const rawLimit = user?.monthlyShipmentLimit;
  const isUnlimited = rawLimit === -1;
  const monthlyLimit =
    typeof rawLimit === "number" && rawLimit > 0 ? rawLimit : 2;

  const nowMonth = new Date().toISOString().slice(0, 7);
  const nonConvertedThisMonth = clientRfqs.filter((r) => {
    if (CONVERTED_OR_EXCLUDED_STATUSES.has(r.status)) return false;
    const createdMonth = (r.createdAt || "").slice(0, 7);
    return createdMonth === nowMonth;
  }).length;

  const monthlyUsed = nonConvertedThisMonth;
  const remainingRequests = isUnlimited
    ? 999
    : Math.max(0, monthlyLimit - monthlyUsed);

  return {
    monthlyLimit,
    monthlyUsed,
    remainingRequests,
    isLimitReached: !isUnlimited && remainingRequests <= 0,
    isUnlimited,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. DOUBLE-BLIND SAFE QUOTE VISIBILITY FILTER
// ─────────────────────────────────────────────────────────────────────────────

const CLIENT_OFFERS_VISIBLE_STATUSES = new Set([
  "offers_sent",
  "client_declined_all",
  "selected",
  "awarded",
  "in_progress",
  "completed",
]);

/**
 * Clients MUST ONLY see quotes explicitly published by Admin (`sentToClient === true`)
 * once the RFQ has reached quotation/post-quotation status. Unreviewed provider quotes
 * in `quotes_received` are strictly hidden from clients.
 */
export function getClientVisibleQuotes(rfq?: RfqRecord | null): RfqQuote[] {
  if (!rfq || !Array.isArray(rfq.quotes) || rfq.quotes.length === 0) return [];

  const explicitlySent = rfq.quotes.filter((q) => q.sentToClient === true);
  if (explicitlySent.length > 0) {
    return explicitlySent;
  }

  // Legacy fallback: only if RFQ is already in a client-facing quotation/order status
  if (
    rfq.offersSentToClient ||
    CLIENT_OFFERS_VISIBLE_STATUSES.has(rfq.status)
  ) {
    return rfq.quotes.filter(
      (q) => q.status === "active" || q.status === "selected"
    );
  }

  return [];
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. "SAVED WITH EI FREIGHT" MULTI-CURRENCY CALCULATOR
//    Rule: Freight Price only, same quotation batch, same currency only, zero FX.
// ─────────────────────────────────────────────────────────────────────────────

export type SavingsTimeFilter = "all" | "year" | "month";

export interface ValidSavingsResult {
  byCurrency: Record<string, number>;
  formattedLabel: string | null;
  ordersCompared: number;
}

export function computeClientValidSavings(
  rfqs: RfqRecord[],
  timeFilter: SavingsTimeFilter = "all"
): ValidSavingsResult {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const byCurrency: Record<string, number> = {};
  let ordersCompared = 0;

  for (const rfq of rfqs) {
    // Only count awarded / selected / running / completed orders
    if (
      rfq.status !== "selected" &&
      rfq.status !== "awarded" &&
      rfq.status !== "in_progress" &&
      rfq.status !== "completed"
    ) {
      continue;
    }

    // Time filter check
    const dateStr = rfq.completedAt || rfq.createdAt;
    if (timeFilter !== "all" && dateStr) {
      const dt = new Date(dateStr);
      if (!Number.isNaN(dt.getTime())) {
        if (dt.getFullYear() !== currentYear) continue;
        if (timeFilter === "month" && dt.getMonth() !== currentMonth) continue;
      }
    }

    const batchQuotes = getClientVisibleQuotes(rfq);
    if (batchQuotes.length < 2) continue;

    const selected =
      batchQuotes.find((q) => q.id === rfq.selectedQuoteId) ||
      batchQuotes.find((q) => q.status === "selected") ||
      rfq.selectedQuote;

    if (!selected) continue;

    const currency = (selected.currency || "USD").toUpperCase();
    // Freight price only (exclude discharge/destination charges per prototype rule)
    const getFreightOnly = (q: RfqQuote): number => {
      if (typeof q.sellingPrice === "number" && q.sellingPrice > 0) {
        return q.sellingPrice;
      }
      if (typeof q.freightRate === "number" && q.freightRate > 0) {
        return q.freightRate;
      }
      return Math.max(0, (q.totalPrice || 0) - (q.destCharges || 0));
    };

    const selectedFreight = getFreightOnly(selected);
    const sameCurrencyPeers = batchQuotes.filter(
      (q) =>
        q.id !== selected.id &&
        (q.currency || "USD").toUpperCase() === currency
    );

    if (sameCurrencyPeers.length === 0) continue;

    const highestPeerFreight = Math.max(
      ...sameCurrencyPeers.map((q) => getFreightOnly(q))
    );

    if (highestPeerFreight > selectedFreight) {
      const saved = Math.round(highestPeerFreight - selectedFreight);
      byCurrency[currency] = (byCurrency[currency] || 0) + saved;
      ordersCompared += 1;
    }
  }

  const entries = Object.entries(byCurrency).filter(([, amt]) => amt > 0);
  const formattedLabel =
    entries.length > 0
      ? entries
          .map(([curr, amt]) => `${curr} ${amt.toLocaleString("en-US")}`)
          .join(" + ")
      : null;

  return { byCurrency, formattedLabel, ordersCompared };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. REAL PACKING LIST PARSER (CSV / TXT / JSON) + BINARY ATTACHMENT HANDLING
//    Prototype Rule: Containers & Payment Terms are NEVER auto-imported.
// ─────────────────────────────────────────────────────────────────────────────

export interface ParsedPackingListResult {
  fileName: string;
  fileSizeBytes: number;
  fileType: string;
  autoExtracted: boolean;
  extractedFieldNames: string[];
  patch: Partial<NewRequestDraftState>;
}

export async function parsePackingListFile(
  file: File
): Promise<ParsedPackingListResult> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const isTextReadable =
    ext === "csv" ||
    ext === "txt" ||
    ext === "json" ||
    file.type.startsWith("text/") ||
    file.type === "application/json";

  const base: ParsedPackingListResult = {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileType: file.type || ext.toUpperCase(),
    autoExtracted: false,
    extractedFieldNames: [],
    patch: {
      packingListFileName: file.name,
      packingListExtracted: false,
    },
  };

  if (!isTextReadable) {
    // PDF / Excel / Image: attach for operations review without fabricating fake cargo values
    return base;
  }

  try {
    const text = (await file.text()).slice(0, 120_000);
    const patch: Partial<NewRequestDraftState> = {
      packingListFileName: file.name,
      packingListExtracted: true,
    };
    const extracted: string[] = [];

    if (ext === "json" || text.trim().startsWith("{") || text.trim().startsWith("[")) {
      try {
        const parsed = JSON.parse(text);
        const obj = Array.isArray(parsed) ? parsed[0] || {} : parsed;
        const pick = (...keys: string[]) => {
          for (const k of keys) {
            const matchKey = Object.keys(obj).find(
              (ok) => ok.toLowerCase().replace(/[^a-z0-9]/g, "") === k
            );
            if (matchKey && obj[matchKey] != null && String(obj[matchKey]).trim()) {
              return String(obj[matchKey]).trim();
            }
          }
          return "";
        };

        const commodity = pick("commodity", "description", "cargo", "goods", "item", "product");
        if (commodity) { patch.commodity = commodity; extracted.push("Commodity"); }
        const hs = pick("hscode", "hs", "tariffcode");
        if (hs) { patch.hsCode = hs; extracted.push("HS Code"); }
        const weight = pick("grossweight", "weightkg", "weight", "totalweight");
        if (weight) {
          const num = weight.replace(/[^0-9.]/g, "");
          if (num) { patch.weightKg = num; extracted.push("Weight"); }
        }
        const cbm = pick("volume", "volumecbm", "cbm", "totalcbm");
        if (cbm) {
          const num = cbm.replace(/[^0-9.]/g, "");
          if (num) { patch.volumeCbm = num; extracted.push("Volume"); }
        }
        const origin = pick("origin", "originport", "pol", "portloading", "departure");
        if (origin) { patch.originLocation = origin; extracted.push("Origin"); }
        const dest = pick("destination", "destinationport", "pod", "portdischarge", "arrival");
        if (dest) { patch.destinationLocation = dest; extracted.push("Destination"); }
        const ready = pick("readydate", "cargoreadydate", "crd");
        if (ready && /^\d{4}-\d{2}-\d{2}/.test(ready)) {
          patch.cargoReadyDate = ready.slice(0, 10);
          extracted.push("Ready Date");
        }
      } catch {
        // Fall through to regex extraction below
      }
    }

    // CSV / TXT key-value & table extraction
    if (extracted.length === 0) {
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      // Check key: value or CSV header/row patterns
      const kv = (regex: RegExp): string => {
        for (const line of lines) {
          const m = line.match(regex);
          if (m && m[1]?.trim()) return m[1].trim().replace(/^["']|["']$/g, "");
        }
        return "";
      };

      const commodity = kv(/(?:commodity|description|goods|cargo|item)\s*[:=,\t]\s*([^,;\n]+)/i);
      if (commodity) { patch.commodity = commodity; extracted.push("Commodity"); }

      const hsMatch = text.match(/(?:hs\s*code|hs)\s*[:=,\t#]?\s*(\d{4}(?:\.\d{2}){1,2})/i) ||
        text.match(/\b(\d{4}\.\d{2}(?:\.\d{2})?)\b/);
      if (hsMatch?.[1]) { patch.hsCode = hsMatch[1]; extracted.push("HS Code"); }

      const weightMatch = text.match(/(?:gross\s*weight|total\s*weight|weight)\s*[:=,\t]?\s*([0-9][0-9,]*(?:\.\d+)?)\s*(?:kg|kgs)?/i);
      if (weightMatch?.[1]) {
        patch.weightKg = weightMatch[1].replace(/,/g, "");
        extracted.push("Weight");
      }

      const cbmMatch = text.match(/(?:total\s*volume|volume|cbm)\s*[:=,\t]?\s*([0-9]+(?:\.\d+)?)\s*(?:cbm|m3)?/i);
      if (cbmMatch?.[1]) {
        patch.volumeCbm = cbmMatch[1];
        extracted.push("Volume");
      }

      const origin = kv(/(?:port\s*of\s*loading|pol|origin\s*port|origin)\s*[:=,\t]\s*([^;\n]+)/i);
      if (origin) { patch.originLocation = origin; extracted.push("Origin"); }

      const dest = kv(/(?:port\s*of\s*discharge|pod|destination\s*port|destination)\s*[:=,\t]\s*([^;\n]+)/i);
      if (dest) { patch.destinationLocation = dest; extracted.push("Destination"); }

      const crdMatch = text.match(/(?:ready\s*date|crd)\s*[:=,\t]?\s*(\d{4}-\d{2}-\d{2})/i);
      if (crdMatch?.[1]) { patch.cargoReadyDate = crdMatch[1]; extracted.push("Ready Date"); }

      // CSV table fallback (header row + data row)
      if (extracted.length === 0 && lines.length >= 2 && lines[0].includes(",")) {
        const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/["']/g, ""));
        const row = lines[1].split(",").map((c) => c.trim().replace(/^["']|["']$/g, ""));
        const findCol = (pats: string[]) => {
          const idx = headers.findIndex((h) => pats.some((p) => h.includes(p)));
          return idx >= 0 ? row[idx] || "" : "";
        };
        const cDesc = findCol(["desc", "commod", "cargo", "item", "product", "goods"]);
        if (cDesc) { patch.commodity = cDesc; extracted.push("Commodity"); }
        const cHs = findCol(["hs", "tariff"]);
        if (cHs) { patch.hsCode = cHs; extracted.push("HS Code"); }
        const cW = findCol(["weight", "kg", "gross"]);
        if (cW) {
          const num = cW.replace(/[^0-9.]/g, "");
          if (num) { patch.weightKg = num; extracted.push("Weight"); }
        }
        const cVol = findCol(["cbm", "vol"]);
        if (cVol) {
          const num = cVol.replace(/[^0-9.]/g, "");
          if (num) { patch.volumeCbm = num; extracted.push("Volume"); }
        }
      }
    }

    // Detect DG / Reefer flags from text keywords
    if (/\b(dangerous|hazardous|imdg|flammable|un\s*\d{4})\b/i.test(text)) {
      patch.isDangerous = true;
      const un = text.match(/\b(UN\s*\d{4})\b/i);
      if (un?.[1]) patch.dgUnClass = un[1].toUpperCase();
      extracted.push("DG Flag");
    }
    if (/\b(refrigerated|reefer|chilled|frozen|cold\s*chain)\b/i.test(text)) {
      patch.isRefrigerated = true;
      const temp = text.match(/([+-]?\d{1,2}\s*°?\s*C(?:\s*(?:to|-)\s*[+-]?\d{1,2}\s*°?\s*C)?)/i);
      if (temp?.[1]) patch.temperatureC = temp[1];
      extracted.push("Refrigerated");
    }

    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      fileType: file.type || ext.toUpperCase(),
      autoExtracted: extracted.length > 0,
      extractedFieldNames: extracted,
      patch,
    };
  } catch {
    return base;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. PERSISTENT RESUMABLE DRAFTS (Scoped per user)
// ─────────────────────────────────────────────────────────────────────────────

export interface SavedClientDraft {
  id: string;
  savedAt: string;
  draft: NewRequestDraftState;
}

function draftStorageKey(userId?: string): string {
  return `spider_client_drafts_v2_${userId || "demo"}`;
}

export function loadClientDrafts(userId?: string): SavedClientDraft[] {
  try {
    const raw = localStorage.getItem(draftStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedClientDraft[]) : [];
  } catch {
    return [];
  }
}

export function saveClientDraft(
  draft: NewRequestDraftState,
  userId?: string,
  existingDraftId?: string
): SavedClientDraft[] {
  const list = loadClientDrafts(userId);
  const id = existingDraftId || `DRAFT-${Date.now().toString().slice(-6)}`;
  const entry: SavedClientDraft = {
    id,
    savedAt: new Date().toISOString(),
    draft,
  };
  const next = [entry, ...list.filter((d) => d.id !== id)].slice(0, 10);
  try {
    localStorage.setItem(draftStorageKey(userId), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function deleteClientDraft(
  draftId: string,
  userId?: string
): SavedClientDraft[] {
  const next = loadClientDrafts(userId).filter((d) => d.id !== draftId);
  try {
    localStorage.setItem(draftStorageKey(userId), JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function mapSavedDraftToCard(
  saved: SavedClientDraft
): ClientHomeRequestCardModel {
  const d = saved.draft;
  const mode = d.freightMode || "sea";
  const specs: string[] = [];
  if (mode === "sea" && d.shipmentSubtype === "FCL" && d.containers.length > 0) {
    specs.push(d.containers.map((c) => `${c.qty} × ${c.size}`).join(" + "));
  } else {
    if (d.weightKg) specs.push(`${d.weightKg} kg`);
    if (d.volumeCbm) specs.push(`${d.volumeCbm} CBM`);
  }

  return {
    id: saved.id,
    code: saved.id,
    reference: d.shipmentCode ? `Ref · ${d.shipmentCode}` : "Draft · Unsubmitted",
    stage: "request",
    mode: mode === "air" ? "air" : mode === "road" ? "road" : "sea",
    direction: d.operationType === "export" ? "Export" : "Import",
    subMode: d.shipmentSubtype || (d.freightMode ? undefined : "Mode pending"),
    specsLines: specs.length > 0 ? specs : ["Draft in progress"],
    cargoNameEn: d.commodity || "Draft shipment",
    cargoNameAr: d.commodity || "مسودة شحنة",
    crd: d.cargoReadyDate || "—",
    originEn: d.originLocation || d.originCountry || "Origin pending",
    originAr: d.originLocation || d.originCountry || "المنشأ غير محدد",
    destinationEn: d.destinationLocation || d.destinationCountry || "Destination pending",
    destinationAr: d.destinationLocation || d.destinationCountry || "الوجهة غير محددة",
    statusLabelEn: d.freightMode ? "Draft" : "Draft · Mode pending",
    statusLabelAr: d.freightMode ? "مسودة" : "مسودة · بانتظار الوسيلة",
    ctaLabelEn: "Continue draft",
    ctaLabelAr: "استكمال المسودة",
    offersCount: 0,
    needsAction: true,
    isDraft: true,
    savedDraft: saved,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. REAL-TIME FIRESTORE CLIENT NOTIFICATIONS HOOK
// ─────────────────────────────────────────────────────────────────────────────

function mapNotificationTypeToStage(type?: string): ClientStage {
  const t = (type || "").toLowerCase();
  if (t.includes("quote") || t.includes("quotation") || t.includes("offer_received")) {
    return "quotation";
  }
  if (t.includes("selected") || t.includes("execution") || t.includes("approved")) {
    return "active";
  }
  if (t.includes("cancel") || t.includes("complete")) {
    return "history";
  }
  return "request";
}

function formatRelativeTime(
  ts: unknown
): { en: string; ar: string } {
  let ms = 0;
  if (ts && typeof ts === "object" && "toMillis" in ts && typeof (ts as { toMillis: () => number }).toMillis === "function") {
    ms = (ts as { toMillis: () => number }).toMillis();
  } else if (typeof ts === "string") {
    ms = new Date(ts).getTime();
  }
  if (!ms || Number.isNaN(ms)) return { en: "Just now", ar: "الآن" };

  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60_000));
  if (diffMin < 2) return { en: "Just now", ar: "الآن" };
  if (diffMin < 60) return { en: `${diffMin} min ago`, ar: `منذ ${diffMin} دقيقة` };
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return { en: `${diffHr}h ago`, ar: `منذ ${diffHr} ساعة` };
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return { en: "Yesterday", ar: "أمس" };
  return { en: `${diffDay} days ago`, ar: `منذ ${diffDay} أيام` };
}

export function useClientNotifications(
  uid: string | undefined,
  isDemoMode: boolean
) {
  const [notifications, setNotifications] = useState<ClientLiveNotification[]>(
    () => (isDemoMode ? INITIAL_CLIENT_LIVE_NOTIFICATIONS : [])
  );

  useEffect(() => {
    if (isDemoMode || !uid) {
      setNotifications(isDemoMode ? INITIAL_CLIENT_LIVE_NOTIFICATIONS : []);
      return;
    }

    const q = query(
      collection(db, "notifications"),
      where("recipientUid", "==", uid),
      limit(25)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs: { item: ClientLiveNotification; sortMs: number }[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const created = d.createdAt || d.createdAtIso;
          let sortMs = 0;
          if (
            created &&
            typeof created === "object" &&
            "toMillis" in created &&
            typeof (created as { toMillis: () => number }).toMillis === "function"
          ) {
            sortMs = (created as { toMillis: () => number }).toMillis();
          } else if (typeof created === "string") {
            const parsed = new Date(created).getTime();
            sortMs = Number.isFinite(parsed) ? parsed : 0;
          }
          const rel = formatRelativeTime(created);
          docs.push({
            sortMs,
            item: {
              id: docSnap.id,
              rfqId: String(d.entityId || d.shipmentId || ""),
              stage: mapNotificationTypeToStage(String(d.type || "")),
              titleEn: String(d.title || "Update"),
              titleAr: String(d.titleAr || d.title || "تحديث"),
              bodyEn: String(d.body || d.message || ""),
              bodyAr: String(d.bodyAr || d.messageAr || d.body || ""),
              timeEn: rel.en,
              timeAr: rel.ar,
              unread: d.read !== true && d.isRead !== true,
            },
          });
        });
        docs.sort((a, b) => b.sortMs - a.sortMs);
        setNotifications(docs.map((x) => x.item));
      },
      (err) => {
        console.warn("[useClientNotifications] listener error:", err);
      }
    );

    return () => unsub();
  }, [uid, isDemoMode]);

  const markOneRead = useCallback(
    (notificationId: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, unread: false } : n))
      );
      if (!isDemoMode && uid) {
        void markNotificationReadInFirestore(notificationId);
        void markNotificationsReadApi({ notificationId }).catch(() => {});
      }
    },
    [isDemoMode, uid]
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => {
      const unreadIds = prev.filter((n) => n.unread).map((n) => n.id);
      if (!isDemoMode && uid && unreadIds.length > 0) {
        void markAllNotificationsReadInFirestore(unreadIds);
        void markNotificationsReadApi({ markAll: true }).catch(() => {});
      }
      return prev.map((n) => ({ ...n, unread: false }));
    });
  }, [isDemoMode, uid]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  return { notifications, unreadCount, markOneRead, markAllRead };
}
