/**
 * @file src/pages/dashboard/ProviderDashboard.tsx
 * @description Master Carrier (Service Provider) Dashboard Orchestrator:
 *              - 5 Core Tabs:
 *                1. Opportunity desk (فرص التسعير)
 *                2. Analytics / Performance (الإحصائيات / الأداء)
 *                3. Matched RFQs (الطلبات المطابقة)
 *                4. My quotations (عروض الأسعار)
 *                5. Company profile / Capabilities (ملف الشركة)
 *              - Full-screen Figma Glass RFQ Detail + Offer Composer · Final Call
 *                (URL-driven via ?tab=rfq-detail&rfqId=...)
 *              - Real-time Firestore sync & full multi-currency quote submission
 */

import React, { Suspense, lazy, useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  subscribeToProviderRfqs,
  subscribeToProviderProactiveOffers,
} from "../../services/rfq/subscriptions";
import {
  submitCarrierQuote,
  withdrawCarrierQuote,
  updateShipmentTracking,
  withdrawProactiveOffer,
} from "../../services/rfq/mutations";
import {
  RfqRecord,
  RfqQuote,
  RfqTracking,
  ProactiveOfferRecord,
} from "../../types/domain";
import {
  ProviderMatchedRfq,
  ProviderQuoteDetail,
  ProviderRfqContainerSpec,
} from "./provider/types";
import type { ProactiveOfferType } from "./provider/ProviderInitiateOfferView";

const ProviderOpportunitiesTab = lazy(() =>
  import("./provider/ProviderOpportunitiesTab").then((m) => ({
    default: m.ProviderOpportunitiesTab,
  }))
);
const ProviderAnalyticsTab = lazy(() =>
  import("./provider/ProviderAnalyticsTab").then((m) => ({
    default: m.ProviderAnalyticsTab,
  }))
);
const ProviderMatchedRfqsTab = lazy(() =>
  import("./provider/ProviderMatchedRfqsTab").then((m) => ({
    default: m.ProviderMatchedRfqsTab,
  }))
);
const ProviderQuotationsTab = lazy(() =>
  import("./provider/ProviderQuotationsTab").then((m) => ({
    default: m.ProviderQuotationsTab,
  }))
);
const ProviderCapabilitiesTab = lazy(() =>
  import("./provider/ProviderCapabilitiesTab").then((m) => ({
    default: m.ProviderCapabilitiesTab,
  }))
);
const ProviderRfqDetailOfferComposer = lazy(() =>
  import("./provider/ProviderRfqDetailOfferComposer").then((m) => ({
    default: m.ProviderRfqDetailOfferComposer,
  }))
);
const ProviderInitiateOfferView = lazy(() =>
  import("./provider/ProviderInitiateOfferView").then((m) => ({
    default: m.ProviderInitiateOfferView,
  }))
);

function ProviderViewFallback() {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-[32px] py-10 flex flex-col gap-4 animate-pulse">
      <div className="h-9 w-56 rounded-xl bg-white/60" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 h-64 rounded-2xl bg-white/55 border border-white/80" />
        <div className="h-64 rounded-2xl bg-[#061529]/25" />
      </div>
    </div>
  );
}

function extractContainerSpecs(r: RfqRecord): ProviderRfqContainerSpec[] | undefined {
  const fclRows = r.shipment?.specific?.containers;
  if (fclRows && fclRows.length > 0) {
    return fclRows.map((row, idx) => ({
      id: row.containerLineId || `ctr-${idx}`,
      label: row.type === "Other" ? row.otherType || "Container" : row.type,
      quantity: Math.max(1, Number(row.quantity) || 1),
    }));
  }
  return undefined;
}

