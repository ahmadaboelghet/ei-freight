/**
 * @file src/pages/dashboard/provider/ProviderRfqDetailOfferComposer.tsx
 * @description 100% Figma-matched Provider (Glass) / RFQ Detail + Offer States (P4)
 *              (Figma sections 1393:13995 & 1393:15471 EN + AR):
 *              - Submitted Offers List View (#3, #2, #1 independent offers with Edit & Withdraw)
 *              - Withdraw Offer Confirmation Dialog ("Withdraw this quotation?")
 *              - Pricing Locked states (Account gate & Final Call closed)
 *              - Selected / In Execution Shipment Tracking card (ATD, ETA, B/L release)
 *              - Multi-container FCL Price Board + Single-Price Mode (Air / Road / Sea LCL)
 *              - Real Firestore quote persistence + localStorage draft autosave
 */

import React, { useState, useMemo, useEffect, useRef } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import {
  ProviderMatchedRfq,
  ProviderQuoteDetail,
  ProviderAdditionalCharge,
} from "./types";
import { providerRfqAsset } from "./providerRfqAssets";
import { ProviderRfqSummaryModal } from "./ProviderRfqSummaryModal";
import {
  RequestUpdateCard,
  OfferRevisionBadge,
  ReconfirmOfferDialog,
  ReviewUpdatedOfferDialog,
  OfferHistoryDialog,
  RequestVersionHistoryDialog,
} from "./ProviderRequestAmendmentModals";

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

