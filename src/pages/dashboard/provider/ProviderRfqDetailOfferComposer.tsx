/**
 * @file src/pages/dashboard/provider/ProviderRfqDetailOfferComposer.tsx
 * @description 100% Figma-matched Provider (Glass) / RFQ Detail / Offer Composer · Final Call
 *              (Figma nodes 1393:13996 EN & 1393:14205 AR).
 *              - Full-width Navy Breadcrumb Bar + instant RFQ jump search
 *              - Split Workspace:
 *                Left/Start: Shipment Intelligence (RFQ header, Copy summary, Route card,
 *                            Cargo specs, Client preferences, Documents)
 *                Right/End:  Frosted Quotation Terminal (Final Call countdown banner,
 *                            + Add new offer, collapsible Your offers · N, Routing/Service
 *                            segmented controls, Shipping line/Ports/Vessel/ETD/Transit/
 *                            Free time/Valid until, Multi-currency per-container Price Board,
 *                            Optional Additional Charges with dynamic "+ Other charge",
 *                            Provider notes, Save draft + Submit offer)
 *              - Real Firestore quote persistence + localStorage draft autosave.
 */

import React, { useState, useMemo, useEffect, useRef } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import {
  ProviderMatchedRfq,
  ProviderQuoteDetail,
  ProviderAdditionalCharge,
} from "./types";
import { providerRfqAsset } from "./providerRfqAssets";

const CURRENCIES = ["USD", "EUR", "EGP", "AED", "SAR"] as const;

const SHIPPING_LINES = [
  "Shipping Line A",
  "Maersk",
  "MSC",
  "CMA CGM",
  "Hapag-Lloyd",
  "COSCO Shipping",
  "ONE (Ocean Network Express)",
  "Evergreen Line",
  "Yang Ming",
  "ZIM",
];

interface ContainerPriceRowState {
  id: string;
  label: string;
  quantity: number;
  freightCurrency: string;
  freightRate: string;
  dischargePrimaryCurrency: string;
  dischargePrimaryRate: string;
  dischargeSecondaryCurrency: string;
  dischargeSecondaryRate: string;
}

interface ProviderRfqDetailOfferComposerProps {
  rfq: ProviderMatchedRfq;
  allRfqs: ProviderMatchedRfq[];
  onBack: () => void;
  onSelectRfq: (rfq: ProviderMatchedRfq) => void;
  onSubmitQuote: (rfqId: string, quote: ProviderQuoteDetail) => Promise<void> | void;
  onNavigateQuotes?: () => void;
}