export function ProviderDashboard() {
  const { user, firebaseUser } = useAuth();
  const { t, isArabic } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get("tab") || "opportunities";
  const currentTab = rawTab === "dashboard" ? "opportunities" : rawTab;
  const activeRfqIdParam = searchParams.get("rfqId");

  const [rawRfqs, setRawRfqs] = useState<RfqRecord[]>([]);
  const [proactiveOffers, setProactiveOffers] = useState<ProactiveOfferRecord[]>([]);
  const [rfqLimit, setRfqLimit] = useState(50);
  const [hasMoreRfqs, setHasMoreRfqs] = useState(false);
  const [loadingMoreRfqs, setLoadingMoreRfqs] = useState(false);

  const isRealAccount = Boolean(firebaseUser);
  const providerCompany = isRealAccount
    ? user?.companyName || user?.displayName || "Service Provider"
    : user?.companyName || "SilkRoute Forwarding";
  const isSilkRoute =
    !isRealAccount && providerCompany.toLowerCase().includes("silkroute");
  const isBlueWave =
    !isRealAccount && providerCompany.toLowerCase().includes("bluewave");
  const currentProviderId =
    firebaseUser?.uid ||
    user?.uid ||
    (isSilkRoute ? "provider-silkroute" : "provider-bluewave");

  const providerQueryIds = useMemo(() => {
    // Live Firebase Auth user: strictly their own UID (never mix demo IDs into Firestore queries)
    if (firebaseUser?.uid) {
      return [firebaseUser.uid];
    }
    const ids = [currentProviderId];
    if (isSilkRoute) ids.push("provider-silkroute");
    if (isBlueWave) ids.push("provider-bluewave");
    return Array.from(new Set(ids.filter(Boolean)));
  }, [firebaseUser?.uid, currentProviderId, isSilkRoute, isBlueWave]);

  // Subscribe ONLY to RFQs dispatched to this provider (indexed Firestore query, zero full-collection scan)
  useEffect(() => {
    const unsub = subscribeToProviderRfqs(
      providerQueryIds,
      (data) => {
        setRawRfqs(data);
        setLoadingMoreRfqs(false);
      },
      undefined,
      rfqLimit,
      (meta) => setHasMoreRfqs(meta.hasMore)
    );
    return () => unsub();
  }, [providerQueryIds, rfqLimit]);

  // Subscribe to real-time Proactive Offers submitted by this provider
  useEffect(() => {
    const unsub = subscribeToProviderProactiveOffers(
      currentProviderId,
      (data) => {
        setProactiveOffers(data);
      }
    );
    return () => unsub();
  }, [currentProviderId]);

  // Transform raw Firestore RFQs into ProviderMatchedRfq items
  // Business rule: Providers ONLY see RFQs dispatched to them after Admin Review
  // (never un-dispatched drafts or admin_review client requests).
  const matchedRfqs: ProviderMatchedRfq[] = useMemo(() => {
    const hiddenPreDispatchStatuses = new Set([
      "draft",
      "submitted",
      "admin_review",
      "clarification_required",
      "cancelled",
    ]);

    return rawRfqs
      .filter((r) => {
        if (
          r.stage === "request" ||
          hiddenPreDispatchStatuses.has(r.status)
        ) {
          return false;
        }
        const dispatched = r.dispatchedProviders || [];
        const hasOwnQuote = (r.quotes || []).some(
          (q) =>
            q.providerId === currentProviderId ||
            (isSilkRoute && q.providerId === "provider-silkroute") ||
            (isBlueWave && q.providerId === "provider-bluewave")
        );
        const isDispatchedToMe =
          dispatched.includes(currentProviderId) ||
          (isSilkRoute && dispatched.includes("provider-silkroute")) ||
          (isBlueWave && dispatched.includes("provider-bluewave"));

        return isDispatchedToMe || hasOwnQuote;
      })
      .map((r) => {
        const providerQuotes = (r.quotes || []).filter(
          (q) =>
            q.status !== "withdrawn" &&
            (isRealAccount
              ? q.providerId === currentProviderId
              : q.providerId === currentProviderId ||
                q.providerCompany.toLowerCase() === providerCompany.toLowerCase() ||
                (isSilkRoute && q.providerId === "provider-silkroute") ||
                (isBlueWave && q.providerId === "provider-bluewave"))
        );

        const existingQuote =
          providerQuotes.find((q) => q.status === "selected") ||
          providerQuotes[0];
        const mapQuote = (q: RfqQuote): ProviderQuoteDetail => ({
          id: q.id,
          freightRate: q.freightRate,
          originCharges: q.originCharges,
          destCharges: q.destCharges,
          totalPrice: q.totalPrice,
          currency: q.currency,
          transitDays: q.transitDays,
          routingType: q.routingType,
          serviceType: q.serviceType,
          shippingLine: q.shippingLine,
          departurePort: q.departurePort,
          arrivalPort: q.arrivalPort,
          vesselName: q.vesselName,
          etd: q.etd,
          freeTimeDays: q.freeTimeDays,
          dischargeTotalsByCurrency: q.dischargeTotalsByCurrency,
          additionalCharges: q.additionalCharges?.map((c, idx) => ({
            id: `ac-${idx}`,
            ...c,
          })),
          validUntil: q.validUntil,
          carrierNotes: q.carrierNotes,
          submittedAt: q.submittedAt,
          status:
            r.selectedQuoteId === q.id
              ? "selected"
              : q.status,
          offerVersion: q.offerVersion,
          submittedAgainstVersion: q.submittedAgainstVersion,
          reconfirmedVersion: q.reconfirmedVersion,
          reconfirmedAt: q.reconfirmedAt,
          revisionStatus: q.revisionStatus,
          history: q.history,
        });

        const modeLabel =
          r.mode === "sea"
            ? t("⚓ Ocean Freight", "⚓ بحري")
            : r.mode === "air"
            ? t("✈ Air Freight", "✈ جوي")
            : t("🚛 Land Freight", "🚛 بري");

        const modeIcon =
          r.mode === "sea"
            ? "🚢"
            : r.mode === "air"
            ? "✈️"
            : r.mode === "road"
            ? "🚛"
            : "⇄";

        const common = r.shipment?.common;
        const specific = r.shipment?.specific;
        const routingPrefLabel =
          common?.routingPreference === "direct"
            ? t("Direct only", "مباشر فقط")
            : common?.routingPreference === "transit"
            ? t("Transit accepted", "ترانزيت")
            : t("Direct or transit", "مباشر أو ترانزيت");
        const servicePrefLabel =
          specific?.fclServicePreference === "liner"
            ? t("Liner only", "خط ملاحي فقط")
            : specific?.fclServicePreference === "nvocc"
            ? "NVOCC"
            : t("Liner or NVOCC", "خط ملاحي أو NVOCC");
        const docs = (r.shipment?.attachments || []).map((att) => ({
          name: att.name,
          sizeLabel:
            att.size >= 1024 * 1024
              ? `${(att.size / (1024 * 1024)).toFixed(1)} MB`
              : `${Math.max(1, Math.round(att.size / 1024))} KB`,
          url: att.storageReference,
        }));

        const fcEndsAt = r.finalCall?.endsAt || r.finalCall?.finalCallEndsAt;
        const msRemaining = fcEndsAt
          ? new Date(fcEndsAt).getTime() - Date.now()
          : null;
        const isFcClosed =
          r.finalCall?.status === "closed" ||
          (msRemaining !== null && msRemaining <= 0) ||
          r.stage === "history" ||
          r.status === "completed" ||
          r.status === "expired";
        const computedDeadlineDays =
          msRemaining !== null
            ? Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)))
            : isFcClosed
            ? 0
            : 2;

        // Build anonymized best-offer summary for Final Call strictly from admin visibleFields
        const activeQuotesAll = (r.quotes || []).filter(
          (q) => q.status !== "withdrawn" && q.providerId !== "internal"
        );
        const lowestQuote =
          activeQuotesAll.length > 0
            ? [...activeQuotesAll].sort((a, b) => a.totalPrice - b.totalPrice)[0]
            : undefined;
        let bestOfferSummary: string | undefined;
        if (r.finalCall?.active && lowestQuote) {
          const vf = r.finalCall.visibleFields || ["price", "transit"];
          const parts: string[] = [];
          if (vf.some((f) => f.toLowerCase().includes("price") || f.toLowerCase().includes("rate"))) {
            parts.push(
              `${lowestQuote.currency || "USD"} ${lowestQuote.totalPrice.toLocaleString()}`
            );
          }
          if (vf.some((f) => f.toLowerCase().includes("transit"))) {
            parts.push(
              t(
                `Transit ${lowestQuote.transitDays} days`,
                `مدة النقل ${lowestQuote.transitDays} يومًا`
              )
            );
          }
          if (
            vf.some((f) => f.toLowerCase().includes("line") || f.toLowerCase().includes("carrier")) &&
            lowestQuote.shippingLine
          ) {
            parts.push(lowestQuote.shippingLine);
          }
          if (parts.length > 0) {
            bestOfferSummary = parts.join(" · ");
          }
        }

        const fcLockLabel = fcEndsAt
          ? t(
              `Final Call — pricing locks ${new Date(fcEndsAt).toLocaleString("en-GB", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}`,
              `الجولة النهائية — يُغلق التسعير ${new Date(fcEndsAt).toLocaleString("ar-EG", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}`
            )
          : undefined;

        return {
          id: r.id,
          mode: r.mode,
          modeLabel,
          modeIcon,
          shipmentType: r.shipmentType || specific?.shipmentType?.toUpperCase() || "FCL",
          operationType:
            common?.operationType === "export" ? "export" : "import",
          route: r.route || `${r.origin} ➔ ${r.destination}`,
          origin: r.origin,
          originCode: r.originCode,
          destination: r.destination,
          destinationCode: r.destinationCode,
          deliveryType:
            common?.deliveryType === "address" ? "address" : "arrival",
          incoterm: common?.incoterm || r.incoterm || "FOB",
          cargo: r.cargo,
          hsCode: common?.hsCode,
          weight: r.weight,
          weightKg: r.weightKg,
          overweight: specific?.overweightStatus === "overweight",
          dangerousGoods: specific?.dangerousGoods === "yes",
          temperatureControl:
            specific?.refrigeratedCargo === "yes"
              ? specific.requiredTemperature || t("Required", "مطلوب")
              : t("Not required", "غير مطلوب"),
          cargoReadyDate: common?.ready || r.ready,
          createdAt: r.createdAt,
          containerType: r.containerType,
          containerSpecs: extractContainerSpecs(r),
          routingPreference: routingPrefLabel,
          servicePreference: servicePrefLabel,
          documents: docs.length > 0 ? docs : undefined,
          deadlineDays: computedDeadlineDays,
          stage: r.stage,
          status: r.status,
          finalCallClosed: isFcClosed,
          finalCallLockLabel: fcLockLabel,
          finalCall: r.finalCall
            ? {
                active: r.finalCall.active,
                status: isFcClosed ? "closed" : r.finalCall.status || "active",
                endsAt: fcEndsAt,
                visibleFields: r.finalCall.visibleFields,
                note: r.finalCall.note,
                bestOfferSummary,
              }
            : undefined,
          bestAvailableRate: r.bestAvailableRate,
          versionNumber: r.versionNumber,
          amendment: r.amendment,
          tracking: r.tracking,
          hasSubmitted: providerQuotes.length > 0,
          mySubmittedPrice: existingQuote?.totalPrice,
          quote: existingQuote ? mapQuote(existingQuote) : undefined,
          myQuotes: providerQuotes.map(mapQuote),
        };
      });
  }, [rawRfqs, providerCompany, currentProviderId, isRealAccount, isSilkRoute, isBlueWave, t]);

  // Showcase fallback items ONLY for Demo Mode (!firebaseUser) when no RFQs exist
  const displayRfqs: ProviderMatchedRfq[] = useMemo(() => {
    if (firebaseUser || matchedRfqs.length > 0) return matchedRfqs;
    return [
      {
        id: "RFQ-1056",
        mode: "sea",
        modeLabel: t("⚓ Ocean Freight", "⚓ بحري"),
        modeIcon: "🚢",
        shipmentType: "FCL",
        operationType: "import",
        route: isArabic
          ? "ميناء شنغهاي، الصين ← ميناء الإسكندرية، مصر"
          : "Shanghai Port, China ➔ Alexandria Port, Egypt",
        origin: isArabic ? "ميناء شنغهاي" : "Shanghai Port",
        originCountry: isArabic ? "الصين" : "China",
        alsoAcceptedOrigins: [isArabic ? "ميناء نينغبو" : "Ningbo Port"],
        destination: isArabic ? "ميناء الإسكندرية" : "Alexandria Port",
        destinationCountry: isArabic ? "مصر" : "Egypt",
        deliveryType: "arrival",
        incoterm: "FOB",
        cargo: isArabic ? "مكونات أثاث" : "Furniture components",
        hsCode: "9403.60",
        weight: "18,400 kg",
        weightKg: 18400,
        overweight: false,
        dangerousGoods: false,
        temperatureControl: t("Not required", "غير مطلوب"),
        cargoReadyDate: t("28 Oct 2026", "28 أكتوبر 2026"),
        containerType: "2 × 40' HC · 1 × 20' GP",
        containerSpecs: [
          { id: "ctr-40hc", label: "40' HC", quantity: 2 },
          { id: "ctr-20gp", label: "20' GP", quantity: 1 },
        ],
        routingPreference: t("Direct or transit", "مباشر أو ترانزيت"),
        servicePreference: t("Liner or NVOCC", "خط ملاحي أو NVOCC"),
        documents: [{ name: "Packing list.pdf", sizeLabel: "240 KB" }],
        deadlineDays: 2,
        hasSubmitted: false,
      },
      {
        id: "RFQ-1048",
        mode: "sea",
        modeLabel: t("⚓ Ocean Freight", "⚓ بحري"),
        modeIcon: "🚢",
        shipmentType: "FCL",
        operationType: "import",
        route: isArabic
          ? "ميناء شنغهاي، الصين ← ميناء الإسكندرية، مصر"
          : "Shanghai Port, China ➔ Alexandria Port, Egypt",
        origin: isArabic ? "ميناء شنغهاي" : "Shanghai Port",
        originCountry: isArabic ? "الصين" : "China",
        destination: isArabic ? "ميناء الإسكندرية" : "Alexandria Port",
        destinationCountry: isArabic ? "مصر" : "Egypt",
        deliveryType: "arrival",
        incoterm: "FOB",
        cargo: isArabic ? "مكونات أثاث" : "Furniture components",
        hsCode: "9403.60",
        weight: "8,400 kg",
        weightKg: 8400,
        containerType: "1 × 40' HC",
        containerSpecs: [{ id: "ctr-40hc", label: "40' HC", quantity: 1 }],
        deadlineDays: 2,
        hasSubmitted: true,
        mySubmittedPrice: 1980,
        versionNumber: 2,
        amendment: {
          publishedAtEn: "2026-12-16 · 14:22 UTC",
          publishedAtAr: "16 ديسمبر 2026 · 14:22 UTC",
          changedFields: [
            {
              fieldEn: "Destination Port",
              fieldAr: "ميناء الوصول",
              previousEn: "Alexandria (EGALY)",
              previousAr: "الإسكندرية (EGALY)",
              updatedEn: "Port Said West (EGPSD)",
              updatedAr: "غرب بورسعيد (EGPSD)",
              type: "modified",
            },
            {
              fieldEn: "Target Delivery Date",
              fieldAr: "تاريخ التسليم المستهدف",
              previousEn: "2026-11-18",
              previousAr: "2026-11-18",
              updatedEn: "2026-11-26",
              updatedAr: "2026-11-26",
              type: "modified",
            },
            {
              fieldEn: "Container Quantity",
              fieldAr: "عدد الحاويات",
              previousEn: "1 × 40' HC",
              previousAr: "1 × 40' HC",
              updatedEn: "2 × 40' HC",
              updatedAr: "2 × 40' HC",
              type: "modified",
            },
            {
              fieldEn: "Special Handling Notes",
              fieldAr: "ملاحظات المناولة الخاصة",
              previousEn: "Not provided",
              previousAr: "غير متوفر",
              updatedEn: "Palletized cargo · Top stowage",
              updatedAr: "بضائع على طبالي · تستيف علوي",
              type: "added",
            },
          ],
        },
        quote: {
          id: "q-demo-1048",
          freightRate: 1650,
          originCharges: 170,
          destCharges: 160,
          totalPrice: 1980,
          currency: "USD",
          transitDays: 18,
          routingType: "transit",
          serviceType: "liner",
          shippingLine: "MSC",
          departurePort: "Jebel Ali",
          arrivalPort: "Alexandria",
          validUntil: "2026-11-10",
          carrierNotes: "Direct transit via Damietta hub.",
          status: "active",
          offerVersion: 1,
          submittedAgainstVersion: 1,
          revisionStatus: "pending_reconfirmation",
        },
      },
    ];
  }, [firebaseUser, matchedRfqs, isArabic, t]);

  const activeComposerRfq = useMemo(() => {
    if (currentTab !== "rfq-detail" && !activeRfqIdParam) return null;
    if (activeRfqIdParam) {
      return (
        displayRfqs.find((r) => r.id === activeRfqIdParam) || displayRfqs[0]
      );
    }
    return displayRfqs[0] || null;
  }, [currentTab, activeRfqIdParam, displayRfqs]);

  function handleNavigateTab(tabId: string) {
    if (tabId.includes("&")) {
      const [tab, rest] = tabId.split("&", 2);
      const next: Record<string, string> = { tab };
      for (const pair of rest.split("&")) {
        const [k, v] = pair.split("=");
        if (k && v) next[k] = v;
      }
      setSearchParams(next);
      return;
    }
    setSearchParams({ tab: tabId });
  }

  function handleOpenRfqComposer(rfq: ProviderMatchedRfq) {
    setSearchParams({ tab: "rfq-detail", rfqId: rfq.id });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmitQuote(rfqId: string, quoteData: ProviderQuoteDetail) {
    const rfqQuotePayload: RfqQuote = {
      id: quoteData.id || `q-${Date.now()}`,
      providerId: currentProviderId,
      providerCompany,
      providerName: isRealAccount
        ? user?.displayName || undefined
        : user?.displayName || "Tarek Mansour",
      freightRate: quoteData.freightRate,
      originCharges: quoteData.originCharges,
      destCharges: quoteData.destCharges,
      totalPrice: quoteData.totalPrice,
      currency: quoteData.currency || "USD",
      transitDays: quoteData.transitDays,
      routingType: quoteData.routingType,
      serviceType: quoteData.serviceType,
      shippingLine: quoteData.shippingLine,
      departurePort: quoteData.departurePort,
      arrivalPort: quoteData.arrivalPort,
      vesselName: quoteData.vesselName,
      etd: quoteData.etd,
      freeTimeDays: quoteData.freeTimeDays,
      dischargeTotalsByCurrency: quoteData.dischargeTotalsByCurrency,
      additionalCharges: quoteData.additionalCharges?.map((c) => ({
        label: c.label,
        currency: c.currency,
        amount: c.amount,
      })),
      validUntil: quoteData.validUntil,
      carrierNotes: quoteData.carrierNotes,
      status: quoteData.status === "selected" ? "selected" : "active",
      submittedAt: new Date().toISOString(),
      offerVersion: quoteData.offerVersion,
      submittedAgainstVersion: quoteData.submittedAgainstVersion,
      reconfirmedVersion: quoteData.reconfirmedVersion,
      reconfirmedAt: quoteData.reconfirmedAt,
      revisionStatus: quoteData.revisionStatus,
      history: quoteData.history,
    };

    try {
      await submitCarrierQuote(rfqId, rfqQuotePayload);
    } catch (err) {
      console.warn("Firestore quote submission fallback:", err);
    }

    // Optimistic local state update
    setRawRfqs((prev) =>
      prev.map((r) => {
        if (r.id !== rfqId) return r;
        const quotes = [
          ...(r.quotes || []).filter((q) => q.id !== rfqQuotePayload.id),
          rfqQuotePayload,
        ];
        return { ...r, quotes };
      })
    );
  }

  async function handleWithdrawQuote(rfqId: string, quoteId: string) {
    try {
      await withdrawCarrierQuote(rfqId, quoteId);
    } catch (err) {
      console.warn("Firestore quote withdrawal fallback:", err);
    }

    setRawRfqs((prev) =>
      prev.map((r) => {
        if (r.id !== rfqId) return r;
        const quotes = (r.quotes || []).map((q) =>
          q.id === quoteId
            ? { ...q, status: "withdrawn" as const, sentToClient: false }
            : q
        );
        return { ...r, quotes };
      })
    );
  }

  async function handleUpdateTracking(rfqId: string, tracking: RfqTracking) {
    try {
      await updateShipmentTracking(rfqId, tracking);
    } catch (err) {
      console.warn("Firestore tracking update fallback:", err);
    }

    setRawRfqs((prev) =>
      prev.map((r) => (r.id === rfqId ? { ...r, tracking } : r))
    );
  }

  async function handleWithdrawProactiveOffer(offerId: string) {
    try {
      await withdrawProactiveOffer(offerId);
    } catch (err) {
      console.warn("Firestore proactive offer withdrawal fallback:", err);
    }
    setProactiveOffers((prev) =>
      prev.map((o) => (o.id === offerId ? { ...o, status: "withdrawn" } : o))
    );
  }

  // Full-bleed Figma Glass RFQ Detail + Offer Composer screen
  if (activeComposerRfq) {
    return (
      <Suspense fallback={<ProviderViewFallback />}>
        <ProviderRfqDetailOfferComposer
          rfq={activeComposerRfq}
          allRfqs={displayRfqs}
          onBack={() => handleNavigateTab("requests")}
          onSelectRfq={handleOpenRfqComposer}
          onSubmitQuote={handleSubmitQuote}
          onWithdrawQuote={handleWithdrawQuote}
          onUpdateTracking={handleUpdateTracking}
          onNavigateQuotes={() => handleNavigateTab("quotes")}
        />
      </Suspense>
    );
  }

  // Full-bleed Figma Glass Opportunity Desk (P1)
  if (currentTab === "opportunities") {
    return (
      <Suspense fallback={<ProviderViewFallback />}>
        <ProviderOpportunitiesTab
          displayName={user?.displayName}
          companyName={providerCompany}
          rfqs={displayRfqs}
          onNavigateTab={handleNavigateTab}
          onOpenQuote={handleOpenRfqComposer}
        />
      </Suspense>
    );
  }

  // Full-bleed Figma Glass Matched RFQs (P3)
  if (currentTab === "requests") {
    return (
      <Suspense fallback={<ProviderViewFallback />}>
        <ProviderMatchedRfqsTab
          rfqs={displayRfqs}
          onOpenQuote={handleOpenRfqComposer}
          hasMore={hasMoreRfqs}
          loadingMore={loadingMoreRfqs}
          onLoadMore={() => {
            setLoadingMoreRfqs(true);
            setRfqLimit((n) => n + 50);
          }}
        />
      </Suspense>
    );
  }

  // Full-bleed Figma Glass My Quotations (P5)
  if (currentTab === "quotes") {
    return (
      <Suspense fallback={<ProviderViewFallback />}>
        <ProviderQuotationsTab
          rfqs={displayRfqs}
          proactiveOffers={proactiveOffers}
          onOpenQuote={handleOpenRfqComposer}
          onWithdrawProactiveOffer={handleWithdrawProactiveOffer}
          onNavigateTab={handleNavigateTab}
        />
      </Suspense>
    );
  }

  // Full-bleed Figma Glass Company Profile / Capabilities (P6)
  if (currentTab === "capabilities") {
    return (
      <Suspense fallback={<ProviderViewFallback />}>
        <ProviderCapabilitiesTab companyName={providerCompany} />
      </Suspense>
    );
  }

  // Full-bleed Figma Glass Initiate Offer (Cycle B)
  if (currentTab === "initiate-offer") {
    const offerTypeParam = searchParams.get("offerType") as ProactiveOfferType | null;
    const validType: ProactiveOfferType =
      offerTypeParam &&
      ["spot_rate", "space_on_hand", "cancelled_booking", "price_list"].includes(
        offerTypeParam
      )
        ? offerTypeParam
        : "spot_rate";
    return (
      <Suspense fallback={<ProviderViewFallback />}>
        <ProviderInitiateOfferView
          initialType={validType}
          onBackToDesk={() => handleNavigateTab("opportunities")}
        />
      </Suspense>
    );
  }

  // Full-bleed Figma Glass Analytics / Performance (P2)
  if (currentTab === "analytics") {
    return (
      <Suspense fallback={<ProviderViewFallback />}>
        <ProviderAnalyticsTab rfqs={displayRfqs} />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<ProviderViewFallback />}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-[32px] py-6 space-y-6">
        <ProviderAnalyticsTab rfqs={displayRfqs} />
      </div>
    </Suspense>
  );
}