const AIRLINES = [
  "Airline A",
  "EgyptAir Cargo",
  "Turkish Cargo",
  "Emirates SkyCargo",
  "Qatar Airways Cargo",
  "Lufthansa Cargo",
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
  onWithdrawQuote?: (rfqId: string, quoteId: string) => Promise<void> | void;
  onUpdateTracking?: (
    rfqId: string,
    tracking: NonNullable<ProviderMatchedRfq["tracking"]>
  ) => Promise<void> | void;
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
        idx === 0 ? String(rfq.quote?.freightRate || 1980) : "1450",
      dischargePrimaryCurrency: "USD",
      dischargePrimaryRate: idx === 0 ? "150" : "120",
      dischargeSecondaryCurrency: "EGP",
      dischargeSecondaryRate: idx === 0 ? "1500" : "1200",
    }));
  }

  const raw = (rfq.containerType || "40' HC").trim();
  const parts = raw
    .split(/[·,+]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length > 0) {
    return parts.map((part, idx) => {
      const m = part.match(/^(\d+)\s*[×xX]\s*(.+)$/);
      const qty = m ? Math.max(1, parseInt(m[1], 10)) : idx === 0 ? 2 : 1;
      const lbl = m
        ? m[2].trim()
        : part.replace(/^40HC$/i, "40' HC").replace(/^20GP$/i, "20' GP");
      return {
        id: `ctr-${idx}`,
        label: lbl,
        quantity: qty,
        freightCurrency: "USD",
        freightRate:
          idx === 0 ? String(rfq.quote?.freightRate || 1980) : "1450",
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
  onWithdrawQuote,
  onUpdateTracking,
  onNavigateQuotes,
}: ProviderRfqDetailOfferComposerProps) {
  const { lang, isArabic, t } = useLanguage();
  const { user } = useAuth();

  // Live clock tick for Final Call countdown
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (!rfq.finalCall?.endsAt) return;
    const endTime = new Date(rfq.finalCall.endsAt).getTime();
    if (!Number.isFinite(endTime)) return;
    const intervalMs = endTime - Date.now() < 3600_000 ? 1000 : 30_000;
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [rfq.finalCall?.endsAt]);

  const finalCallEndsMs = rfq.finalCall?.endsAt
    ? new Date(rfq.finalCall.endsAt).getTime()
    : null;
  const finalCallRemainingMs =
    finalCallEndsMs !== null && Number.isFinite(finalCallEndsMs)
      ? Math.max(0, finalCallEndsMs - nowMs)
      : null;

  const isAccountLocked =
    user?.status === "pending_approval" ||
    user?.status === "suspended" ||
    user?.status === "blocked";
  const isFinalCallClosed = Boolean(
    rfq.finalCallClosed ||
      rfq.finalCall?.status === "closed" ||
      (finalCallRemainingMs !== null && finalCallRemainingMs <= 0) ||
      rfq.deadlineDays <= 0
  );
  const isSelectedExecution = rfq.quote?.status === "selected";
  const isPricingLocked = isAccountLocked || isFinalCallClosed || isSelectedExecution;

  // Interactive Tracking / B/L editor state (for selected/awarded offers)
  const [localTracking, setLocalTracking] = useState<
    NonNullable<ProviderMatchedRfq["tracking"]>
  >(() => ({
    status: rfq.tracking?.status || "departed",
    atdOrEtd: rfq.tracking?.atdOrEtd || "02 Nov 2026",
    plannedEtd: rfq.tracking?.plannedEtd || rfq.quote?.etd || "01 Nov 2026",
    etaOrAta: rfq.tracking?.etaOrAta || "22 Nov 2026",
    blStatus: rfq.tracking?.blStatus || "pending",
    blDate: rfq.tracking?.blDate || "",
  }));
  const [isEditingTracking, setIsEditingTracking] = useState(false);
  const [savingTracking, setSavingTracking] = useState(false);

  const isSinglePriceMode =
    rfq.mode === "air" ||
    rfq.mode === "road" ||
    rfq.shipmentType?.toUpperCase() === "LCL";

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

  // ── Offers & View Mode State ──
  const draftKey = `spider_provider_offer_draft_${rfq.id}`;

  const [localOffers, setLocalOffers] = useState<ProviderQuoteDetail[]>(() => {
    if (rfq.myQuotes && rfq.myQuotes.length > 0) return rfq.myQuotes;
    return rfq.quote ? [rfq.quote] : [];
  });

  // If the RFQ already has submitted offers (or pricing is locked), default to the Submitted Offers view!
  const [viewMode, setViewMode] = useState<"offers" | "composer">(() =>
    (rfq.myQuotes && rfq.myQuotes.length > 0) || rfq.hasSubmitted || isPricingLocked
      ? "offers"
      : "composer"
  );
  const [expandedOfferId, setExpandedOfferId] = useState<string | null>(
    () => rfq.myQuotes?.[0]?.id || rfq.quote?.id || null
  );
  const [withdrawTarget, setWithdrawTarget] = useState<{
    offer: ProviderQuoteDetail;
    indexNum: number;
  } | null>(null);
  const [wasWithdrawnBanner, setWasWithdrawnBanner] = useState(false);

  const [editingOfferId, setEditingOfferId] = useState<string | null>(
    rfq.quote?.id || null
  );
  const [offersExpanded, setOffersExpanded] = useState(false);

  // Composer Fields
  const [routingType, setRoutingType] = useState<"direct" | "transit">(
    rfq.quote?.routingType || "direct"
  );
  const [serviceType, setServiceType] = useState<"liner" | "nvocc">(
    rfq.quote?.serviceType || "liner"
  );
  const [shippingLine, setShippingLine] = useState<string>(
    rfq.quote?.shippingLine ||
      (rfq.mode === "air" ? "Airline A" : "Shipping Line A")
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
    rfq.quote?.vesselName ||
      (rfq.mode === "air" ? "Direct flight" : "MSC Aurora")
  );
  const [etd, setEtd] = useState<string>(rfq.quote?.etd || "2026-11-01");
  const [transitDays, setTransitDays] = useState<string>(
    String(rfq.quote?.transitDays || (rfq.mode === "air" ? 1 : 21))
  );
  const [freeTimeDays, setFreeTimeDays] = useState<string>(
    String(rfq.quote?.freeTimeDays || (rfq.mode === "air" ? 3 : 14))
  );
  const [validUntil, setValidUntil] = useState<string>(
    rfq.quote?.validUntil || "2026-11-04"
  );

  // Multi-container FCL state
  const [containerRows, setContainerRows] = useState<ContainerPriceRowState[]>(
    () => getDefaultContainers(rfq)
  );

  // Single-price mode (Air / Road / Sea LCL)
  const [singleCurrency, setSingleCurrency] = useState<string>(
    rfq.quote?.currency || "USD"
  );
  const [singleFreightPrice, setSingleFreightPrice] = useState<string>(
    String(rfq.quote?.freightRate || (rfq.mode === "air" ? "1240.00" : "1650.00"))
  );

  // Additional charges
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
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [reconfirmTarget, setReconfirmTarget] = useState<{
    offer: ProviderQuoteDetail;
    indexNum: number;
  } | null>(null);
  const [historyTarget, setHistoryTarget] = useState<{
    offer: ProviderQuoteDetail;
    indexNum: number;
  } | null>(null);
  const [showRequestVersionHistory, setShowRequestVersionHistory] =
    useState(false);
  const [pendingAmendedSubmit, setPendingAmendedSubmit] = useState<{
    payload: ProviderQuoteDetail;
    prevOffer: ProviderQuoteDetail;
    indexNum: number;
    changes: Array<{ field: string; previous: string; updated: string }>;
  } | null>(null);

  // Re-sync when switching RFQs
  useEffect(() => {
    const initialOffers =
      rfq.myQuotes && rfq.myQuotes.length > 0
        ? rfq.myQuotes
        : rfq.quote
        ? [rfq.quote]
        : [];
    setLocalOffers(initialOffers);
    setViewMode(
      initialOffers.length > 0 || isPricingLocked ? "offers" : "composer"
    );
    setExpandedOfferId(initialOffers[0]?.id || null);
    setWasWithdrawnBanner(false);
    setReconfirmTarget(null);
    setHistoryTarget(null);
    setShowRequestVersionHistory(false);
    setPendingAmendedSubmit(null);

    setEditingOfferId(rfq.quote?.id || null);
    setRoutingType(rfq.quote?.routingType || "direct");
    setServiceType(rfq.quote?.serviceType || "liner");
    setShippingLine(
      rfq.quote?.shippingLine ||
        (rfq.mode === "air" ? "Airline A" : "Shipping Line A")
    );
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
    setVesselName(
      rfq.quote?.vesselName ||
        (rfq.mode === "air" ? "Direct flight" : "MSC Aurora")
    );
    setEtd(rfq.quote?.etd || "2026-11-01");
    setTransitDays(
      String(rfq.quote?.transitDays || (rfq.mode === "air" ? 1 : 21))
    );
    setFreeTimeDays(
      String(rfq.quote?.freeTimeDays || (rfq.mode === "air" ? 3 : 14))
    );
    setValidUntil(rfq.quote?.validUntil || "2026-11-04");
    setContainerRows(getDefaultContainers(rfq));
    setSingleCurrency(rfq.quote?.currency || "USD");
    setSingleFreightPrice(
      String(rfq.quote?.freightRate || (rfq.mode === "air" ? "1240.00" : "1650.00"))
    );
    setOtherCharges([]);
    setProviderNotes(
      rfq.quote?.carrierNotes ||
        (isArabic
          ? "إبحار أسبوعي؛ تم تأكيد المساحة لـ 3 حاويات."
          : "Weekly sailing; space confirmed for 3 containers.")
    );
    setLocalTracking({
      status: rfq.tracking?.status || "departed",
      atdOrEtd: rfq.tracking?.atdOrEtd || "02 Nov 2026",
      plannedEtd: rfq.tracking?.plannedEtd || rfq.quote?.etd || "01 Nov 2026",
      etaOrAta: rfq.tracking?.etaOrAta || "22 Nov 2026",
      blStatus: rfq.tracking?.blStatus || "pending",
      blDate: rfq.tracking?.blDate || "",
    });
    setIsEditingTracking(false);

    // Restore local draft if no offer has been submitted yet on this RFQ
    if (initialOffers.length === 0) {
      try {
        const rawDraft = localStorage.getItem(`spider_provider_draft_${rfq.id}`);
        if (rawDraft) {
          const parsed = JSON.parse(rawDraft);
          if (parsed.routingType) setRoutingType(parsed.routingType);
          if (parsed.serviceType) setServiceType(parsed.serviceType);
          if (parsed.shippingLine) setShippingLine(parsed.shippingLine);
          if (parsed.departurePort) setDeparturePort(parsed.departurePort);
          if (parsed.arrivalPort) setArrivalPort(parsed.arrivalPort);
          if (parsed.vesselName !== undefined) setVesselName(parsed.vesselName);
          if (parsed.etd) setEtd(parsed.etd);
          if (parsed.transitDays) setTransitDays(parsed.transitDays);
          if (parsed.freeTimeDays) setFreeTimeDays(parsed.freeTimeDays);
          if (parsed.validUntil) setValidUntil(parsed.validUntil);
          if (parsed.providerNotes !== undefined) setProviderNotes(parsed.providerNotes);
          if (parsed.savedAt) setDraftSavedAt(parsed.savedAt);
        }
      } catch {
        // Ignore malformed local draft
      }
    }
  }, [rfq.id]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  // ── Live Totals ──
  const freightTotalsByCurrency = useMemo(() => {
    if (isSinglePriceMode) {
      return { [singleCurrency]: parseNumeric(singleFreightPrice) };
    }
    const map: Record<string, number> = {};
    for (const row of containerRows) {
      const sub = parseNumeric(row.freightRate) * row.quantity;
      map[row.freightCurrency] = (map[row.freightCurrency] || 0) + sub;
    }
    return map;
  }, [isSinglePriceMode, singleCurrency, singleFreightPrice, containerRows]);

  const dischargeTotalsByCurrency = useMemo(() => {
    if (isSinglePriceMode) return {};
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
  }, [isSinglePriceMode, containerRows]);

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
  const handleCopySummary = () => {
    setShowSummaryModal(true);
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
    if (isPricingLocked) return;
    setEditingOfferId(null);
    setVesselName(rfq.mode === "air" ? "Direct flight" : "");
    setProviderNotes("");
    setViewMode("composer");
  };

  const handleLoadExistingOffer = (offer: ProviderQuoteDetail) => {
    if (isPricingLocked) return;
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
    setSingleFreightPrice(String(offer.freightRate || "1240.00"));
    setProviderNotes(offer.carrierNotes || "");
    setOffersExpanded(false);
    setViewMode("composer");
  };

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget) return;
    const targetId = withdrawTarget.offer.id;
    const remaining = localOffers.filter((o) => o.id !== targetId);
    setLocalOffers(remaining);
    setWithdrawTarget(null);
    if (remaining.length === 0) {
      setWasWithdrawnBanner(true);
    } else {
      setExpandedOfferId(remaining[0].id || null);
    }
    if (targetId && onWithdrawQuote) {
      try {
        await onWithdrawQuote(rfq.id, targetId);
      } catch (err) {
        console.warn("Failed to persist quote withdrawal:", err);
      }
    }
    showToast(t("Offer withdrawn.", "تم سحب العرض."));
  };

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTracking(true);
    try {
      await onUpdateTracking?.(rfq.id, localTracking);
      setIsEditingTracking(false);
      showToast(
        t(
          "Shipment dates & B/L status updated.",
          "تم تحديث تواريخ الشحنة وحالة البوليصة."
        )
      );
    } catch {
      showToast(
        t(
          "Could not save tracking update. Please try again.",
          "تعذر حفظ التحديث. حاول مرة أخرى."
        )
      );
    } finally {
      setSavingTracking(false);
    }
  };

  const handleConfirmReconfirm = async () => {
    if (!reconfirmTarget) return;
    const reqVer = rfq.versionNumber || 2;
    const updatedOffer: ProviderQuoteDetail = {
      ...reconfirmTarget.offer,
      revisionStatus: "reconfirmed",
      reconfirmedVersion: reqVer,
      reconfirmedAt: new Date().toISOString(),
      submittedAgainstVersion: reqVer,
    };
    setLocalOffers((prev) =>
      prev.map((o) => (o.id === updatedOffer.id ? updatedOffer : o))
    );
    setReconfirmTarget(null);
    try {
      await onSubmitQuote(rfq.id, updatedOffer);
    } catch {
      // Demo/local fallback already updated localOffers
    }
    showToast(
      t(
        `Offer #${String(reconfirmTarget.indexNum).padStart(2, "0")} reconfirmed for Request V${String(reqVer).padStart(2, "0")}.`,
        `تمت إعادة تأكيد العرض #${String(reconfirmTarget.indexNum).padStart(2, "0")} للطلب V${String(reqVer).padStart(2, "0")}.`
      )
    );
  };

  const executeSubmitOffer = async (offerPayload: ProviderQuoteDetail) => {
    setIsSubmitting(true);
    try {
      await onSubmitQuote(rfq.id, offerPayload);
      setLocalOffers((prev) => [
        offerPayload,
        ...prev.filter((o) => o.id !== offerPayload.id),
      ]);
      setEditingOfferId(offerPayload.id || null);
      setExpandedOfferId(offerPayload.id || null);
      setWasWithdrawnBanner(false);
      setPendingAmendedSubmit(null);
      setViewMode("offers");
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Ignore storage errors
      }
      showToast(
        offerPayload.revisionStatus === "updated"
          ? t(
              `Updated offer V${String(offerPayload.offerVersion || 2).padStart(2, "0")} submitted.`,
              `تم إرسال العرض المُحدَّث V${String(offerPayload.offerVersion || 2).padStart(2, "0")}.`
            )
          : t("Offer submitted successfully.", "تم إرسال العرض بنجاح.")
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

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPricingLocked) return;
    if (primaryFreightTotal <= 0) {
      showToast(
        t(
          "Please enter a valid freight rate before submitting.",
          "يرجى إدخال سعر شحن صحيح قبل الإرسال."
        )
      );
      return;
    }

    const usdDischarge = dischargeTotalsByCurrency["USD"] || 0;
    const usdAdditional = additionalChargesList
      .filter((c) => c.currency === primaryFreightCurrency)
      .reduce((acc, c) => acc + c.amount, 0);

    const prevOffer = editingOfferId
      ? localOffers.find((o) => o.id === editingOfferId)
      : undefined;
    const prevVersion = prevOffer?.offerVersion || 1;
    const isAmendedEdit = Boolean(rfq.amendment && prevOffer);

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
      offerVersion: isAmendedEdit ? prevVersion + 1 : prevVersion,
      submittedAgainstVersion: rfq.versionNumber || 1,
      revisionStatus: isAmendedEdit ? "updated" : prevOffer?.revisionStatus,
      history: prevOffer
        ? [
            {
              version: isAmendedEdit ? prevVersion + 1 : prevVersion,
              price: primaryFreightTotal + usdDischarge + usdAdditional,
              currency: primaryFreightCurrency,
              arrivalPort: arrivalPort || "Port Said",
              transitDays: Math.max(1, parseInt(transitDays, 10) || 21),
              metaEn: `Submitted for Request V${String(rfq.versionNumber || 2).padStart(2, "0")}`,
              metaAr: `تم التقديم للطلب الإصدار ${String(rfq.versionNumber || 2).padStart(2, "0")}`,
              isCurrent: true,
            },
            ...(prevOffer.history
              ? prevOffer.history.map((h) => ({ ...h, isCurrent: false }))
              : [
                  {
                    version: prevVersion,
                    price: prevOffer.totalPrice,
                    currency: prevOffer.currency || "USD",
                    arrivalPort: prevOffer.arrivalPort || "Alexandria",
                    transitDays: prevOffer.transitDays,
                    metaEn: "Submitted against Request V01",
                    metaAr: "مُقدَّم للطلب الإصدار 01",
                    isCurrent: false,
                  },
                ]),
          ]
        : undefined,
    };

    if (isAmendedEdit && prevOffer) {
      const changes: Array<{ field: string; previous: string; updated: string }> = [];
      if (prevOffer.totalPrice !== offerPayload.totalPrice) {
        changes.push({
          field: t("Total Price", "السعر الإجمالي"),
          previous: `${prevOffer.currency || "USD"} ${prevOffer.totalPrice.toLocaleString()}`,
          updated: `${offerPayload.currency || "USD"} ${offerPayload.totalPrice.toLocaleString()}`,
        });
      }
      if ((prevOffer.arrivalPort || "") !== (offerPayload.arrivalPort || "")) {
        changes.push({
          field: t("Arrival Port", "ميناء الوصول"),
          previous: prevOffer.arrivalPort || "—",
          updated: offerPayload.arrivalPort || "—",
        });
      }
      if ((prevOffer.departurePort || "") !== (offerPayload.departurePort || "")) {
        changes.push({
          field: t("Departure Port", "ميناء المغادرة"),
          previous: prevOffer.departurePort || "—",
          updated: offerPayload.departurePort || "—",
        });
      }
      if (prevOffer.transitDays !== offerPayload.transitDays) {
        changes.push({
          field: t("Transit Days", "أيام العبور"),
          previous: `${prevOffer.transitDays} ${t("days", "يوم")}`,
          updated: `${offerPayload.transitDays} ${t("days", "يوم")}`,
        });
      }
      if (prevOffer.validUntil !== offerPayload.validUntil) {
        changes.push({
          field: t("Offer Valid Until", "صالح حتى"),
          previous: prevOffer.validUntil || "—",
          updated: offerPayload.validUntil || "—",
        });
      }
      if ((prevOffer.carrierNotes || "") !== (offerPayload.carrierNotes || "")) {
        changes.push({
          field: t("Notes", "ملاحظات"),
          previous: prevOffer.carrierNotes || "—",
          updated: offerPayload.carrierNotes || "—",
        });
      }
      if (changes.length === 0) {
        changes.push({
          field: t("Offer Revision", "تحديث العرض"),
          previous: `V${String(prevVersion).padStart(2, "0")}`,
          updated: `V${String(prevVersion + 1).padStart(2, "0")}`,
        });
      }
      const idx = localOffers.findIndex((o) => o.id === prevOffer.id);
      setPendingAmendedSubmit({
        payload: offerPayload,
        prevOffer,
        indexNum: idx >= 0 ? idx + 1 : 1,
        changes,
      });
      return;
    }

    await executeSubmitOffer(offerPayload);
  };

  const handleAddOtherCharge = () => {
    setOtherCharges((prev) => [
      ...prev,
      { id: `oc-${Date.now()}`, label: "", currency: "USD", amount: "0.00" },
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

  const subtypeLabel =
    rfq.shipmentType ||
    (rfq.mode === "sea" ? "FCL" : rfq.mode === "road" ? "FTL" : "Air");
  const operationLabel =
    rfq.operationType === "export"
      ? t("Export", "تصدير")
      : t("Import", "استيراد");

  const equipmentSummary =
    rfq.mode === "air"
      ? rfq.containerType || t("6 cartons · 2.1 CBM", "6 كراتين · 2.1 م³")
      : containerRows.map((c) => `${c.quantity} × ${c.label}`).join(" · ");

  const countdownText = useMemo(() => {
    if (finalCallRemainingMs !== null) {
      if (finalCallRemainingMs <= 0) return t("Closed", "مغلق");
      const totalSecs = Math.floor(finalCallRemainingMs / 1000);
      const d = Math.floor(totalSecs / 86400);
      const h = Math.floor((totalSecs % 86400) / 3600);
      const m = Math.floor((totalSecs % 3600) / 60);
      const s = totalSecs % 60;
      if (d > 0) return `${d} d ${String(h).padStart(2, "0")} h`;
      if (h > 0) return `${h} h ${String(m).padStart(2, "0")} m`;
      return `${m} m ${String(s).padStart(2, "0")} s`;
    }
    return `${rfq.deadlineDays || 2} d 04 h`;
  }, [finalCallRemainingMs, rfq.deadlineDays, t]);
  const hasAnyOffer = localOffers.length > 0;
  const rfqDocuments =
    rfq.documents && rfq.documents.length > 0
      ? rfq.documents
      : [{ name: "Packing list.pdf", sizeLabel: "240 KB" }];

  return (
    <div
      className="w-full relative flex flex-col"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {/* ── Toast Notification Overlay (Dark Navy pill matching Figma 1393:15472) ── */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 end-5 z-[60] max-w-sm bg-[#061529] text-white px-4 py-3 rounded-[10px] border border-white/15 shadow-[0_16px_36px_rgba(3,13,31,0.38)] flex items-center gap-3 text-[13px] font-semibold"
        >
          <span className="text-emerald-400 font-bold">✓</span>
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
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-[#94aac8] hover:text-white font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* ── Withdraw Offer Confirmation Modal (1393:16286) ── */}
      {withdrawTarget && (
        <div className="fixed inset-0 z-[70] bg-[#061529]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[440px] bg-white rounded-[20px] p-6 sm:p-7 shadow-[0_28px_64px_rgba(6,20,38,0.35)] border border-[#d0d9e6] flex flex-col gap-4">
            <h3 className="text-[19px] font-extrabold text-[#061426]">
              {t("Withdraw this quotation?", "سحب هذا العرض؟")}
            </h3>
            <p className="text-[13.5px] font-medium text-[#4e5e75] leading-[20px]">
              {t(
                `Offer #${withdrawTarget.indexNum} will be withdrawn from ${rfq.id} and no longer considered. Your other offers are not affected.`,
                `سيتم سحب العرض #${withdrawTarget.indexNum} من الطلب ${rfq.id} ولن يُؤخذ في الاعتبار. لن تتأثر عروضك الأخرى.`
              )}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setWithdrawTarget(null)}
                className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13.5px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
              >
                {t("Keep offer", "الإبقاء على العرض")}
              </button>
              <button
                type="button"
                onClick={handleConfirmWithdraw}
                className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#b42318] text-[13.5px] font-bold text-[#b42318] hover:bg-rose-50 cursor-pointer"
              >
                {t("Withdraw offer", "سحب العرض")}
              </button>
            </div>
          </div>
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
                  "Search by RFQ, route, or cargo…",
                  "ابحث برقم الطلب أو المسار أو البضاعة…"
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
              LEFT / START PANE: SHIPMENT INTELLIGENCE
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
                      isSelectedExecution
                        ? "bg-[#e8f7ee]"
                        : hasAnyOffer
                        ? "bg-[#f3ece7]"
                        : "bg-[#e8edf4]"
                    }`}
                  >
                    <span
                      className={`w-[6px] h-[6px] shrink-0 ${
                        isSelectedExecution
                          ? "bg-[#1f9d55]"
                          : hasAnyOffer
                          ? "bg-[#c4a28b]"
                          : "bg-[#8a6fdc]"
                      }`}
                    />
                    <span
                      className={`text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase ${
                        isSelectedExecution
                          ? "text-[#13734d]"
                          : hasAnyOffer
                          ? "text-[#6e523f]"
                          : "text-[#5b3fb0]"
                      }`}
                    >
                      {isSelectedExecution
                        ? t("IN EXECUTION", "قيد التنفيذ")
                        : hasAnyOffer
                        ? t("SUBMITTED", "تم التقديم")
                        : t("AWAITING YOUR OFFER", "بانتظار عرضك")}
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
                      {modeShort}
                      {rfq.mode !== "air" ? ` · ${subtypeLabel}` : ""} ·{" "}
                      {operationLabel}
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

            {rfq.amendment && (
              <RequestUpdateCard
                rfq={rfq}
                onOpenVersionHistory={() => setShowRequestVersionHistory(true)}
              />
            )}

            {/* Route Intelligence Glass Card */}
            <div
              className="rounded-[18px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] overflow-hidden"
              style={{
                backgroundImage:
                  "linear-gradient(166.5deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
              }}
            >
              <div className="px-[16px] pt-[14px] pb-[12px] flex flex-col gap-[12px]">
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
                        {rfq.mode === "air"
                          ? modeShort
                          : `${modeShort} · ${subtypeLabel}`}
                      </span>
                    </div>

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

                {/* Key Facts Strip */}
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
                        {rfq.mode === "air"
                          ? t("Packages", "الطرود")
                          : t("Equipment", "المعدات")}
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
                {rfq.mode !== "air" && (
                  <div className="flex items-center gap-[12px] py-[7px] sm:pe-4 border-b border-[#d0d9e6]">
                    <span className="w-[130px] shrink-0 font-medium text-[#4e5e75]">
                      {t("FCL service", "خدمة FCL")}
                    </span>
                    <span className="flex-1 min-w-0 font-bold text-[#061426] truncate">
                      {rfq.servicePreference ||
                        t("Liner or NVOCC", "خط ملاحي أو NVOCC")}
                    </span>
                  </div>
                )}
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
              RIGHT / END PANE: QUOTATION TERMINAL
          ═══════════════════════════════════════════════════════════ */}
          <section
            className="backdrop-blur-[14px] border-t lg:border-t-0 lg:border-s border-white/95 shadow-[0px_24px_48px_rgba(3,13,31,0.2)] px-4 sm:px-[24px] pt-[20px] pb-[20px] flex flex-col gap-[14px]"
            style={{
              backgroundImage:
                "linear-gradient(132deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.88) 100%)",
            }}
          >
            {/* ── SELECTED / IN EXECUTION: SHIPMENT TRACKING CARD (4235:195861) ── */}
            {isSelectedExecution && (
              <div className="bg-white/90 border border-[#d0d9e6] rounded-[16px] p-[18px] shadow-[2px_8px_22px_rgba(10,31,61,0.06)] flex flex-col gap-[14px]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Shipment dates", "تواريخ الشحنة")}
                    </h3>
                    <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8f1ff] text-[#0050c4] text-[11px] font-bold uppercase tracking-[0.6px]">
                      <span className="w-[6px] h-[6px] bg-[#0062e6]" />
                      {localTracking.status === "arrived"
                        ? t("ARRIVED", "وصلت")
                        : localTracking.status === "scheduled"
                        ? t("SCHEDULED", "مجدولة")
                        : t("DEPARTED", "غادرت")}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingTracking((v) => !v)}
                    className="h-[30px] px-3 rounded-[8px] border border-[#aabacf] bg-white hover:border-[#061529] text-[12px] font-bold text-[#061426] cursor-pointer"
                  >
                    {isEditingTracking
                      ? t("Cancel", "إلغاء")
                      : t("Update dates / B/L", "تحديث التواريخ / البوليصة")}
                  </button>
                </div>

                {isEditingTracking ? (
                  <form
                    onSubmit={handleSaveTracking}
                    className="flex flex-col gap-3 pt-1"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                          {t("Shipment Status", "حالة الشحنة")}
                        </span>
                        <select
                          value={localTracking.status}
                          onChange={(e) =>
                            setLocalTracking((prev) => ({
                              ...prev,
                              status: e.target.value as
                                | "scheduled"
                                | "departed"
                                | "arrived",
                            }))
                          }
                          className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
                        >
                          <option value="scheduled">
                            {t("Scheduled", "مجدولة")}
                          </option>
                          <option value="departed">
                            {t("Departed", "غادرت")}
                          </option>
                          <option value="arrived">
                            {t("Arrived", "وصلت")}
                          </option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                          {t("B/L Release Status", "حالة بوليصة الشحن")}
                        </span>
                        <select
                          value={localTracking.blStatus}
                          onChange={(e) =>
                            setLocalTracking((prev) => ({
                              ...prev,
                              blStatus: e.target.value as "pending" | "released",
                            }))
                          }
                          className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
                        >
                          <option value="pending">
                            {t("Pending release", "بانتظار الإصدار")}
                          </option>
                          <option value="released">
                            {t("Released", "صادرة")}
                          </option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                          {t("Departure · ATD / ETD", "المغادرة · ATD / ETD")}
                        </span>
                        <input
                          type="text"
                          value={localTracking.atdOrEtd}
                          onChange={(e) =>
                            setLocalTracking((prev) => ({
                              ...prev,
                              atdOrEtd: e.target.value,
                            }))
                          }
                          className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                          {t("Arrival · ETA / ATA", "الوصول · ETA / ATA")}
                        </span>
                        <input
                          type="text"
                          value={localTracking.etaOrAta}
                          onChange={(e) =>
                            setLocalTracking((prev) => ({
                              ...prev,
                              etaOrAta: e.target.value,
                            }))
                          }
                          className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
                        />
                      </label>
                      {localTracking.blStatus === "released" && (
                        <label className="flex flex-col gap-1 sm:col-span-2">
                          <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                            {t("B/L Release Date", "تاريخ إصدار البوليصة")}
                          </span>
                          <input
                            type="text"
                            placeholder="18 Nov 2026"
                            value={localTracking.blDate || ""}
                            onChange={(e) =>
                              setLocalTracking((prev) => ({
                                ...prev,
                                blDate: e.target.value,
                              }))
                            }
                            className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
                          />
                        </label>
                      )}
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={savingTracking}
                        className="h-[34px] px-4 rounded-[8px] bg-[#061529] hover:bg-[#0d2444] text-[12.5px] font-bold text-white cursor-pointer disabled:opacity-60"
                      >
                        {savingTracking
                          ? t("Saving...", "جاري الحفظ...")
                          : t("Save tracking update", "حفظ التحديث")}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 border-b border-[#e8edf4]">
                      <div>
                        <p className="text-[12px] font-medium text-[#4e5e75]">
                          {t("Departure · ATD", "المغادرة · ATD")}
                        </p>
                        <p className="text-[14px] font-extrabold text-[#061426] mt-0.5">
                          {localTracking.atdOrEtd}
                        </p>
                        <p className="text-[12px] font-medium text-[#4e5e75]">
                          {t("Actual · planned", "فعلي · مخطط")}{" "}
                          {localTracking.plannedEtd || "01 Nov 2026"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[12px] font-medium text-[#4e5e75]">
                          {t("Arrival · ETA", "الوصول · ETA")}
                        </p>
                        <p className="text-[14px] font-extrabold text-[#061426] mt-0.5">
                          {localTracking.etaOrAta}
                        </p>
                        <p className="text-[12px] font-medium text-[#4e5e75]">
                          {t("Estimated", "تقديري")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-medium text-[#4e5e75]">
                          {t("B/L release status", "حالة إصدار بوليصة الشحن")}
                        </p>
                        <p className="text-[13.5px] font-bold text-[#061426] mt-0.5">
                          {localTracking.blStatus === "pending"
                            ? t("Pending release", "بانتظار الإصدار")
                            : t(
                                `Released on ${localTracking.blDate || "18 Nov 2026"}`,
                                `صدرت بتاريخ ${localTracking.blDate || "18 نوفمبر 2026"}`
                              )}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[11px] font-bold uppercase tracking-[0.6px] ${
                          localTracking.blStatus === "pending"
                            ? "bg-[#fff4dc] text-[#8a5a00]"
                            : "bg-[#e8f7ee] text-[#13734d]"
                        }`}
                      >
                        <span
                          className={`w-[6px] h-[6px] ${
                            localTracking.blStatus === "pending"
                              ? "bg-[#8a5a00]"
                              : "bg-[#1f9d55]"
                          }`}
                        />
                        {localTracking.blStatus === "pending"
                          ? t("PENDING", "معلق")
                          : t("RELEASED", "صادرة")}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ── PRICING LOCKED: ACCOUNT GATE OR FINAL CALL CLOSED ── */}
            {isAccountLocked ? (
              <div className="bg-[#fffbeb] border border-[#f59e0b]/45 rounded-[14px] px-[18px] py-[14px] flex items-start gap-3">
                <span className="text-amber-600 text-lg leading-none">⚠</span>
                <div>
                  <p className="text-[14px] font-bold text-[#061426]">
                    {t("Offers locked", "العروض مقفولة")}
                  </p>
                  <p className="text-[13px] font-medium text-[#4e5e75] mt-0.5">
                    {user?.status === "suspended" || user?.status === "blocked"
                      ? t(
                          "Your provider account is currently restricted. Submitting or editing quotes is disabled.",
                          "حساب مقدم الخدمة مقيد حاليًا. تقديم أو تعديل العروض معطل."
                        )
                      : t(
                          "Your account is pending verification. Submitting or editing quotes is disabled.",
                          "حسابك قيد المراجعة. تقديم أو تعديل العروض معطل مؤقتًا."
                        )}
                  </p>
                </div>
              </div>
            ) : isFinalCallClosed && !isSelectedExecution ? (
              <div className="bg-[#061529] rounded-[14px] px-[18px] sm:px-[20px] py-[16px] flex items-center justify-between gap-[14px] text-white">
                <div className="flex items-center gap-[12px] min-w-0">
                  <img
                    src={providerRfqAsset("icon-final-call.svg")}
                    alt=""
                    width={24}
                    height={24}
                    className="w-[24px] h-[24px] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-white">
                      {t("Final call · Closed", "الجولة النهائية · مغلقة")}
                    </p>
                    <p className="text-[12.5px] font-medium text-[#94aac8] truncate">
                      {rfq.finalCall?.bestOfferSummary
                        ? t(
                            `Best commercial benchmark: ${rfq.finalCall.bestOfferSummary}`,
                            `أفضل معيار تجاري حالي: ${rfq.finalCall.bestOfferSummary}`
                          )
                        : t(
                            "Pricing window has closed. Offers are now under commercial review.",
                            "تم إغلاق نافذة التسعير. العروض الآن قيد المراجعة التجارية."
                          )}
                    </p>
                  </div>
                </div>
                <span className="text-[18px] sm:text-[20px] font-bold text-white shrink-0">
                  {t("Closed", "مغلق")}
                </span>
              </div>
            ) : !isSelectedExecution && (viewMode === "composer" || rfq.finalCall?.active) ? (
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
                    {rfq.finalCall?.bestOfferSummary
                      ? t(
                          `Best current benchmark: ${rfq.finalCall.bestOfferSummary}`,
                          `أفضل معيار تجاري حالي: ${rfq.finalCall.bestOfferSummary}`
                        )
                      : rfq.finalCall?.note ||
                        t(
                          "You can revise or withdraw until the Final Call closes.",
                          "يمكنك التعديل أو السحب حتى انتهاء الجولة النهائية."
                        )}
                  </p>
                </div>
                <div className="flex flex-col items-end shrink-0 whitespace-nowrap">
                  <span
                    className="font-mono font-semibold text-[22px] sm:text-[26px] leading-[30px] text-white"
                    dir="ltr"
                  >
                    {countdownText}
                  </span>
                  <span className="text-[12px] font-semibold leading-[16px] text-[#94aac8]">
                    {t("left", "متبقٍ")}
                  </span>
                </div>
              </div>
            ) : null}

            {/* Withdrawn Banner (1393:16447) */}
            {wasWithdrawnBanner && localOffers.length === 0 && (
              <div className="bg-[#eef2f7] border border-[#cbd5e1] rounded-[12px] px-4 py-3 flex items-center justify-between gap-3">
                <p className="text-[13px] font-semibold text-[#33445c]">
                  {t(
                    "Your offer was withdrawn. You can submit a new offer while the RFQ is open.",
                    "تم سحب عرضك. يمكنك تقديم عرض جديد طالما الطلب مفتوح."
                  )}
                </p>
                {!isPricingLocked && (
                  <button
                    type="button"
                    onClick={handleStartNewOffer}
                    className="text-[13px] font-bold text-[#0050c4] hover:underline shrink-0 cursor-pointer"
                  >
                    {t("+ Add New Offer", "+ إضافة عرض جديد")}
                  </button>
                )}
              </div>
            )}

            {/* ═══════════════════════════════════════════════════════════
                MODE A: SUBMITTED OFFERS LIST VIEW (1393:15472 / 4235:195861)
            ═══════════════════════════════════════════════════════════ */}
            {viewMode === "offers" && (
              <div className="flex flex-col gap-[14px]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#0f64ae]">
                      {t("Quotation terminal", "منصة التسعير")}
                    </span>
                    <h2 className="text-[20px] font-bold leading-[28px] tracking-[-0.1px] text-[#061426]">
                      {t("Offers", "العروض المقدمة")}
                    </h2>
                    <p className="text-[12.5px] font-medium text-[#4e5e75] mt-0.5">
                      {t(
                        "Each submitted offer is one independent route, service, schedule, and price.",
                        "كل عرض مقدم يمثل مسارًا وخدمة وجدولًا وسعرًا مستقلًا."
                      )}
                    </p>
                  </div>

                  {!isPricingLocked && (
                    <button
                      type="button"
                      onClick={handleStartNewOffer}
                      className="h-[40px] px-[18px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[14px] font-bold transition-all cursor-pointer whitespace-nowrap shadow-[0_2px_8px_rgba(241,160,55,0.28)]"
                    >
                      {t("+ Add New Offer", "+ إضافة عرض جديد")}
                    </button>
                  )}
                </div>

                {/* Benchmark · Best available rate (Figma 1716:14947 EN + AR) */}
                {localOffers.length > 0 && !isSelectedExecution && (
                  <div className="bg-gradient-to-r from-[#0c2340] to-[#14305a] border border-[#9cc2ff59] rounded-[14px] px-[20px] py-[18px] shadow-[0px_10px_24px_0px_#050f242e] flex flex-col gap-[10px] w-full">
                    <div className="flex flex-wrap items-center gap-[8px] w-full">
                      <img
                        src={providerRfqAsset("icon-info-light.svg")}
                        alt=""
                        className="size-[16px] shrink-0"
                      />
                      <span className="font-bold text-[11px] tracking-[0.66px] text-[#9cc2ff]">
                        {t(
                          "BEST AVAILABLE RATE · SHARED BY Spider",
                          "أفضل سعر متاح · من Spider"
                        )}
                      </span>
                      <span className="font-medium text-[12px] text-[#c9d6e8]">
                        {t("Today, 14:20", "اليوم، 14:20")}
                      </span>
                    </div>

                    <p className="font-extrabold text-[20px] sm:text-[22px] leading-[1.2] text-white">
                      {t(
                        "Best Available Rate — USD 3,850",
                        "أفضل سعر متاح — USD 3,850"
                      )}
                    </p>

                    <p className="font-semibold text-[14px] text-[#dce5f0]">
                      {t(
                        `Direct · ${rfq.origin.replace(" Port", "")} → ${rfq.destination.replace(" Port", "")} · 18 days`,
                        `مباشر · ${rfq.origin.replace("ميناء ", "")} ← ${rfq.destination.replace("ميناء ", "")} · 18 يومًا`
                      )}
                    </p>

                    <div className="flex flex-wrap gap-[6px]">
                      <span className="bg-[#ffffff24] border border-[#ffffff33] rounded-[8px] px-[10px] py-[5px] font-semibold text-[13px] text-white">
                        {t("All-in freight", "شحن شامل")}
                      </span>
                      <span className="bg-[#ffffff24] border border-[#ffffff33] rounded-[8px] px-[10px] py-[5px] font-semibold text-[13px] text-white">
                        {t(
                          "Includes origin THC",
                          "يشمل رسوم المناولة في ميناء الشحن"
                        )}
                      </span>
                    </div>

                    <div className="border-t border-[#ffffff24] pt-[10px] flex flex-wrap items-center justify-between gap-[12px] w-full">
                      <p className="font-medium text-[13px] text-[#dce5f0]">
                        {t(
                          `Your latest offer is ${localOffers[0].currency || "USD"} ${localOffers[0].totalPrice.toLocaleString("en-US")} (Offer #${localOffers.length}).`,
                          `آخر عرض قدّمته ${localOffers[0].currency || "USD"} ${localOffers[0].totalPrice.toLocaleString("en-US")} (العرض رقم ${localOffers.length}).`
                        )}
                      </p>
                      {!isPricingLocked && (
                        <button
                          type="button"
                          onClick={() => handleLoadExistingOffer(localOffers[0])}
                          className="h-[40px] px-[20px] rounded-[8px] bg-[#0c2340] hover:bg-[#133258] border-[1.5px] border-[#1c375c] text-white font-bold text-[14px] cursor-pointer transition-colors shrink-0"
                        >
                          {t("Revise offer", "تعديل العرض")}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {localOffers.length === 0 ? (
                  <div className="bg-white/80 border border-[#d0d9e6] rounded-[14px] p-8 text-center flex flex-col items-center gap-3">
                    <p className="text-[14px] font-bold text-[#061426]">
                      {t("No active offers on this RFQ", "لا توجد عروض نشطة على هذا الطلب")}
                    </p>
                    {!isPricingLocked && (
                      <button
                        type="button"
                        onClick={handleStartNewOffer}
                        className="h-[40px] px-5 rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[13.5px] font-bold cursor-pointer"
                      >
                        {t("+ Add New Offer", "+ إضافة عرض جديد")}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-[12px]">
                    {localOffers.map((offer, idx) => {
                      const offerNum = localOffers.length - idx;
                      const isExpanded = expandedOfferId === (offer.id || String(idx));
                      const isWin = offer.status === "selected";
                      const offerRoute =
                        offer.departurePort && offer.arrivalPort
                          ? `${offer.departurePort.split(",")[0]} ${isArabic ? "إلى" : "to"} ${offer.arrivalPort.split(",")[0]}`
                          : `${rfq.origin} ${isArabic ? "إلى" : "to"} ${rfq.destination}`;

                      return (
                        <div
                          key={offer.id || idx}
                          className="bg-white border border-[#d0d9e6] rounded-[14px] shadow-[0_2px_10px_rgba(10,31,61,0.05)] overflow-hidden"
                        >
                          {/* Card Summary Header */}
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOfferId(
                                isExpanded ? null : offer.id || String(idx)
                              )
                            }
                            className="w-full px-[16px] py-[14px] flex items-start justify-between gap-3 text-start hover:bg-[#f8fbff] transition-colors cursor-pointer"
                          >
                            <div className="flex items-start gap-[10px] min-w-0">
                              <span className="text-[13px] font-extrabold text-[#4e5e75] mt-0.5 shrink-0">
                                #{offerNum}
                              </span>
                              <div className="min-w-0">
                                <p className="text-[14px] font-extrabold text-[#061426] truncate">
                                  {offerRoute}
                                </p>
                                <p className="text-[12px] font-medium text-[#4e5e75] mt-0.5">
                                  {offer.routingType === "direct"
                                    ? t("Direct", "مباشر")
                                    : t("Transit", "ترانزيت")}{" "}
                                  ·{" "}
                                  {offer.serviceType === "nvocc"
                                    ? "NVOCC"
                                    : t("Liner", "خط ملاحي")}
                                </p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-[6px] px-[10px] py-[2px] rounded-full text-[10.5px] font-bold uppercase tracking-[0.6px] ${
                                      isWin
                                        ? "bg-[#e8f7ee] text-[#13734d]"
                                        : "bg-[#f3ece7] text-[#6e523f]"
                                    }`}
                                  >
                                  <span
                                    className={`w-[5px] h-[5px] ${
                                      isWin ? "bg-[#1f9d55]" : "bg-[#c4a28b]"
                                    }`}
                                  />
                                  {isWin
                                    ? t("SELECTED", "مختار")
                                    : t("SUBMITTED", "تم التقديم")}
                                  </span>
                                  <OfferRevisionBadge
                                    revisionStatus={
                                      offer.revisionStatus ||
                                      (rfq.amendment
                                        ? "pending_reconfirmation"
                                        : undefined)
                                    }
                                    version={
                                      offer.offerVersion ||
                                      rfq.versionNumber ||
                                      2
                                    }
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="text-end shrink-0">
                              <p
                                className="font-mono text-[15px] font-bold text-[#061426]"
                                dir="ltr"
                              >
                                {offer.currency || "USD"}{" "}
                                {formatMoney(offer.freightRate)}
                              </p>
                              <p className="text-[12px] font-medium text-[#4e5e75] mt-0.5">
                                ETD {offer.etd || "1 Nov 2026"} · {offer.transitDays}{" "}
                                {t("days", "يومًا")}
                              </p>
                            </div>
                          </button>

                          {/* Expanded Offer Details */}
                          {isExpanded && (
                            <div className="border-t border-[#e8edf4] px-[16px] py-[14px] flex flex-col gap-[12px] bg-[#fcfdff]">
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-[12.5px]">
                                <div>
                                  <p className="text-[#4e5e75] font-medium">
                                    {t("Route", "المسار")}
                                  </p>
                                  <p className="text-[#061426] font-bold mt-0.5">
                                    {offerRoute}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[#4e5e75] font-medium">
                                    {t("Routing / service", "المسار / الخدمة")}
                                  </p>
                                  <p className="text-[#061426] font-bold mt-0.5">
                                    {offer.routingType === "direct"
                                      ? t("Direct", "مباشر")
                                      : t("Transit", "ترانزيت")}{" "}
                                    ·{" "}
                                    {offer.serviceType === "nvocc"
                                      ? "NVOCC"
                                      : t("Liner", "خط ملاحي")}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[#4e5e75] font-medium">
                                    {rfq.mode === "air"
                                      ? t("Airline", "شركة الطيران")
                                      : t("Shipping Line", "الخط الملاحي")}
                                  </p>
                                  <p className="text-[#061426] font-bold mt-0.5">
                                    {offer.shippingLine || "Shipping Line A"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[#4e5e75] font-medium">ETD</p>
                                  <p className="text-[#061426] font-bold mt-0.5">
                                    {offer.etd || "1 Nov 2026"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[#4e5e75] font-medium">
                                    {t("Transit Time", "مدة النقل")}
                                  </p>
                                  <p className="text-[#061426] font-bold mt-0.5">
                                    {offer.transitDays} {t("days", "يومًا")}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[#4e5e75] font-medium">
                                    {t("Freight Price", "سعر الشحن")}
                                  </p>
                                  <p
                                    className="font-mono text-[#061426] font-bold mt-0.5"
                                    dir="ltr"
                                  >
                                    {offer.currency || "USD"}{" "}
                                    {formatMoney(offer.freightRate)}
                                  </p>
                                </div>
                                {!isSinglePriceMode && (
                                  <div>
                                    <p className="text-[#4e5e75] font-medium">
                                      {t("Discharge Cost", "رسوم التفريغ")}
                                    </p>
                                    <p
                                      className="font-mono text-[#061426] font-bold mt-0.5"
                                      dir="ltr"
                                    >
                                      USD {formatMoney(offer.destCharges || 420)}
                                    </p>
                                  </div>
                                )}
                                <div>
                                  <p className="text-[#4e5e75] font-medium">
                                    {t("Free Time", "فترة السماح")}
                                  </p>
                                  <p className="text-[#061426] font-bold mt-0.5">
                                    {offer.freeTimeDays ?? 14}{" "}
                                    {t("days", "يومًا")}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[#4e5e75] font-medium">
                                    {t("Validity", "الصلاحية")}
                                  </p>
                                  <p className="text-[#061426] font-bold mt-0.5">
                                    {offer.validUntil}
                                  </p>
                                </div>
                              </div>

                              {offer.carrierNotes && (
                                <div className="text-[12.5px]">
                                  <p className="text-[#4e5e75] font-medium">
                                    {t("Notes", "ملاحظات")}
                                  </p>
                                  <p className="text-[#061426] font-semibold mt-0.5">
                                    {offer.carrierNotes}
                                  </p>
                                </div>
                              )}

                              {!isPricingLocked && (
                                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                  {(offer.revisionStatus ||
                                    (rfq.amendment
                                      ? "pending_reconfirmation"
                                      : undefined)) ===
                                    "pending_reconfirmation" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReconfirmTarget({
                                          offer,
                                          indexNum: offerNum,
                                        })
                                      }
                                      className="h-[36px] px-4 rounded-[8px] bg-[#061529] hover:bg-[#0d2444] text-[13px] font-bold text-white cursor-pointer"
                                    >
                                      {t("Reconfirm Offer", "إعادة تأكيد العرض")}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleLoadExistingOffer(offer)}
                                    className="h-[36px] px-4 rounded-[8px] bg-white border border-[#aabacf] hover:border-[#061529] text-[13px] font-bold text-[#061426] cursor-pointer"
                                  >
                                    {t("Edit Offer", "تعديل العرض")}
                                  </button>
                                  {(rfq.amendment ||
                                    (offer.offerVersion &&
                                      offer.offerVersion > 1) ||
                                    (offer.history &&
                                      offer.history.length > 0)) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setHistoryTarget({
                                          offer,
                                          indexNum: offerNum,
                                        })
                                      }
                                      className="h-[36px] px-4 rounded-[8px] bg-white border border-[#aabacf] hover:border-[#061529] text-[13px] font-bold text-[#061426] cursor-pointer"
                                    >
                                      {t("Offer history", "سجل العرض")}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setWithdrawTarget({
                                        offer,
                                        indexNum: offerNum,
                                      })
                                    }
                                    className="h-[36px] px-4 rounded-[8px] bg-white border border-[#e4b4b0] hover:bg-rose-50 text-[13px] font-bold text-[#b42318] cursor-pointer"
                                  >
                                    {t("Withdraw offer", "سحب العرض")}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ═══════════════════════════════════════════════════════════
                MODE B: QUOTATION COMPOSER FORM (FCL or Single-Price)
            ═══════════════════════════════════════════════════════════ */}
            {viewMode === "composer" && !isPricingLocked && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col gap-[2px]">
                    <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#0f64ae]">
                      {editingOfferId
                        ? t("Quotation terminal", "منصة التسعير")
                        : t("New independent offer", "عرض مستقل جديد")}
                    </span>
                    <h2 className="text-[20px] font-bold leading-[28px] tracking-[-0.1px] text-[#061426]">
                      {editingOfferId
                        ? t("Revise your offer", "تعديل عرضك")
                        : localOffers.length > 0
                        ? t("Add New Offer", "إضافة عرض جديد")
                        : t("Build your offer", "أنشئ عرضك")}
                    </h2>
                  </div>

                  <div className="flex items-center gap-[10px]">
                    <span className="text-[13px] font-medium text-[#4e5e75] whitespace-nowrap">
                      {t(
                        `Draft saved ${draftSavedAt}`,
                        `تم حفظ المسودة ${draftSavedAt}`
                      )}
                    </span>
                    {localOffers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setViewMode("offers")}
                        className="h-[38px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
                      >
                        {t("View offers", "عرض العروض")}
                      </button>
                    )}
                  </div>
                </div>

                {/* Collapsible "Your offers · N" */}
                {localOffers.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => setOffersExpanded((prev) => !prev)}
                      className="self-start inline-flex items-center gap-[6px] px-[4px] py-[4px] rounded-[6px] text-[13px] font-semibold text-[#4e5e75] hover:text-[#061426] transition-colors cursor-pointer"
                    >
                      <span>
                        {t(
                          `Your offers · ${localOffers.length}`,
                          `عروضك · ${localOffers.length}`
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
                        {localOffers.map((off, idx) => (
                          <div
                            key={off.id || idx}
                            className="px-4 py-2.5 flex items-center justify-between gap-2 text-[12.5px]"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#061426]">
                                {off.shippingLine || t("Carrier Offer", "عرض شحن")}{" "}
                                <span className="font-mono text-[#0050c4] ms-1">
                                  {off.currency || "USD"} {formatMoney(off.freightRate)}
                                </span>
                              </p>
                              <p className="text-[#4e5e75]">
                                {off.transitDays} {t("days", "يومًا")} ·{" "}
                                {off.validUntil}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleLoadExistingOffer(off)}
                              className="px-2.5 py-1 rounded-[6px] bg-[#e8f1ff] text-[#0050c4] font-bold cursor-pointer"
                            >
                              {t("Revise", "تعديل")}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleSubmitOffer} className="flex flex-col gap-[14px]">
                  {/* Routing + Service */}
                  <div
                    className={`grid grid-cols-1 ${
                      rfq.mode === "air" ? "" : "sm:grid-cols-2"
                    } gap-[12px]`}
                  >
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

                    {rfq.mode !== "air" && (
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
                    )}
                  </div>

                  {/* Shipping Line / Airline */}
                  <div className="flex flex-col gap-[6px]">
                    <label className="text-[13px] font-semibold leading-[18px] text-[#061426] flex items-center gap-[4px]">
                      <span>
                        {rfq.mode === "air"
                          ? t("Airline", "شركة الطيران")
                          : rfq.mode === "road"
                          ? t("Carrier / Fleet", "الناقل / الأسطول")
                          : t("Shipping line", "الخط الملاحي")}
                      </span>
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
                        {(rfq.mode === "air" ? AIRLINES : SHIPPING_LINES).map(
                          (line) => (
                            <option key={line} value={line}>
                              {line}
                            </option>
                          )
                        )}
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

                  {/* Departure + Arrival */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                    <div className="flex flex-col gap-[6px]">
                      <label className="text-[13px] font-semibold leading-[18px] text-[#061426] flex items-center gap-[4px]">
                        <span>
                          {rfq.mode === "air"
                            ? t("Departure airport", "مطار الإقلاع")
                            : t("Departure port", "ميناء التحرك")}
                        </span>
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
                        <span>
                          {rfq.mode === "air"
                            ? t("Arrival airport", "مطار الوصول")
                            : t("Arrival port", "ميناء الوصول")}
                        </span>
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

                  {/* Vessel Name / Route details */}
                  <div className="flex flex-col gap-[6px]">
                    <label className="text-[13px] font-semibold leading-[18px] text-[#061426]">
                      {rfq.mode === "air"
                        ? t("Route / Transit details", "تفاصيل المسار / الترانزيت")
                        : t("Vessel name (optional)", "اسم السفينة (اختياري)")}
                    </label>
                    <input
                      type="text"
                      value={vesselName}
                      onChange={(e) => setVesselName(e.target.value)}
                      placeholder={rfq.mode === "air" ? "Direct flight" : "MSC Aurora"}
                      className="w-full h-[40px] bg-white border-[1.5px] border-[#aabacf] focus:border-[#0062e6] rounded-[8px] px-[14px] text-[14px] font-bold text-[#061426] placeholder:font-medium placeholder:text-[#94a3b8] focus:outline-none"
                    />
                  </div>

                  {/* ETD + Transit time */}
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

                  {/* Free time + Valid until */}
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

                  {/* ── PRICING: SINGLE-PRICE MODE (Air/Road/LCL) OR FCL PER-CONTAINER ── */}
                  {isSinglePriceMode ? (
                    <div className="flex flex-col gap-[6px]">
                      <span className="text-[11px] font-bold tracking-[0.88px] uppercase text-[#0f64ae]">
                        {t("Pricing", "التسعير")}
                      </span>
                      <label className="text-[13px] font-semibold text-[#061426]">
                        {t("Freight Price *", "سعر الشحن *")}
                      </label>
                      <div className="h-[44px] bg-white border-[1.5px] border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[12px] flex items-center gap-[10px]">
                        <select
                          value={singleCurrency}
                          onChange={(e) => setSingleCurrency(e.target.value)}
                          className="bg-[#f2f5fa] border border-[#d0d9e6] rounded-[6px] px-2 py-1 font-mono text-[13px] font-medium focus:outline-none cursor-pointer"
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
                          required
                          value={singleFreightPrice}
                          onChange={(e) => setSingleFreightPrice(e.target.value)}
                          dir="ltr"
                          className="flex-1 min-w-0 bg-transparent font-mono text-[16px] font-semibold text-[#061426] text-right focus:outline-none"
                        />
                      </div>
                      <p className="text-[12px] font-medium text-[#4e5e75]">
                        {t(
                          "Freight Price only. No discharge cost applies to this mode.",
                          "سعر الشحن فقط. لا تنطبق رسوم تفريغ على هذا النمط."
                        )}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-[14px] border border-[#d0d9e6] bg-white/75 overflow-hidden">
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

                      {containerRows.map((row) => {
                        const freightSub =
                          parseNumeric(row.freightRate) * row.quantity;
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
                              <div className="flex-1 min-w-0 flex flex-col gap-[6px]">
                                <span className="text-[13.5px] font-semibold text-[#061426]">
                                  {t("Freight / container *", "الشحن / حاوية *")}
                                </span>
                                <div className="flex items-center gap-[12px]">
                                  <div className="flex-1 min-w-0 h-[48px] bg-white border border-[#aabacf] focus-within:border-[#0062e6] rounded-[8px] px-[8px] flex items-center gap-[8px]">
                                    <select
                                      value={row.freightCurrency}
                                      onChange={(e) =>
                                        updateContainerRow(row.id, {
                                          freightCurrency: e.target.value,
                                        })
                                      }
                                      className="bg-[#f2f5fa] rounded-[6px] px-2 py-1 font-mono text-[13px] font-medium focus:outline-none cursor-pointer"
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
                                    <span
                                      className="font-mono text-[14px] font-medium text-[#061426]"
                                      dir="ltr"
                                    >
                                      {row.freightCurrency} {formatMoney(freightSub)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="w-full xl:w-[258px] shrink-0 flex flex-col gap-[8px]">
                                <span className="text-[13px] font-semibold text-[#061426]">
                                  {t("Discharge / container *", "التفريغ / حاوية *")}
                                </span>

                                <div className="flex items-center gap-[10px]">
                                  <div className="flex-1 min-w-0 h-[34px] bg-white border border-[#aabacf] rounded-[8px] px-[6px] flex items-center gap-[6px]">
                                    <select
                                      value={row.dischargePrimaryCurrency}
                                      onChange={(e) =>
                                        updateContainerRow(row.id, {
                                          dischargePrimaryCurrency: e.target.value,
                                        })
                                      }
                                      className="bg-[#f2f5fa] rounded px-1.5 py-0.5 font-mono text-[11px] font-medium focus:outline-none cursor-pointer"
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
                                      value={row.dischargePrimaryRate}
                                      onChange={(e) =>
                                        updateContainerRow(row.id, {
                                          dischargePrimaryRate: e.target.value,
                                        })
                                      }
                                      dir="ltr"
                                      className="flex-1 min-w-0 bg-transparent font-mono text-[13px] font-medium text-right focus:outline-none"
                                    />
                                  </div>
                                  <span
                                    className="font-mono text-[11px] font-medium text-[#061426] shrink-0"
                                    dir="ltr"
                                  >
                                    {row.dischargePrimaryCurrency}{" "}
                                    {formatMoney(disPrimarySub)}
                                  </span>
                                </div>

                                <div className="flex items-center gap-[10px]">
                                  <div className="flex-1 min-w-0 h-[34px] bg-white border border-[#aabacf] rounded-[8px] px-[6px] flex items-center gap-[6px]">
                                    <select
                                      value={row.dischargeSecondaryCurrency}
                                      onChange={(e) =>
                                        updateContainerRow(row.id, {
                                          dischargeSecondaryCurrency: e.target.value,
                                        })
                                      }
                                      className="bg-[#f2f5fa] rounded px-1.5 py-0.5 font-mono text-[11px] font-medium focus:outline-none cursor-pointer"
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
                                      value={row.dischargeSecondaryRate}
                                      onChange={(e) =>
                                        updateContainerRow(row.id, {
                                          dischargeSecondaryRate: e.target.value,
                                        })
                                      }
                                      dir="ltr"
                                      className="flex-1 min-w-0 bg-transparent font-mono text-[13px] font-medium text-right focus:outline-none"
                                    />
                                  </div>
                                  <span
                                    className="font-mono text-[11px] font-medium text-[#061426] shrink-0"
                                    dir="ltr"
                                  >
                                    {row.dischargeSecondaryCurrency}{" "}
                                    {formatMoney(disSecondarySub)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}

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
                  )}

                  {/* Additional Charges */}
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
                            <div className="h-[40px] bg-white border-[1.5px] border-[#aabacf] rounded-[8px] px-[10px] flex items-center gap-[8px]">
                              <select
                                value={entry.currency}
                                onChange={(e) =>
                                  setFixedCharges((prev) => ({
                                    ...prev,
                                    [key]: { ...prev[key], currency: e.target.value },
                                  }))
                                }
                                className="bg-[#f2f5fa] border border-[#d0d9e6] rounded-[6px] px-2 py-0.5 font-mono text-[13px] font-medium focus:outline-none cursor-pointer"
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
                                value={entry.amount}
                                onChange={(e) =>
                                  setFixedCharges((prev) => ({
                                    ...prev,
                                    [key]: { ...prev[key], amount: e.target.value },
                                  }))
                                }
                                dir="ltr"
                                className="flex-1 min-w-0 bg-transparent font-mono text-[14px] font-medium text-right focus:outline-none"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {otherCharges.length > 0 && (
                      <div className="flex flex-col gap-2 pt-1">
                        {otherCharges.map((oc) => (
                          <div key={oc.id} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={oc.label}
                              onChange={(e) =>
                                setOtherCharges((prev) =>
                                  prev.map((x) =>
                                    x.id === oc.id ? { ...x, label: e.target.value } : x
                                  )
                                )
                              }
                              placeholder={t("Charge name", "اسم البند")}
                              className="flex-1 h-[38px] bg-white border-[1.5px] border-[#aabacf] rounded-[8px] px-3 text-[13px] font-semibold focus:outline-none"
                            />
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={oc.amount}
                              onChange={(e) =>
                                setOtherCharges((prev) =>
                                  prev.map((x) =>
                                    x.id === oc.id ? { ...x, amount: e.target.value } : x
                                  )
                                )
                              }
                              dir="ltr"
                              className="w-[110px] h-[38px] bg-white border-[1.5px] border-[#aabacf] rounded-[8px] px-2 font-mono text-[13px] text-right focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveOtherCharge(oc.id)}
                              className="w-[34px] h-[38px] rounded-[8px] border border-[#d0d9e6] bg-white hover:bg-rose-50 text-[#b42318] font-bold cursor-pointer"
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
                      className="self-start px-[12px] py-[8px] rounded-[8px] border border-dashed border-[#aabacf] hover:border-[#0050c4] text-[13px] font-semibold text-[#0050c4] cursor-pointer"
                    >
                      {t("+ Other charge", "+ بند آخر")}
                    </button>
                  </div>

                  {/* Notes */}
                  <div className="flex flex-col gap-[6px]">
                    <label className="text-[13px] font-semibold leading-[18px] text-[#4e5e75]">
                      {t("Provider notes", "ملاحظات مقدم الخدمة")}
                    </label>
                    <textarea
                      rows={2}
                      value={providerNotes}
                      onChange={(e) => setProviderNotes(e.target.value)}
                      className="w-full min-h-[68px] bg-[#f2f5fa]/65 border border-[#d0d9e6] focus:border-[#0062e6] focus:bg-white rounded-[8px] p-[12px] text-[14px] font-medium leading-[22px] text-[#061426] focus:outline-none resize-y"
                    />
                  </div>

                  {/* Sticky Action Bar */}
                  <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-[24px] px-4 sm:px-[24px] py-3 pb-[max(12px,env(safe-area-inset-bottom))] bg-white/92 backdrop-blur-md border-t border-[#d0d9e6]/70 grid grid-cols-2 gap-[12px]">
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      className="h-[42px] px-[18px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[14px] font-bold flex items-center justify-center gap-[8px] cursor-pointer"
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
                      className="h-[42px] px-[18px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] disabled:opacity-60 text-[#061529] text-[14px] font-bold flex items-center justify-center gap-[8px] cursor-pointer"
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
              </>
            )}
          </section>
        </div>
      </div>

      {showSummaryModal && (
        <ProviderRfqSummaryModal
          rfq={rfq}
          containerRows={containerRows}
          onClose={() => setShowSummaryModal(false)}
        />
      )}

      {reconfirmTarget && (
        <ReconfirmOfferDialog
          offerIndex={reconfirmTarget.indexNum}
          requestVersion={rfq.versionNumber || 2}
          onCancel={() => setReconfirmTarget(null)}
          onConfirm={handleConfirmReconfirm}
        />
      )}

      {pendingAmendedSubmit && (
        <ReviewUpdatedOfferDialog
          offerIndex={pendingAmendedSubmit.indexNum}
          prevVersion={pendingAmendedSubmit.prevOffer.offerVersion || 1}
          nextVersion={pendingAmendedSubmit.payload.offerVersion || 2}
          requestVersion={rfq.versionNumber || 2}
          changes={pendingAmendedSubmit.changes}
          onBackToEditing={() => setPendingAmendedSubmit(null)}
          onSubmitUpdated={() =>
            executeSubmitOffer(pendingAmendedSubmit.payload)
          }
        />
      )}

      {historyTarget && (
        <OfferHistoryDialog
          offerIndex={historyTarget.indexNum}
          offer={historyTarget.offer}
          onClose={() => setHistoryTarget(null)}
        />
      )}

      {showRequestVersionHistory && (
        <RequestVersionHistoryDialog
          rfq={rfq}
          onClose={() => setShowRequestVersionHistory(false)}
        />
      )}
    </div>
  );
}
