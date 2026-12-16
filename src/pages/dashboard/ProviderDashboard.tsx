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

import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { subscribeToRfqs } from "../../services/rfq/subscriptions";
import { submitCarrierQuote } from "../../services/rfq/mutations";
import { RfqRecord, RfqQuote } from "../../types/domain";
import {
  ProviderMatchedRfq,
  ProviderQuoteDetail,
  ProviderRfqContainerSpec,
} from "./provider/types";
import { ProviderOpportunitiesTab } from "./provider/ProviderOpportunitiesTab";
import { ProviderAnalyticsTab } from "./provider/ProviderAnalyticsTab";
import { ProviderMatchedRfqsTab } from "./provider/ProviderMatchedRfqsTab";
import { ProviderQuotationsTab } from "./provider/ProviderQuotationsTab";
import { ProviderCapabilitiesTab } from "./provider/ProviderCapabilitiesTab";
import { ProviderRfqDetailOfferComposer } from "./provider/ProviderRfqDetailOfferComposer";
import {
  ProviderInitiateOfferView,
  ProactiveOfferType,
} from "./provider/ProviderInitiateOfferView";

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
  const { user } = useAuth();
  const { t, isArabic } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get("tab") || "opportunities";
  const currentTab = rawTab === "dashboard" ? "opportunities" : rawTab;
  const activeRfqIdParam = searchParams.get("rfqId");

  const [rawRfqs, setRawRfqs] = useState<RfqRecord[]>([]);

  // Subscribe to real-time RFQs
  useEffect(() => {
    const unsub = subscribeToRfqs((data) => {
      setRawRfqs(data);
    });
    return () => unsub();
  }, []);

  const providerCompany = user?.companyName || "SilkRoute Forwarding";
  const isSilkRoute = providerCompany.toLowerCase().includes("silkroute");
  const currentProviderId = isSilkRoute
    ? "provider-silkroute"
    : user?.uid || "provider-bluewave";

  // Transform raw Firestore RFQs into ProviderMatchedRfq items
  const matchedRfqs: ProviderMatchedRfq[] = useMemo(() => {
    return rawRfqs
      .filter((r) => {
        return (
          !r.dispatchedProviders ||
          r.dispatchedProviders.length === 0 ||
          r.dispatchedProviders.includes(currentProviderId) ||
          r.dispatchedProviders.includes("provider-silkroute") ||
          r.dispatchedProviders.includes("provider-bluewave") ||
          r.id === "RFQ-1048" ||
          r.id === "RFQ-1056"
        );
      })
      .map((r) => {
        const providerQuotes = (r.quotes || []).filter(
          (q) =>
            q.providerCompany.toLowerCase() === providerCompany.toLowerCase() ||
            q.providerId === currentProviderId ||
            (isSilkRoute && q.providerId === "provider-silkroute") ||
            (!isSilkRoute && q.providerId === "provider-bluewave")
        );

        const existingQuote = providerQuotes[0];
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
          status: q.status,
        });

        const modeLabel =
          r.mode === "sea"
            ? t("⚓ Ocean Freight", "⚓ بحري")
            : r.mode === "air"
            ? t("✈ Air Freight", "✈ جوي")
            : r.mode === "road"
            ? t("🚛 Land Freight", "🚛 بري")
            : t("⇄ Multimodal", "⇄ متعدد الوسائط");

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
          deadlineDays: 2,
          hasSubmitted: providerQuotes.length > 0,
          mySubmittedPrice: existingQuote?.totalPrice,
          quote: existingQuote ? mapQuote(existingQuote) : undefined,
          myQuotes: providerQuotes.map(mapQuote),
        };
      });
  }, [rawRfqs, providerCompany, currentProviderId, isSilkRoute, t]);

  // Showcase fallback items when no Firestore RFQs exist yet (includes RFQ-1056 from Figma)
  const displayRfqs: ProviderMatchedRfq[] = useMemo(() => {
    if (matchedRfqs.length > 0) return matchedRfqs;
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
  }, [matchedRfqs, isArabic, t]);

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
      providerName: user?.displayName || "Tarek Mansour",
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
      status: "active",
      submittedAt: new Date().toISOString(),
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

  // Full-bleed Figma Glass RFQ Detail + Offer Composer screen
  if (activeComposerRfq) {
    return (
      <ProviderRfqDetailOfferComposer
        rfq={activeComposerRfq}
        allRfqs={displayRfqs}
        onBack={() => handleNavigateTab("requests")}
        onSelectRfq={handleOpenRfqComposer}
        onSubmitQuote={handleSubmitQuote}
        onNavigateQuotes={() => handleNavigateTab("quotes")}
      />
    );
  }

  // Full-bleed Figma Glass Opportunity Desk (P1)
  if (currentTab === "opportunities") {
    return (
      <ProviderOpportunitiesTab
        displayName={user?.displayName}
        companyName={providerCompany}
        rfqs={displayRfqs}
        onNavigateTab={handleNavigateTab}
        onOpenQuote={handleOpenRfqComposer}
      />
    );
  }

  // Full-bleed Figma Glass Matched RFQs (P3)
  if (currentTab === "requests") {
    return (
      <ProviderMatchedRfqsTab
        rfqs={displayRfqs}
        onOpenQuote={handleOpenRfqComposer}
      />
    );
  }

  // Full-bleed Figma Glass My Quotations (P5)
  if (currentTab === "quotes") {
    return (
      <ProviderQuotationsTab
        rfqs={displayRfqs}
        onOpenQuote={handleOpenRfqComposer}
        onNavigateTab={handleNavigateTab}
      />
    );
  }

  // Full-bleed Figma Glass Company Profile / Capabilities (P6)
  if (currentTab === "capabilities") {
    return <ProviderCapabilitiesTab companyName={providerCompany} />;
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
      <ProviderInitiateOfferView
        initialType={validType}
        onBackToDesk={() => handleNavigateTab("opportunities")}
      />
    );
  }

  // Full-bleed Figma Glass Analytics / Performance (P2)
  if (currentTab === "analytics") {
    return <ProviderAnalyticsTab rfqs={displayRfqs} />;
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-[32px] py-6 space-y-6">
      <ProviderAnalyticsTab rfqs={displayRfqs} />
    </div>
  );
}