function parseNumeric(val: string): number {
  const cleaned = String(val || "").replace(/,/g, "").trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function formatMoney(amount: number): string {
  return Math.round(amount).toLocaleString("en-US");
}

function getDefaultContainers(rfq: ProviderMatchedRfq): ContainerPriceRowState[] {
  if (rfq.containerSpecs && rfq.containerSpecs.length > 0) {
    return rfq.containerSpecs.map((spec, idx) => ({
      id: spec.id,
      label: spec.label,
      quantity: spec.quantity,
      freightCurrency: "USD",
      freightRate:
        idx === 0
          ? String(rfq.quote?.freightRate || 1980)
          : "1450",
      dischargePrimaryCurrency: "USD",
      dischargePrimaryRate: idx === 0 ? "150" : "120",
      dischargeSecondaryCurrency: "EGP",
      dischargeSecondaryRate: idx === 0 ? "1500" : "1200",
    }));
  }

  // Parse containerType strings like "2 × 40' HC · 1 × 20' GP" or single "40HC"
  const raw = (rfq.containerType || "40' HC").trim();
  const parts = raw.split(/[·,+]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length > 0) {
    return parts.map((part, idx) => {
      const m = part.match(/^(\d+)\s*[×xX]\s*(.+)$/);
      const qty = m ? Math.max(1, parseInt(m[1], 10)) : idx === 0 ? 2 : 1;
      const lbl = m ? m[2].trim() : part.replace(/^40HC$/i, "40' HC").replace(/^20GP$/i, "20' GP");
      return {
        id: `ctr-${idx}`,
        label: lbl,
        quantity: qty,
        freightCurrency: "USD",
        freightRate: idx === 0 ? String(rfq.quote?.freightRate || 1980) : "1450",
        dischargePrimaryCurrency: "USD",
        dischargePrimaryRate: idx === 0 ? "150" : "120",
        dischargeSecondaryCurrency: "EGP",
        dischargeSecondaryRate: idx === 0 ? "1500" : "1200",
      };
    });
  }

  return [
    {
      id: "ctr-40hc",
      label: "40' HC",
      quantity: 2,
      freightCurrency: "USD",
      freightRate: "1980",
      dischargePrimaryCurrency: "USD",
      dischargePrimaryRate: "150",
      dischargeSecondaryCurrency: "EGP",
      dischargeSecondaryRate: "1500",
    },
    {
      id: "ctr-20gp",
      label: "20' GP",
      quantity: 1,
      freightCurrency: "USD",
      freightRate: "1450",
      dischargePrimaryCurrency: "USD",
      dischargePrimaryRate: "120",
      dischargeSecondaryCurrency: "EGP",
      dischargeSecondaryRate: "1200",
    },
  ];
}

export function ProviderRfqDetailOfferComposer({
  rfq,
  allRfqs,
  onBack,
  onSelectRfq,
  onSubmitQuote,
  onNavigateQuotes,
}: ProviderRfqDetailOfferComposerProps) {
  const { lang, isArabic, t } = useLanguage();

  // ── Breadcrumb Search ──
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allRfqs.slice(0, 6);
    return allRfqs
      .filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          r.route.toLowerCase().includes(q) ||
          r.origin.toLowerCase().includes(q) ||
          r.destination.toLowerCase().includes(q) ||
          r.cargo.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [allRfqs, searchQuery]);

  // ── Offer Composer Form State ──
  const draftKey = `spider_provider_offer_draft_${rfq.id}`;

  const [editingOfferId, setEditingOfferId] = useState<string | null>(
    rfq.quote?.id || null
  );
  const [offersExpanded, setOffersExpanded] = useState(false);
  const [localOffers, setLocalOffers] = useState<ProviderQuoteDetail[]>(() => {
    if (rfq.myQuotes && rfq.myQuotes.length > 0) return rfq.myQuotes;
    return rfq.quote ? [rfq.quote] : [];
  });

  const [routingType, setRoutingType] = useState<"direct" | "transit">(
    rfq.quote?.routingType || "direct"
  );
  const [serviceType, setServiceType] = useState<"liner" | "nvocc">(
    rfq.quote?.serviceType || "liner"
  );
  const [shippingLine, setShippingLine] = useState<string>(
    rfq.quote?.shippingLine || "Shipping Line A"
  );
  const [departurePort, setDeparturePort] = useState<string>(
    rfq.quote?.departurePort ||
      (rfq.originCountry ? `${rfq.origin}, ${rfq.originCountry}` : rfq.origin)
  );
  const [arrivalPort, setArrivalPort] = useState<string>(
    rfq.quote?.arrivalPort ||
      (rfq.destinationCountry
        ? `${rfq.destination}, ${rfq.destinationCountry}`
        : rfq.destination)
  );
  const [vesselName, setVesselName] = useState<string>(
    rfq.quote?.vesselName || "MSC Aurora"
  );
  const [etd, setEtd] = useState<string>(rfq.quote?.etd || "2026-11-01");
  const [transitDays, setTransitDays] = useState<string>(
    String(rfq.quote?.transitDays || 21)
  );
  const [freeTimeDays, setFreeTimeDays] = useState<string>(
    String(rfq.quote?.freeTimeDays || 14)
  );
  const [validUntil, setValidUntil] = useState<string>(
    rfq.quote?.validUntil || "2026-11-04"
  );
  const [containerRows, setContainerRows] = useState<ContainerPriceRowState[]>(
    () => getDefaultContainers(rfq)
  );

  // Additional charges (BL, EUR.1, Courier, VGM + dynamic "+ Other charge")
  const [fixedCharges, setFixedCharges] = useState<
    Record<"BL" | "EUR.1" | "Courier" | "VGM", { currency: string; amount: string }>
  >({
    BL: { currency: "USD", amount: "0.00" },
    "EUR.1": { currency: "USD", amount: "0.00" },
    Courier: { currency: "USD", amount: "0.00" },
    VGM: { currency: "USD", amount: "0.00" },
  });
  const [otherCharges, setOtherCharges] = useState<
    Array<{ id: string; label: string; currency: string; amount: string }>
  >([]);

  const [providerNotes, setProviderNotes] = useState<string>(
    rfq.quote?.carrierNotes ||
      (isArabic
        ? "إبحار أسبوعي؛ تم تأكيد المساحة لـ 3 حاويات."
        : "Weekly sailing; space confirmed for 3 containers.")
  );

  const [draftSavedAt, setDraftSavedAt] = useState<string>("09:41");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  // Hydrate when selected RFQ changes
  useEffect(() => {
    setEditingOfferId(rfq.quote?.id || null);
    setLocalOffers(
      rfq.myQuotes && rfq.myQuotes.length > 0
        ? rfq.myQuotes
        : rfq.quote
        ? [rfq.quote]
        : []
    );
    setRoutingType(rfq.quote?.routingType || "direct");
    setServiceType(rfq.quote?.serviceType || "liner");
    setShippingLine(rfq.quote?.shippingLine || "Shipping Line A");
    setDeparturePort(
      rfq.quote?.departurePort ||
        (rfq.originCountry ? `${rfq.origin}, ${rfq.originCountry}` : rfq.origin)
    );
    setArrivalPort(
      rfq.quote?.arrivalPort ||
        (rfq.destinationCountry
          ? `${rfq.destination}, ${rfq.destinationCountry}`
          : rfq.destination)
    );
    setVesselName(rfq.quote?.vesselName || "MSC Aurora");
    setEtd(rfq.quote?.etd || "2026-11-01");
    setTransitDays(String(rfq.quote?.transitDays || 21));
    setFreeTimeDays(String(rfq.quote?.freeTimeDays || 14));
    setValidUntil(rfq.quote?.validUntil || "2026-11-04");
    setContainerRows(getDefaultContainers(rfq));
    setOtherCharges([]);
    setProviderNotes(
      rfq.quote?.carrierNotes ||
        (isArabic
          ? "إبحار أسبوعي؛ تم تأكيد المساحة لـ 3 حاويات."
          : "Weekly sailing; space confirmed for 3 containers.")
    );

    // Check saved draft in localStorage
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.savedAt) setDraftSavedAt(parsed.savedAt);
      }
    } catch {
      // Ignore storage errors
    }
  }, [rfq.id]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  // ── Live Grouped Multi-Currency Totals ──
  const freightTotalsByCurrency = useMemo(() => {
    const map: Record<string, number> = {};
    for (const row of containerRows) {
      const sub = parseNumeric(row.freightRate) * row.quantity;
      map[row.freightCurrency] = (map[row.freightCurrency] || 0) + sub;
    }
    return map;
  }, [containerRows]);

  const dischargeTotalsByCurrency = useMemo(() => {
    const map: Record<string, number> = {};
    for (const row of containerRows) {
      const pSub = parseNumeric(row.dischargePrimaryRate) * row.quantity;
      if (pSub > 0 || !map[row.dischargePrimaryCurrency]) {
        map[row.dischargePrimaryCurrency] =
          (map[row.dischargePrimaryCurrency] || 0) + pSub;
      }
      const sSub = parseNumeric(row.dischargeSecondaryRate) * row.quantity;
      if (sSub > 0) {
        map[row.dischargeSecondaryCurrency] =
          (map[row.dischargeSecondaryCurrency] || 0) + sSub;
      }
    }
    return map;
  }, [containerRows]);

  const primaryFreightCurrency =
    Object.keys(freightTotalsByCurrency)[0] || "USD";
  const primaryFreightTotal =
    freightTotalsByCurrency[primaryFreightCurrency] || 0;

  const additionalChargesList = useMemo<ProviderAdditionalCharge[]>(() => {
    const items: ProviderAdditionalCharge[] = [];
    (Object.keys(fixedCharges) as Array<keyof typeof fixedCharges>).forEach(
      (key) => {
        const amt = parseNumeric(fixedCharges[key].amount);
        if (amt > 0) {
          items.push({
            id: `fixed-${key}`,
            label: key,
            currency: fixedCharges[key].currency,
            amount: amt,
          });
        }
      }
    );
    otherCharges.forEach((oc) => {
      const amt = parseNumeric(oc.amount);
      if (oc.label.trim() && amt > 0) {
        items.push({
          id: oc.id,
          label: oc.label.trim(),
          currency: oc.currency,
          amount: amt,
        });
      }
    });
    return items;
  }, [fixedCharges, otherCharges]);

  // ── Port Options ──
  const departureOptions = useMemo(() => {
    const base = rfq.originCountry
      ? `${rfq.origin}, ${rfq.originCountry}`
      : rfq.origin;
    const extras = (rfq.alsoAcceptedOrigins || []).map((p) =>
      rfq.originCountry && !p.includes(",") ? `${p}, ${rfq.originCountry}` : p
    );
    return Array.from(new Set([base, ...extras, departurePort].filter(Boolean)));
  }, [rfq, departurePort]);

  const arrivalOptions = useMemo(() => {
    const base = rfq.destinationCountry
      ? `${rfq.destination}, ${rfq.destinationCountry}`
      : rfq.destination;
    return Array.from(new Set([base, arrivalPort].filter(Boolean)));
  }, [rfq, arrivalPort]);

  // ── Actions ──
  const handleCopySummary = async () => {
    const equipmentText = containerRows
      .map((c) => `${c.quantity} × ${c.label}`)
      .join(" · ");
    const summaryText = isArabic
      ? [
          `رقم الطلب: ${rfq.id}`,
          `النمط: ${rfq.modeLabel} · ${rfq.shipmentType || "FCL"} · ${
            rfq.operationType === "export" ? "تصدير" : "استيراد"
          }`,
          `المسار: ${rfq.origin} ← ${rfq.destination}`,
          `شرط التسليم: ${rfq.incoterm || "FOB"}`,
          `المعدات: ${equipmentText}`,
          `البضاعة: ${rfq.cargo} | الوزن: ${rfq.weight} | HS: ${rfq.hsCode || "9403.60"}`,
          `جاهزية البضاعة: ${rfq.cargoReadyDate || "28 أكتوبر 2026"}`,
        ].join("\n")
      : [
          `RFQ: ${rfq.id}`,
          `Mode: ${rfq.mode.toUpperCase()} · ${rfq.shipmentType || "FCL"} · ${
            rfq.operationType === "export" ? "Export" : "Import"
          }`,
          `Route: ${rfq.origin} -> ${rfq.destination}`,
          `Incoterm: ${rfq.incoterm || "FOB"}`,
          `Equipment: ${equipmentText}`,
          `Cargo: ${rfq.cargo} | Gross weight: ${rfq.weight} | HS: ${rfq.hsCode || "9403.60"}`,
          `Cargo ready: ${rfq.cargoReadyDate || "28 Oct 2026"}`,
        ].join("\n");

    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      // Fallback for restricted clipboard contexts
    }
    setCopySuccess(true);
    showToast(
      t(
        "Request summary copied to clipboard.",
        "تم نسخ ملخص الطلب إلى الحافظة."
      )
    );
    window.setTimeout(() => setCopySuccess(false), 2200);
  };

  const handleSaveDraft = () => {
    const now = new Date();
    const hhmm = now.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          routingType,
          serviceType,
          shippingLine,
          departurePort,
          arrivalPort,
          vesselName,
          etd,
          transitDays,
          freeTimeDays,
          validUntil,
          containerRows,
          fixedCharges,
          otherCharges,
          providerNotes,
          savedAt: hhmm,
        })
      );
    } catch {
      // Ignore quota errors
    }
    setDraftSavedAt(hhmm);
    showToast(t(`Draft saved at ${hhmm}`, `تم حفظ المسودة الساعة ${hhmm}`));
  };

  const handleStartNewOffer = () => {
    setEditingOfferId(null);
    setVesselName("");
    setProviderNotes("");
    showToast(
      t(
        "Started a new offer option for this RFQ.",
        "تم فتح مسودة عرض جديدة لهذا الطلب."
      )
    );
  };

  const handleAddOtherCharge = () => {
    setOtherCharges((prev) => [
      ...prev,
      {
        id: `oc-${Date.now()}`,
        label: "",
        currency: "USD",
        amount: "0.00",
      },
    ]);
  };

  const handleRemoveOtherCharge = (id: string) => {
    setOtherCharges((prev) => prev.filter((item) => item.id !== id));
  };

  const updateContainerRow = (
    id: string,
    patch: Partial<ContainerPriceRowState>
  ) => {
    setContainerRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (primaryFreightTotal <= 0) {
      showToast(
        t(
          "Please enter a valid freight rate before submitting.",
          "يرجى إدخال سعر شحن صحيح قبل الإرسال."
        )
      );
      return;
    }

    setIsSubmitting(true);
    const usdDischarge = dischargeTotalsByCurrency["USD"] || 0;
    const usdAdditional = additionalChargesList
      .filter((c) => c.currency === primaryFreightCurrency)
      .reduce((acc, c) => acc + c.amount, 0);

    const offerPayload: ProviderQuoteDetail = {
      id: editingOfferId || `q-${Date.now()}`,
      freightRate: primaryFreightTotal,
      originCharges: usdAdditional,
      destCharges: usdDischarge,
      totalPrice: primaryFreightTotal + usdDischarge + usdAdditional,
      currency: primaryFreightCurrency,
      transitDays: Math.max(1, parseInt(transitDays, 10) || 21),
      routingType,
      serviceType,
      shippingLine,
      departurePort,
      arrivalPort,
      vesselName: vesselName.trim() || undefined,
      etd,
      freeTimeDays: Math.max(0, parseInt(freeTimeDays, 10) || 14),
      dischargeTotalsByCurrency,
      additionalCharges: additionalChargesList,
      validUntil,
      carrierNotes: providerNotes.trim(),
      submittedAt: new Date().toISOString(),
      status: "active",
    };

    try {
      await onSubmitQuote(rfq.id, offerPayload);
      setLocalOffers((prev) => [
        offerPayload,
        ...prev.filter((o) => o.id !== offerPayload.id),
      ]);
      setEditingOfferId(offerPayload.id || null);
      showToast(
        t(
          "Offer submitted! You can revise it until Final Call closes.",
          "تم إرسال العرض بنجاح! يمكنك تعديله حتى انتهاء الجولة النهائية."
        )
      );
    } catch (err) {
      console.error("Failed to submit offer:", err);
      showToast(
        t(
          "Could not submit offer. Please try again.",
          "تعذر إرسال العرض. حاول مرة أخرى."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoadExistingOffer = (offer: ProviderQuoteDetail) => {
    setEditingOfferId(offer.id || null);
    setRoutingType(offer.routingType);
    if (offer.serviceType) setServiceType(offer.serviceType);
    if (offer.shippingLine) setShippingLine(offer.shippingLine);
    if (offer.departurePort) setDeparturePort(offer.departurePort);
    if (offer.arrivalPort) setArrivalPort(offer.arrivalPort);
    setVesselName(offer.vesselName || "");
    if (offer.etd) setEtd(offer.etd);
    setTransitDays(String(offer.transitDays));
    if (offer.freeTimeDays !== undefined)
      setFreeTimeDays(String(offer.freeTimeDays));
    setValidUntil(offer.validUntil);
    setProviderNotes(offer.carrierNotes || "");
    setOffersExpanded(false);
    showToast(
      t("Loaded offer into terminal for revision.", "تم تحميل العرض للتعديل.")
    );
  };

  const handleWithdrawOffer = (id?: string) => {
    if (!id) return;
    setLocalOffers((prev) => prev.filter((o) => o.id !== id));
    if (editingOfferId === id) setEditingOfferId(null);
    showToast(t("Offer withdrawn.", "تم سحب العرض."));
  };

  // Mode photo for the 76×76 route card thumbnail
  const routeThumbSrc =
    rfq.mode === "air"
      ? `${import.meta.env.BASE_URL}spider/new-request/image-air.webp`
      : rfq.mode === "road"
      ? `${import.meta.env.BASE_URL}spider/new-request/image-road.webp`
      : providerRfqAsset("photo-sea.jpg");

  const modeShort =
    rfq.mode === "sea"
      ? t("Sea", "بحري")
      : rfq.mode === "air"
      ? t("Air", "جوي")
      : rfq.mode === "road"
      ? t("Road", "بري")
      : t("Multimodal", "متعدد الوسائط");

  const subtypeLabel = rfq.shipmentType || (rfq.mode === "sea" ? "FCL" : rfq.mode === "road" ? "FTL" : "Air");
  const operationLabel =
    rfq.operationType === "export"
      ? t("Export", "تصدير")
      : t("Import", "استيراد");

  const equipmentSummary = containerRows
    .map((c) => `${c.quantity} × ${c.label}`)
    .join(" · ");

  const countdownText = `${rfq.deadlineDays || 2} d 04 h`;
  const hasAnyOffer = localOffers.length > 0 || rfq.hasSubmitted;
  const offersCount = localOffers.length;

  const rfqDocuments =
    rfq.documents && rfq.documents.length > 0
      ? rfq.documents
      : [{ name: "Packing list.pdf", sizeLabel: "240 KB" }];

  return (
    <div
      className="w-full relative flex flex-col"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {/* ── Toast Notification Overlay ── */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 end-5 z-[60] max-w-sm bg-[#061529] text-white px-4 py-3 rounded-[12px] border border-white/15 shadow-[0_16px_36px_rgba(3,13,31,0.35)] flex items-center gap-3 text-[13px] font-semibold"
        >
          <span className="w-2 h-2 rounded-full bg-[#f1a037] shrink-0" />
          <span className="flex-1">{toastMsg}</span>
          {onNavigateQuotes && toastMsg.toLowerCase().includes("submitted") && (
            <button
              type="button"
              onClick={onNavigateQuotes}
              className="text-[#3f9beb] hover:underline font-bold whitespace-nowrap cursor-pointer"
            >
              {t("View", "عرض")}
            </button>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          1. BREADCRUMB BAR (#0c2340, 40px)
      ───────────────────────────────────────────────────────────── */}
      <div className="w-full bg-[#0c2340] border-b border-white/10">
        <div className="max-w-[1440px] mx-auto min-h-[40px] px-4 sm:px-[32px] py-1.5 flex flex-wrap items-center gap-[8px]">
          <button
            type="button"
            onClick={onBack}
            className="text-[13px] font-medium leading-[18px] text-[#94aac8] hover:text-white transition-colors cursor-pointer"
          >
            {t("Matched RFQs", "الطلبات المطابقة")}
          </button>

          <img
            src={providerRfqAsset("icon-breadcrumb-sep.svg")}
            alt=""
            width={12}
            height={12}
            className={`w-[12px] h-[12px] shrink-0 ${isArabic ? "rotate-180" : ""}`}
          />

          <span className="text-[13px] font-semibold leading-[18px] text-white">
            {rfq.id}
          </span>

          <div className="flex-1 min-w-[12px]" />

          {/* Live Jump Search Box */}
          <div className="relative w-full sm:w-[320px] lg:w-[360px]" ref={searchRef}>
            <div className="h-[32px] bg-white/12 border border-white/30 focus-within:border-[#3f9beb] rounded-[8px] px-[12px] flex items-center gap-[8px] transition-colors">
              <img
                src={providerRfqAsset("icon-search.svg")}
                alt=""
                width={18}
                height={18}
                className="w-[18px] h-[18px] shrink-0 opacity-90"
              />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder={t(
                  "Search ID, client, route…",
                  "ابحث برقم الطلب أو العميل أو المسار…"
                )}
                className="w-full bg-transparent text-[13px] font-medium text-white placeholder:text-[#dce6f3]/85 focus:outline-none"
              />
            </div>

            {searchFocused && searchMatches.length > 0 && (
              <div className="absolute end-0 mt-1.5 w-full rounded-[12px] bg-white border border-[#d0d9e6] shadow-[0_16px_38px_rgba(6,21,41,0.22)] overflow-hidden z-40">
                <div className="px-3 py-1.5 bg-[#f2f5fa] text-[11px] font-bold uppercase tracking-wider text-[#4e5e75]">
                  {t("Switch matched RFQ", "انتقال سريع لطلب مطابق")}
                </div>
                <div className="divide-y divide-[#eef2f7] max-h-[240px] overflow-y-auto">
                  {searchMatches.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectRfq(item);
                        setSearchQuery("");
                        setSearchFocused(false);
                      }}
                      className={`w-full text-start px-3 py-2.5 hover:bg-[#eef6ff] transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        item.id === rfq.id ? "bg-[#f4f8ff]" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-[#061426] truncate">
                          {item.id} · {item.cargo}
                        </p>
                        <p className="text-[11.5px] font-medium text-[#4e5e75] truncate">
                          {item.origin} → {item.destination}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold text-[#0050c4] bg-[#e8f1ff] px-2 py-0.5 rounded-full shrink-0">
                        {item.mode.toUpperCase()}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. SPLIT WORKSPACE (Shipment Intelligence + Quotation Terminal)
      ───────────────────────────────────────────────────────────── */}
      <div className="w-full relative flex-1">
        {/* Subtle Glass Canvas Background matching Figma */}
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: "#e8edf4",
            backgroundImage:
              "radial-gradient(circle at 18% 22%, rgba(63, 155, 235, 0.1) 0%, rgba(232, 237, 244, 0) 48%), linear-gradient(138deg, rgba(255,255,255,0.45) 0%, rgba(238,242,247,0.72) 55%, rgba(232,237,244,0.85) 100%)",
          }}
        />

        <div className="relative z-10 max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-2 items-stretch">
          {/* ═══════════════════════════════════════════════════════════
              LEFT / START PANE: SHIPMENT INTELLIGENCE (720px on 1440)
          ═══════════════════════════════════════════════════════════ */}
          <section className="px-4 sm:px-[20px] py-[16px] lg:py-[20px] flex flex-col gap-[14px]">
            {/* Header · RFQ */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-[6px]">
                <div className="flex flex-wrap items-center gap-[12px]">
                  <h1 className="text-[22px] font-extrabold leading-[32px] tracking-[-0.22px] text-[#061426]">
                    {rfq.id}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full ${
                      hasAnyOffer ? "bg-emerald-100/90" : "bg-[#e8edf4]"
                    }`}
                  >
                    <span
                      className={`w-[6px] h-[6px] shrink-0 ${
                        hasAnyOffer ? "bg-emerald-600" : "bg-[#8a6fdc]"
                      }`}
                    />
                    <span
                      className={`text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase ${
                        hasAnyOffer ? "text-emerald-800" : "text-[#5b3fb0]"
                      }`}
                    >
                      {hasAnyOffer
                        ? t("Offer submitted", "تم إرسال عرضك")
                        : t("Awaiting your offer", "بانتظار عرضك")}
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-[16px] gap-y-1 text-[13px] font-medium leading-[18px] text-[#4e5e75]">
                  <span className="inline-flex items-center gap-[8px]">
                    <img
                      src={providerRfqAsset("icon-ship.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                    <span>
                      {modeShort} · {subtypeLabel} · {operationLabel}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-[8px]">
                    <img
                      src={providerRfqAsset("icon-clock.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                    <span>
                      {t("Received", "تم الاستلام")}{" "}
                      {rfq.createdAt
                        ? new Date(rfq.createdAt).toLocaleString(
                            lang === "ar" ? "ar-EG" : "en-GB",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )
                        : t("25 Oct 2026, 09:00", "25 أكتوبر 2026، 09:00")}
                    </span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopySummary}
                className="h-[40px] px-[20px] bg-white hover:bg-[#f2f5fa] active:scale-[0.99] border-[1.5px] border-[#061529] rounded-[8px] text-[13px] font-bold leading-[22px] text-[#061426] transition-all cursor-pointer shrink-0"
              >
                {copySuccess
                  ? t("Copied ✓", "تم النسخ ✓")
                  : t("Copy request summary", "نسخ ملخص الطلب")}
              </button>
            </div>

            {/* Route Intelligence Glass Card */}
            <div
              className="rounded-[18px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] overflow-hidden"
              style={{
                backgroundImage:
                  "linear-gradient(166.5deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
              }}
            >
              <div className="px-[16px] pt-[14px] pb-[12px] flex flex-col gap-[12px]">
                {/* Route Head */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-[14px]">
                  <div className="w-[76px] h-[76px] rounded-[12px] overflow-hidden shrink-0 bg-[#08214d] hidden sm:block">
                    <img
                      src={routeThumbSrc}
                      alt={modeShort}
                      loading="eager"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 grid grid-cols-[1fr_auto_1fr] items-center gap-[10px] sm:gap-[12px]">
                    {/* FROM */}
                    <div className="min-w-0 flex flex-col gap-[4px] items-start">
                      <div className="flex items-center gap-[6px]">
                        <img
                          src={providerRfqAsset("icon-route-node.svg")}
                          alt=""
                          width={12}
                          height={12}
                          className="w-[12px] h-[12px] shrink-0"
                        />
                        <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                          {t("From", "من")}
                        </span>
                      </div>
                      <p className="text-[15px] font-bold leading-[22px] text-[#061426] truncate w-full">
                        {rfq.origin}
                      </p>
                      <p className="text-[12.5px] font-medium leading-[18px] text-[#4e5e75] line-clamp-2">
                        {rfq.originCountry || t("China", "الصين")}
                        {rfq.alsoAcceptedOrigins &&
                        rfq.alsoAcceptedOrigins.length > 0
                          ? ` · ${t("also accepted:", "مقبول أيضًا:")} ${rfq.alsoAcceptedOrigins.join(", ")}`
                          : ""}
                      </p>
                    </div>

                    {/* LANE (Dashed line + Navy Mode Chip + Tint Leg Chip — no arrows per Figma spec) */}
                    <div className="w-[100px] sm:w-[144px] flex flex-col items-center gap-[8px] shrink-0">
                      <div className="w-full flex items-center">
                        <div className="flex-1 border-t-[2.5px] border-dashed border-[#aabacf]" />
                        <div className="w-[32px] h-[32px] rounded-full bg-[#061529] flex items-center justify-center shrink-0">
                          <img
                            src={providerRfqAsset("icon-ship-white.svg")}
                            alt=""
                            width={16}
                            height={16}
                            className="w-[16px] h-[16px]"
                          />
                        </div>
                        <div className="flex-1 border-t-[2.5px] border-dashed border-[#aabacf]" />
                      </div>
                      <span className="inline-flex items-center px-[12px] py-[4px] rounded-full bg-[#e8f1ff] text-[12px] font-semibold leading-[16px] text-[#0050c4] whitespace-nowrap">
                        {modeShort} · {subtypeLabel}
                      </span>
                    </div>

                    {/* TO */}
                    <div className="min-w-0 flex flex-col gap-[4px] items-end text-end">
                      <div className="flex items-center gap-[6px]">
                        <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                          {t("To", "إلى")}
                        </span>
                        <img
                          src={providerRfqAsset("icon-route-node.svg")}
                          alt=""
                          width={12}
                          height={12}
                          className="w-[12px] h-[12px] shrink-0"
                        />
                      </div>
                      <p className="text-[15px] font-bold leading-[22px] text-[#061426] truncate w-full">
                        {rfq.destination}
                      </p>
                      <p className="text-[12.5px] font-medium leading-[18px] text-[#4e5e75] line-clamp-2">
                        {rfq.destinationCountry || t("Egypt", "مصر")} ·{" "}
                        {rfq.deliveryType === "address"
                          ? t("final address delivery", "تسليم في العنوان")
                          : rfq.mode === "air"
                          ? t("airport delivery", "تسليم في المطار")
                          : t("seaport delivery", "تسليم في الميناء")}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Key Facts Strip (3 columns) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 pt-2 border-t border-[#d0d9e6]/55">
                  <div className="sm:pe-[14px] flex flex-col gap-[4px]">
                    <div className="flex items-center gap-[6px]">
                      <img
                        src={providerRfqAsset("icon-incoterm.svg")}
                        alt=""
                        width={14}
                        height={14}
                        className="w-[14px] h-[14px] shrink-0"
                      />
                      <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                        {t("Incoterm", "شرط التسليم")}
                      </span>
                    </div>
                    <p className="text-[13px] font-bold leading-[22px] text-[#061426] truncate">
                      {rfq.incoterm || "FOB"} · {rfq.origin}
                    </p>
                  </div>

                  <div className="sm:px-[14px] sm:border-s sm:border-[#d0d9e6] flex flex-col gap-[4px]">
                    <div className="flex items-center gap-[6px]">
                      <img
                        src={providerRfqAsset("icon-container.svg")}
                        alt=""
                        width={14}
                        height={14}
                        className="w-[14px] h-[14px] shrink-0"
                      />
                      <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                        {t("Equipment", "المعدات")}
                      </span>
                    </div>
                    <p className="text-[13px] font-bold leading-[22px] text-[#061426] truncate">
                      {equipmentSummary}
                    </p>
                  </div>

                  <div className="sm:ps-[14px] sm:border-s sm:border-[#d0d9e6] flex flex-col gap-[4px]">
                    <div className="flex items-center gap-[6px]">
                      <img
                        src={providerRfqAsset("icon-calendar.svg")}
                        alt=""
                        width={14}
                        height={14}
                        className="w-[14px] h-[14px] shrink-0"
                      />
                      <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                        {t("Cargo ready", "جاهزية البضاعة")}
                      </span>
                    </div>
                    <p className="text-[13px] font-bold leading-[22px] text-[#061426] truncate">
                      {rfq.cargoReadyDate || t("28 Oct 2026", "28 أكتوبر 2026")}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Cargo Specifications */}
            <div className="flex flex-col">
              <div className="flex items-center gap-[8px] pb-[10px] border-b-2 border-[#061426]">
                <img
                  src={providerRfqAsset("icon-cargo.svg")}
                  alt=""
                  width={18}
                  height={18}
                  className="w-[18px] h-[18px] shrink-0"
                />
                <h2 className="text-[15px] font-bold leading-[24px] text-[#061426]">
                  {t("Cargo", "البضاعة")}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 text-[13px]">
                {[
                  {
                    label: t("Commodity", "البضاعة"),
                    value: rfq.cargo,
                    mono: false,
                  },
                  {
                    label: t("HS code", "رمز HS"),
                    value: rfq.hsCode || "9403.60",
                    mono: true,
                  },
                  {
                    label: t("Gross weight", "الوزن الإجمالي"),
                    value: rfq.weight || `${rfq.weightKg.toLocaleString()} kg`,
                    mono: true,
                  },
                  {
                    label: t("Overweight", "وزن زائد"),
                    value: rfq.overweight ? t("Yes", "نعم") : t("No", "لا"),
                    mono: false,
                  },
                  {
                    label: t("Dangerous goods", "مواد خطرة"),
                    value: rfq.dangerousGoods ? t("Yes", "نعم") : t("No", "لا"),
                    mono: false,
                  },
                  {
                    label: t("Temperature control", "التحكم بالحرارة"),
                    value:
                      rfq.temperatureControl ||
                      t("Not required", "غير مطلوب"),
                    mono: false,
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center gap-[12px] py-[7px] sm:pe-4 border-b border-[#d0d9e6]"
                  >
                    <span className="w-[130px] shrink-0 font-medium text-[#4e5e75]">
                      {row.label}
                    </span>
                    <span
                      className={`flex-1 min-w-0 truncate text-[#061426] ${
                        row.mono ? "font-mono font-medium" : "font-bold"
                      }`}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Client Preferences */}
            <div className="flex flex-col">
              <div className="flex items-center gap-[8px] pb-[10px] border-b-2 border-[#061426]">
                <img
                  src={providerRfqAsset("icon-user.svg")}
                  alt=""
                  width={18}
                  height={18}
                  className="w-[18px] h-[18px] shrink-0"
                />
                <h2 className="text-[15px] font-bold leading-[24px] text-[#061426]">
                  {t("Client preferences", "تفضيلات العميل")}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 text-[13px]">
                <div className="flex items-center gap-[12px] py-[7px] sm:pe-4 border-b border-[#d0d9e6]">
                  <span className="w-[130px] shrink-0 font-medium text-[#4e5e75]">
                    {t("Routing", "المسار")}
                  </span>
                  <span className="flex-1 min-w-0 font-bold text-[#061426] truncate">
                    {rfq.routingPreference ||
                      t("Direct or transit", "مباشر أو ترانزيت")}
                  </span>
                </div>
                <div className="flex items-center gap-[12px] py-[7px] sm:pe-4 border-b border-[#d0d9e6]">
                  <span className="w-[130px] shrink-0 font-medium text-[#4e5e75]">
                    {t("FCL service", "خدمة FCL")}
                  </span>
                  <span className="flex-1 min-w-0 font-bold text-[#061426] truncate">
                    {rfq.servicePreference ||
                      t("Liner or NVOCC", "خط ملاحي أو NVOCC")}
                  </span>
                </div>
              </div>
            </div>

            {/* Documents */}
            <div className="flex flex-col gap-[8px]">
              <p className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                {t("Documents", "المستندات")}
              </p>
              <div className="flex flex-col gap-2">
                {rfqDocuments.map((docItem) => (
                  <button
                    key={docItem.name}
                    type="button"
                    onClick={() => {
                      if (docItem.url) {
                        window.open(docItem.url, "_blank", "noopener,noreferrer");
                      } else {
                        showToast(
                          t(
                            `Opening ${docItem.name}…`,
                            `جارٍ فتح المستند ${docItem.name}…`
                          )
                        );
                      }
                    }}
                    className="w-full rounded-[14px] backdrop-blur-[10px] border border-white/95 px-[16px] py-[10px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] hover:border-[#3f9beb]/60 transition-all flex items-center gap-[12px] cursor-pointer text-start"
                    style={{
                      backgroundImage:
                        "linear-gradient(176.6deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
                    }}
                  >
                    <img
                      src={providerRfqAsset("icon-doc-file.svg")}
                      alt=""
                      width={18}
                      height={18}
                      className="w-[18px] h-[18px] shrink-0"
                    />
                    <span className="flex-1 min-w-0 text-[13px] font-bold text-[#0050c4] truncate">
                      {docItem.name}
                    </span>
                    <span className="text-[13px] font-medium text-[#4e5e75] whitespace-nowrap">
                      {docItem.sizeLabel}
                    </span>
                    <img
                      src={providerRfqAsset("icon-external.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════
              RIGHT / END PANE: QUOTATION TERMINAL (720px on 1440)
          ═══════════════════════════════════════════════════════════ */}
          <section
            className="backdrop-blur-[14px] border-t lg:border-t-0 lg:border-s border-white/95 shadow-[0px_24px_48px_rgba(3,13,31,0.2)] px-4 sm:px-[24px] pt-[20px] pb-[20px] flex flex-col gap-[14px]"
            style={{
              backgroundImage:
                "linear-gradient(132deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.88) 100%)",
            }}
          >
            {/* Final Call Banner (#061529) */}
            <div className="bg-[#061529] rounded-[14px] px-[18px] sm:px-[20px] py-[16px] flex items-center gap-[14px] text-white">
              <img
                src={providerRfqAsset("icon-final-call.svg")}
                alt=""
                width={24}
                height={24}
                className="w-[24px] h-[24px] shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-bold leading-[22px] text-white">
                  {rfq.finalCallLockLabel ||
                    t(
                      "Final Call — pricing locks 27 Oct, 18:00",
                      "الجولة النهائية — يُغلق التسعير 27 أكتوبر، 18:00"
                    )}
                </p>
                <p className="text-[13px] font-medium leading-[18px] text-[#94aac8] mt-0.5">
                  {t(
                    "You can revise or withdraw until the Final Call closes.",
                    "يمكنك التعديل أو السحب حتى انتهاء الجولة النهائية."
                  )}
                </p>
              </div>
              <div className="flex flex-col items-end shrink-0 whitespace-nowrap">
                <span className="font-mono font-semibold text-[22px] sm:text-[26px] leading-[30px] text-white" dir="ltr">
                  {countdownText}
                </span>
                <span className="text-[12px] font-semibold leading-[16px] text-[#94aac8]">
                  {t("left", "متبقٍ")}
                </span>
              </div>
            </div>

            {/* Quotation Terminal Header + Actions Cluster */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-[2px]">
                <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#0f64ae]">
                  {t("Quotation terminal", "منصة التسعير")}
                </span>
                <h2 className="text-[20px] font-bold leading-[28px] tracking-[-0.1px] text-[#061426]">
                  {editingOfferId
                    ? t("Revise your offer", "تعديل عرضك")
                    : t("Build your offer", "أنشئ عرضك")}
                </h2>
              </div>

              <div className="flex items-center gap-[12px]">
                <span className="text-[13px] font-medium text-[#4e5e75] whitespace-nowrap">
                  {t(`Draft saved ${draftSavedAt}`, `تم حفظ المسودة ${draftSavedAt}`)}
                </span>
                <button
                  type="button"
                  onClick={handleStartNewOffer}
                  className="h-[40px] px-[18px] sm:px-[20px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] active:scale-[0.99] text-[#061529] text-[14px] font-bold leading-[22px] transition-all cursor-pointer whitespace-nowrap shadow-[0_2px_8px_rgba(241,160,55,0.28)]"
                >
                  {t("+ Add new offer", "+ إضافة عرض جديد")}
                </button>
              </div>
            </div>

            {/* Collapsible "Your offers · N" */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setOffersExpanded((prev) => !prev)}
                className="self-start inline-flex items-center gap-[6px] px-[4px] py-[4px] rounded-[6px] text-[13px] font-semibold text-[#4e5e75] hover:text-[#061426] transition-colors cursor-pointer"
              >
                <span>
                  {t(
                    `Your offers · ${offersCount}`,
                    `عروضك · ${offersCount}`
                  )}
                </span>
                <img
                  src={providerRfqAsset("icon-chevron-collapsed.svg")}
                  alt=""
                  width={16}
                  height={16}
                  className={`w-[16px] h-[16px] transition-transform duration-200 ${
                    offersExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>

              {offersExpanded && (
                <div className="rounded-[12px] border border-[#d0d9e6] bg-white/85 divide-y divide-[#e8edf4] overflow-hidden">
                  {localOffers.length === 0 ? (
                    <p className="px-4 py-3 text-[12.5px] font-medium text-[#4e5e75]">
                      {t(
                        "No offers submitted for this RFQ yet. Fill the terminal below to submit your first offer.",
                        "لم يتم إرسال أي عروض لهذا الطلب بعد. املأ البيانات بالأسفل لإرسال أول عرض."
                      )}
                    </p>
                  ) : (
                    localOffers.map((off, idx) => (
                      <div
                        key={off.id || idx}
                        className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#061426]">
                            {off.shippingLine || t("Carrier Offer", "عرض شحن")}{" "}
                            <span className="font-mono text-[#0050c4] ms-1">
                              {off.currency || "USD"} {formatMoney(off.freightRate)}
                            </span>
                          </p>
                          <p className="text-[#4e5e75]">
                            {off.routingType === "direct"
                              ? t("Direct", "مباشر")
                              : t("Transit", "ترانزيت")}{" "}
                            · {off.transitDays} {t("days", "يومًا")} ·{" "}
                            {t("Valid until", "صالح حتى")} {off.validUntil}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadExistingOffer(off)}
                            className="px-2.5 py-1 rounded-[6px] bg-[#e8f1ff] hover:bg-[#d8e8ff] text-[#0050c4] font-bold cursor-pointer"
                          >
                            {t("Revise", "تعديل")}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleWithdrawOffer(off.id)}
                            className="px-2.5 py-1 rounded-[6px] bg-rose-50 hover:bg-rose-100 text-[#b42318] font-bold cursor-pointer"
                          >
                            {t("Withdraw", "سحب")}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* ── COMPOSER FORM ── */}
            <form onSubmit={handleSubmitOffer} className="flex flex-col gap-[14px]">
              {/* Row: Routing + Service Segmented Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                {/* Routing */}
                <div className="flex flex-col gap-[8px]">
                  <span className="text-[13px] font-semibold leading-[18px] text-[#4e5e75]">
                    {t("Routing", "المسار")}
                  </span>
                  <div className="grid grid-cols-2 gap-[8px]">
                    {(
                      [
                        { id: "direct", en: "Direct", ar: "مباشر" },
                        { id: "transit", en: "Transit", ar: "ترانزيت" },
                      ] as const
                    ).map((opt) => {
                      const active = routingType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setRoutingType(opt.id)}
                          className={`h-[34px] rounded-[8px] flex items-center justify-center gap-[8px] text-[14px] font-bold transition-colors cursor-pointer ${
                            active
                              ? "bg-[#0062e6] text-white"
                              : "bg-white border border-[#aabacf] text-[#061426] hover:bg-[#f2f5fa]"
                          }`}
                        >
                          {active && (
                            <img
                              src={providerRfqAsset("icon-check.svg")}
                              alt=""
                              width={14}
                              height={14}
                              className="w-[14px] h-[14px] shrink-0"
                            />
                          )}
                          <span>{lang === "ar" ? opt.ar : opt.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Service */}
                <div className="flex flex-col gap-[8px]">
                  <span className="text-[13px] font-semibold leading-[18px] text-[#4e5e75]">
                    {t("Service", "الخدمة")}
                  </span>
                  <div className="grid grid-cols-2 gap-[8px]">
                    {(
                      [
                        { id: "liner", en: "Liner", ar: "خط ملاحي" },
                        { id: "nvocc", en: "NVOCC", ar: "NVOCC" },
                      ] as const
                    ).map((opt) => {
                      const active = serviceType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setServiceType(opt.id)}
                          className={`h-[34px] rounded-[8px] flex items-center justify-center gap-[8px] text-[14px] font-bold transition-colors cursor-pointer ${
                            active
                              ? "bg-[#0062e6] text-white"
                              : "bg-white border border-[#aabacf] text-[#061426] hover:bg-[#f2f5fa]"
                          }`}
                        >
                          {active && (
                            <img
                              src={providerRfqAsset("icon-check.svg")}
                              alt=""
                              width={14}
                              height={14}
                              className="w-[14px] h-[14px] shrink-0"
                            />
                          )}
                          <span>{lang === "ar" ? opt.ar : opt.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Field: Shipping Line * */}
              <div className="flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold leading-[18px] text-[#061426] flex items-center gap-[4px]">
                  <span>{t("Shipping line", "الخط الملاحي")}</span>
                  <span className="text-[#b42318]">*</span>
                </label>
                <div className="relative h-[40px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[14px] flex items-center gap-[10px]">
                  <img
                    src={providerRfqAsset("icon-anchor.svg")}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px] shrink-0"
                  />
                  <select
                    required
                    value={shippingLine}
                    onChange={(e) => setShippingLine(e.target.value)}
                    className="w-full h-full bg-transparent text-[14px] font-bold text-[#061426] appearance-none focus:outline-none cursor-pointer pe-5"
                  >
                    {SHIPPING_LINES.map((line) => (
                      <option key={line} value={line}>
                        {line}
                      </option>
                    ))}
                  </select>
                  <img
                    src={providerRfqAsset("icon-select-chevron.svg")}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px] shrink-0 pointer-events-none"
                  />
                </div>
              </div>

              {/* Row: Departure Port * + Arrival Port * */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                <div className="flex flex-col gap-[6px]">
                  <label className="text-[13px] font-semibold leading-[18px] text-[#061426] flex items-center gap-[4px]">
                    <span>{t("Departure port", "ميناء التحرك")}</span>
                    <span className="text-[#b42318]">*</span>
                  </label>
                  <div className="relative h-[40px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[14px] flex items-center gap-[10px]">
                    <img
                      src={providerRfqAsset("icon-anchor.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                    <select
                      required
                      value={departurePort}
                      onChange={(e) => setDeparturePort(e.target.value)}
                      className="w-full h-full bg-transparent text-[14px] font-bold text-[#061426] appearance-none focus:outline-none cursor-pointer pe-4 truncate"
                    >
                      {departureOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <img
                      src={providerRfqAsset("icon-select-chevron.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0 pointer-events-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[13px] font-semibold leading-[18px] text-[#061426] flex items-center gap-[4px]">
                    <span>{t("Arrival port", "ميناء الوصول")}</span>
                    <span className="text-[#b42318]">*</span>
                  </label>
                  <div className="relative h-[40px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[14px] flex items-center gap-[10px]">
                    <img
                      src={providerRfqAsset("icon-anchor.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                    <select
                      required
                      value={arrivalPort}
                      onChange={(e) => setArrivalPort(e.target.value)}
                      className="w-full h-full bg-transparent text-[14px] font-bold text-[#061426] appearance-none focus:outline-none cursor-pointer pe-4 truncate"
                    >
                      {arrivalOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <img
                      src={providerRfqAsset("icon-select-chevron.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0 pointer-events-none"
                    />
                  </div>
                </div>
              </div>

              {/* Field: Vessel Name (optional) */}
              <div className="flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold leading-[18px] text-[#061426]">
                  {t("Vessel name (optional)", "اسم السفينة (اختياري)")}
                </label>
                <input
                  type="text"
                  value={vesselName}
                  onChange={(e) => setVesselName(e.target.value)}
                  placeholder="MSC Aurora"
                  className="w-full h-[40px] bg-white border-[1.5px] border-[#aabacf] focus:border-[#0062e6] rounded-[8px] px-[14px] text-[14px] font-bold text-[#061426] placeholder:font-medium placeholder:text-[#94a3b8] focus:outline-none"
                />
                <p className="text-[12.5px] font-medium leading-[18px] text-[#4e5e75]">
                  {t(
                    "Providing the vessel name will make your offer more credible.",
                    "إضافة اسم السفينة تعزز مصداقية عرضك."
                  )}
                </p>
              </div>

              {/* Row: ETD * + Transit time * */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                <div className="flex flex-col gap-[6px]">
                  <label className="text-[13px] font-semibold leading-[18px] text-[#061426] flex items-center gap-[4px]">
                    <span>{t("ETD", "موعد المغادرة ETD")}</span>
                    <span className="text-[#b42318]">*</span>
                  </label>
                  <div className="h-[40px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[14px] flex items-center gap-[10px]">
                    <img
                      src={providerRfqAsset("icon-etd.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                    <input
                      type="date"
                      required
                      value={etd}
                      onChange={(e) => setEtd(e.target.value)}
                      className="w-full bg-transparent text-[14px] font-bold text-[#061426] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[13px] font-semibold leading-[18px] text-[#061426] flex items-center gap-[4px]">
                    <span>{t("Transit time", "مدة النقل")}</span>
                    <span className="text-[#b42318]">*</span>
                  </label>
                  <div className="h-[40px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[14px] flex items-center gap-[10px]">
                    <img
                      src={providerRfqAsset("icon-transit.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                    <input
                      type="number"
                      required
                      min={1}
                      max={180}
                      value={transitDays}
                      onChange={(e) => setTransitDays(e.target.value)}
                      className="w-full bg-transparent text-[14px] font-bold text-[#061426] focus:outline-none"
                    />
                    <span className="text-[13px] font-semibold text-[#4e5e75] whitespace-nowrap">
                      {t("days", "يومًا")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Row: Free time * + Valid until * */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                <div className="flex flex-col gap-[6px]">
                  <label className="text-[13px] font-semibold leading-[18px] text-[#061426] flex items-center gap-[4px]">
                    <span>{t("Free time", "فترة السماح")}</span>
                    <span className="text-[#b42318]">*</span>
                  </label>
                  <div className="h-[40px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[14px] flex items-center gap-[10px]">
                    <img
                      src={providerRfqAsset("icon-freetime.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                    <input
                      type="number"
                      required
                      min={0}
                      max={90}
                      value={freeTimeDays}
                      onChange={(e) => setFreeTimeDays(e.target.value)}
                      className="w-full bg-transparent text-[14px] font-bold text-[#061426] focus:outline-none"
                    />
                    <span className="text-[13px] font-semibold text-[#4e5e75] whitespace-nowrap">
                      {t("days", "يومًا")}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <label className="text-[13px] font-semibold leading-[18px] text-[#061426] flex items-center gap-[4px]">
                    <span>{t("Valid until", "صالح حتى")}</span>
                    <span className="text-[#b42318]">*</span>
                  </label>
                  <div className="h-[40px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[14px] flex items-center gap-[10px]">
                    <img
                      src={providerRfqAsset("icon-validuntil.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                    <input
                      type="date"
                      required
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="w-full bg-transparent text-[14px] font-bold text-[#061426] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* ── PRICE BOARD (FCL Pricing · Per Container) ── */}
              <div className="rounded-[14px] border border-[#d0d9e6] bg-white/75 overflow-hidden">
                {/* Board Header */}
                <div className="bg-[#f2f5fa]/80 px-[16px] py-[12px] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#0f64ae]">
                    {t(
                      "FCL pricing · per container",
                      "تسعير FCL · لكل حاوية"
                    )}
                  </span>
                  <span className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                    {t(
                      "Each line keeps its own currency",
                      "لكل بند عملته الخاصة"
                    )}
                  </span>
                </div>

                {/* Container Pricing Lines */}
                {containerRows.map((row) => {
                  const freightSub = parseNumeric(row.freightRate) * row.quantity;
                  const disPrimarySub =
                    parseNumeric(row.dischargePrimaryRate) * row.quantity;
                  const disSecondarySub =
                    parseNumeric(row.dischargeSecondaryRate) * row.quantity;

                  return (
                    <div
                      key={row.id}
                      className="border-t border-[#d0d9e6] p-[16px] flex flex-col gap-[12px]"
                    >
                      <div className="flex items-center gap-[8px]">
                        <span className="text-[14px] font-bold text-[#061426]">
                          {row.label}
                        </span>
                        <span className="font-mono text-[14px] font-medium text-[#182436]">
                          × {row.quantity}
                        </span>
                        <span className="text-[12px] font-semibold text-[#4e5e75]">
                          {t("requested by the client", "طلب العميل")}
                        </span>
                      </div>

                      <div className="flex flex-col xl:flex-row items-stretch xl:items-start gap-[16px]">
                        {/* Freight / container * */}
                        <div className="flex-1 min-w-0 flex flex-col gap-[6px]">
                          <span className="text-[13.5px] font-semibold text-[#061426]">
                            {t("Freight / container *", "الشحن / حاوية *")}
                          </span>
                          <div className="flex items-center gap-[12px]">
                            <div className="flex-1 min-w-0 h-[48px] bg-white border border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[8px] flex items-center gap-[8px]">
                              <div className="relative bg-[#f2f5fa] rounded-[6px] px-[8px] py-[4px] flex items-center gap-[4px] shrink-0">
                                <select
                                  value={row.freightCurrency}
                                  onChange={(e) =>
                                    updateContainerRow(row.id, {
                                      freightCurrency: e.target.value,
                                    })
                                  }
                                  aria-label="Freight currency"
                                  className="bg-transparent font-mono text-[13px] font-medium text-[#061426] appearance-none focus:outline-none cursor-pointer pe-3"
                                >
                                  {CURRENCIES.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                                <img
                                  src={providerRfqAsset("icon-currency-chevron.svg")}
                                  alt=""
                                  width={12}
                                  height={12}
                                  className="w-[12px] h-[12px] pointer-events-none -ms-3"
                                />
                              </div>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={row.freightRate}
                                onChange={(e) =>
                                  updateContainerRow(row.id, {
                                    freightRate: e.target.value,
                                  })
                                }
                                dir="ltr"
                                className="flex-1 min-w-0 bg-transparent font-mono text-[17px] font-medium text-[#061426] text-right focus:outline-none"
                              />
                            </div>

                            <div className="flex flex-col items-end shrink-0 whitespace-nowrap">
                              <span className="text-[12px] font-semibold text-[#4e5e75]">
                                {t("Subtotal", "الإجمالي الفرعي")}
                              </span>
                              <span className="font-mono text-[14px] font-medium text-[#061426]" dir="ltr">
                                {row.freightCurrency} {formatMoney(freightSub)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Discharge / container * (dual currency lines: USD + EGP) */}
                        <div className="w-full xl:w-[258px] shrink-0 flex flex-col gap-[8px]">
                          <span className="text-[13px] font-semibold text-[#061426]">
                            {t("Discharge / container *", "التفريغ / حاوية *")}
                          </span>

                          {/* Line 1 (USD) */}
                          <div className="flex items-center gap-[10px]">
                            <div className="flex-1 min-w-0 h-[34px] bg-white border border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[6px] flex items-center gap-[6px]">
                              <div className="relative bg-[#f2f5fa] rounded-[6px] px-[6px] py-[2px] flex items-center gap-[3px] shrink-0">
                                <select
                                  value={row.dischargePrimaryCurrency}
                                  onChange={(e) =>
                                    updateContainerRow(row.id, {
                                      dischargePrimaryCurrency: e.target.value,
                                    })
                                  }
                                  aria-label="Primary discharge currency"
                                  className="bg-transparent font-mono text-[11px] font-medium text-[#061426] appearance-none focus:outline-none cursor-pointer pe-3"
                                >
                                  {CURRENCIES.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                                <img
                                  src={providerRfqAsset("icon-currency-chevron.svg")}
                                  alt=""
                                  width={12}
                                  height={12}
                                  className="w-[11px] h-[11px] pointer-events-none -ms-3"
                                />
                              </div>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={row.dischargePrimaryRate}
                                onChange={(e) =>
                                  updateContainerRow(row.id, {
                                    dischargePrimaryRate: e.target.value,
                                  })
                                }
                                dir="ltr"
                                className="flex-1 min-w-0 bg-transparent font-mono text-[13px] font-medium text-[#061426] text-right focus:outline-none"
                              />
                            </div>

                            <div className="flex flex-col items-end shrink-0 whitespace-nowrap text-[11px]">
                              <span className="font-semibold text-[#4e5e75]">
                                {t("Subtotal", "فرعي")}
                              </span>
                              <span className="font-mono font-medium text-[#061426]" dir="ltr">
                                {row.dischargePrimaryCurrency}{" "}
                                {formatMoney(disPrimarySub)}
                              </span>
                            </div>
                          </div>

                          {/* Line 2 (EGP) */}
                          <div className="flex items-center gap-[10px]">
                            <div className="flex-1 min-w-0 h-[34px] bg-white border border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[6px] flex items-center gap-[6px]">
                              <div className="relative bg-[#f2f5fa] rounded-[6px] px-[6px] py-[2px] flex items-center gap-[3px] shrink-0">
                                <select
                                  value={row.dischargeSecondaryCurrency}
                                  onChange={(e) =>
                                    updateContainerRow(row.id, {
                                      dischargeSecondaryCurrency: e.target.value,
                                    })
                                  }
                                  aria-label="Secondary discharge currency"
                                  className="bg-transparent font-mono text-[11px] font-medium text-[#061426] appearance-none focus:outline-none cursor-pointer pe-3"
                                >
                                  {CURRENCIES.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                                <img
                                  src={providerRfqAsset("icon-currency-chevron.svg")}
                                  alt=""
                                  width={12}
                                  height={12}
                                  className="w-[11px] h-[11px] pointer-events-none -ms-3"
                                />
                              </div>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={row.dischargeSecondaryRate}
                                onChange={(e) =>
                                  updateContainerRow(row.id, {
                                    dischargeSecondaryRate: e.target.value,
                                  })
                                }
                                dir="ltr"
                                className="flex-1 min-w-0 bg-transparent font-mono text-[13px] font-medium text-[#061426] text-right focus:outline-none"
                              />
                            </div>

                            <div className="flex flex-col items-end shrink-0 whitespace-nowrap text-[11px]">
                              <span className="font-semibold text-[#4e5e75]">
                                {t("Subtotal", "فرعي")}
                              </span>
                              <span className="font-mono font-medium text-[#061426]" dir="ltr">
                                {row.dischargeSecondaryCurrency}{" "}
                                {formatMoney(disSecondarySub)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Totals Grouped by Currency */}
                <div className="bg-[#eef6ff] border-t border-[#d0d9e6] p-[16px] grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
                  <div className="flex flex-col items-start">
                    <span className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Freight total", "إجمالي الشحن")}
                    </span>
                    {Object.entries(freightTotalsByCurrency).map(
                      ([curr, sum]) => (
                        <span
                          key={curr}
                          dir="ltr"
                          className="font-mono font-semibold text-[24px] sm:text-[26px] leading-[32px] text-[#061426]"
                        >
                          {curr} {formatMoney(sum)}
                        </span>
                      )
                    )}
                  </div>

                  <div className="flex flex-col items-start">
                    <span className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Discharge total", "إجمالي التفريغ")}
                    </span>
                    {Object.entries(dischargeTotalsByCurrency).map(
                      ([curr, sum]) => (
                        <span
                          key={curr}
                          dir="ltr"
                          className="font-mono font-medium text-[14px] leading-[20px] text-[#061426]"
                        >
                          {curr} {formatMoney(sum)}
                        </span>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* ── ADDITIONAL CHARGES · OPTIONAL ── */}
              <div className="bg-white/65 border border-[#d0d9e6] rounded-[12px] px-[16px] py-[14px] flex flex-col gap-[12px]">
                <div className="flex flex-col gap-[2px]">
                  <span className="text-[13px] font-semibold text-[#4e5e75]">
                    {t(
                      "Additional charges · optional",
                      "رسوم إضافية · اختيارية"
                    )}
                  </span>
                  <span className="text-[12px] font-medium text-[#707f95]">
                    {t(
                      "Fill only what applies to this offer. All fields are optional.",
                      "املأ فقط ما ينطبق على هذا العرض. كل الحقول اختيارية."
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                  {(["BL", "EUR.1", "Courier", "VGM"] as const).map((key) => {
                    const entry = fixedCharges[key];
                    return (
                      <div key={key} className="flex flex-col gap-[6px]">
                        <label className="text-[13px] font-semibold text-[#061426]">
                          {key}
                        </label>
                        <div className="h-[40px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[10px] flex items-center gap-[8px]">
                          <div className="relative bg-[#f2f5fa] border border-[#d0d9e6] rounded-[6px] px-[8px] py-[2px] flex items-center gap-[4px] shrink-0">
                            <select
                              value={entry.currency}
                              onChange={(e) =>
                                setFixedCharges((prev) => ({
                                  ...prev,
                                  [key]: { ...prev[key], currency: e.target.value },
                                }))
                              }
                              aria-label={`${key} currency`}
                              className="bg-transparent font-mono text-[13px] font-medium text-[#061426] appearance-none focus:outline-none cursor-pointer pe-3"
                            >
                              {CURRENCIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <img
                              src={providerRfqAsset("icon-chevron-down.svg")}
                              alt=""
                              width={12}
                              height={12}
                              className="w-[12px] h-[12px] pointer-events-none -ms-3"
                            />
                          </div>
                          <input
                            type="number"
                            step="any"
                            min={0}
                            value={entry.amount}
                            onChange={(e) =>
                              setFixedCharges((prev) => ({
                                ...prev,
                                [key]: { ...prev[key], amount: e.target.value },
                              }))
                            }
                            dir="ltr"
                            className="flex-1 min-w-0 bg-transparent font-mono text-[14px] font-medium text-[#061426] text-right focus:outline-none"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Dynamic Other Charges */}
                {otherCharges.length > 0 && (
                  <div className="flex flex-col gap-2 pt-1">
                    {otherCharges.map((oc) => (
                      <div
                        key={oc.id}
                        className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                      >
                        <input
                          type="text"
                          value={oc.label}
                          onChange={(e) =>
                            setOtherCharges((prev) =>
                              prev.map((x) =>
                                x.id === oc.id
                                  ? { ...x, label: e.target.value }
                                  : x
                              )
                            )
                          }
                          placeholder={t("Charge name (e.g. Seal fee)", "اسم البند (مثال: رسوم سيل)")}
                          className="flex-1 min-w-[140px] h-[38px] bg-white border-[1.5px] border-[#aabacf] focus:border-[#0062e6] rounded-[8px] px-3 text-[13px] font-semibold text-[#061426] focus:outline-none"
                        />
                        <div className="w-full sm:w-[190px] h-[38px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-2 flex items-center gap-2">
                          <select
                            value={oc.currency}
                            onChange={(e) =>
                              setOtherCharges((prev) =>
                                prev.map((x) =>
                                  x.id === oc.id
                                    ? { ...x, currency: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="bg-[#f2f5fa] rounded px-1.5 py-0.5 font-mono text-[12px] font-medium text-[#061426] focus:outline-none cursor-pointer"
                          >
                            {CURRENCIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            step="any"
                            min={0}
                            value={oc.amount}
                            onChange={(e) =>
                              setOtherCharges((prev) =>
                                prev.map((x) =>
                                  x.id === oc.id
                                    ? { ...x, amount: e.target.value }
                                    : x
                                )
                              )
                            }
                            dir="ltr"
                            className="flex-1 min-w-0 bg-transparent font-mono text-[13px] font-medium text-[#061426] text-right focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveOtherCharge(oc.id)}
                          aria-label={t("Remove charge", "حذف البند")}
                          className="w-[34px] h-[38px] rounded-[8px] border border-[#d0d9e6] bg-white hover:bg-rose-50 hover:text-[#b42318] text-[#4e5e75] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleAddOtherCharge}
                  className="self-start px-[12px] py-[8px] rounded-[8px] border border-dashed border-[#aabacf] hover:border-[#0050c4] hover:bg-[#eef6ff]/50 text-[13px] font-semibold text-[#0050c4] transition-colors cursor-pointer"
                >
                  {t("+ Other charge", "+ بند آخر")}
                </button>
              </div>

              {/* ── PROVIDER NOTES ── */}
              <div className="flex flex-col gap-[6px]">
                <label className="text-[13px] font-semibold leading-[18px] text-[#4e5e75]">
                  {t("Provider notes", "ملاحظات مقدم الخدمة")}
                </label>
                <textarea
                  rows={2}
                  value={providerNotes}
                  onChange={(e) => setProviderNotes(e.target.value)}
                  placeholder={t(
                    "Weekly sailing; space confirmed for 3 containers.",
                    "إبحار أسبوعي؛ تم تأكيد المساحة لـ 3 حاويات."
                  )}
                  className="w-full min-h-[68px] bg-[#f2f5fa]/65 border border-[#d0d9e6] focus:border-[#0062e6] focus:bg-white rounded-[8px] p-[12px] text-[14px] font-medium leading-[22px] text-[#061426] focus:outline-none resize-y"
                />
              </div>

              {/* ── STICKY ACTION BAR (Save draft + Submit offer) ── */}
              <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-[24px] px-4 sm:px-[24px] py-3 pb-[max(12px,env(safe-area-inset-bottom))] bg-white/92 backdrop-blur-md border-t border-[#d0d9e6]/70 grid grid-cols-2 gap-[12px]">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="h-[42px] px-[18px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] active:scale-[0.99] text-white text-[14px] font-bold flex items-center justify-center gap-[8px] shadow-[2px_8px_14px_rgba(10,31,61,0.12)] transition-all cursor-pointer"
                >
                  <img
                    src={providerRfqAsset("icon-save-draft.svg")}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px] shrink-0"
                  />
                  <span>{t("Save draft", "حفظ المسودة")}</span>
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-[42px] px-[18px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] active:scale-[0.99] disabled:opacity-60 text-[#061529] text-[14px] font-bold flex items-center justify-center gap-[8px] shadow-[2px_8px_14px_rgba(241,160,55,0.22)] transition-all cursor-pointer"
                >
                  <img
                    src={providerRfqAsset("icon-submit-offer.svg")}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px] shrink-0"
                  />
                  <span>
                    {isSubmitting
                      ? t("Submitting…", "جارٍ الإرسال…")
                      : t("Submit offer", "إرسال العرض")}
                  </span>
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
