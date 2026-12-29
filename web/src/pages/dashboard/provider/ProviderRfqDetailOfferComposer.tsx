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
  ReconfirmOfferDialog,
  ReviewUpdatedOfferDialog,
  OfferHistoryDialog,
  RequestVersionHistoryDialog,
} from "./ProviderRequestAmendmentModals";
import { ProviderShipmentTrackingCard } from "./ProviderShipmentTrackingCard";
import { ProviderFinalCallBanner } from "./ProviderFinalCallBanner";
import { ProviderWithdrawOfferDialog } from "./ProviderWithdrawOfferDialog";
import {
  AIRLINES,
  CURRENCIES,
  ContainerPriceRowState,
  SHIPPING_LINES,
  formatMoney,
  getDefaultContainers,
  parseNumeric,
} from "./composer/providerOfferComposerHelpers";
import { ProviderRfqBreadcrumbBar } from "./composer/ProviderRfqBreadcrumbBar";
import { ProviderRfqShipmentIntelligencePane } from "./composer/ProviderRfqShipmentIntelligencePane";
import { ProviderSubmittedOffersPane } from "./composer/ProviderSubmittedOffersPane";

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
  const { user, firebaseUser } = useAuth();
  const isRealAccount = Boolean(firebaseUser);
  const effectiveRequestVersion = rfq.versionNumber ?? (rfq.amendment ? 2 : 1);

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
  const isCommercialReviewOrSent = Boolean(
    rfq.stage === "quotation" ||
      rfq.stage === "approved" ||
      rfq.stage === "in_progress" ||
      rfq.stage === "history" ||
      rfq.status === "commercial_review" ||
      rfq.status === "offers_sent"
  );
  const isPricingLocked =
    isAccountLocked || isFinalCallClosed || isSelectedExecution || isCommercialReviewOrSent;

  const isSinglePriceMode = rfq.mode === "air" || rfq.mode === "road";

  // ── Offers & View Mode State ──
  const draftKey = `spider_provider_offer_draft_${
    firebaseUser?.uid || user?.uid || "demo"
  }_${rfq.id}`;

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
      (isRealAccount ? "" : rfq.mode === "air" ? "Direct flight" : "MSC Aurora")
  );
  const [etd, setEtd] = useState<string>(
    rfq.quote?.etd || (isRealAccount ? "" : "2026-11-01")
  );
  const [transitDays, setTransitDays] = useState<string>(
    rfq.quote?.transitDays !== undefined
      ? String(rfq.quote.transitDays)
      : isRealAccount
      ? ""
      : String(rfq.mode === "air" ? 1 : 21)
  );
  const [freeTimeDays, setFreeTimeDays] = useState<string>(
    rfq.quote?.freeTimeDays !== undefined
      ? String(rfq.quote.freeTimeDays)
      : isRealAccount
      ? "14"
      : String(rfq.mode === "air" ? 3 : 14)
  );
  const [validUntil, setValidUntil] = useState<string>(
    rfq.quote?.validUntil || (isRealAccount ? "" : "2026-11-04")
  );

  // Multi-container FCL state
  const [containerRows, setContainerRows] = useState<ContainerPriceRowState[]>(
    () => getDefaultContainers(rfq, isRealAccount)
  );

  // Single-price mode (Air / Road / Sea LCL)
  const [singleCurrency, setSingleCurrency] = useState<string>(
    rfq.quote?.currency || "USD"
  );
  const [singleFreightPrice, setSingleFreightPrice] = useState<string>(
    rfq.quote?.freightRate !== undefined && rfq.quote.freightRate > 0
      ? String(rfq.quote.freightRate)
      : isRealAccount
      ? ""
      : rfq.mode === "air"
      ? "1240.00"
      : "1650.00"
  );

  const isRefrigerated = Boolean(
    rfq.temperatureControl &&
      !/^not required$|^غير مطلوب$|^no$|^لا$/i.test(rfq.temperatureControl.trim())
  );

  // Additional charges
  const [fixedCharges, setFixedCharges] = useState<
    Record<
      "BL" | "EUR.1" | "Courier" | "VGM" | "Cooling / hr",
      { currency: string; amount: string }
    >
  >({
    BL: { currency: "USD", amount: "0.00" },
    "EUR.1": { currency: "USD", amount: "0.00" },
    Courier: { currency: "USD", amount: "0.00" },
    VGM: { currency: "USD", amount: "0.00" },
    "Cooling / hr": { currency: "USD", amount: "0.00" },
  });
  const [otherCharges, setOtherCharges] = useState<
    Array<{ id: string; label: string; currency: string; amount: string }>
  >([]);

  const [providerNotes, setProviderNotes] = useState<string>(
    rfq.quote?.carrierNotes ||
      (isRealAccount
        ? ""
        : isArabic
        ? "إبحار أسبوعي؛ تم تأكيد المساحة لـ 3 حاويات."
        : "Weekly sailing; space confirmed for 3 containers.")
  );

  const [draftSavedAt, setDraftSavedAt] = useState<string>(
    isRealAccount ? "" : "09:41"
  );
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

  const initRfqRef = useRef({ rfq, isArabic, isPricingLocked });
  initRfqRef.current = { rfq, isArabic, isPricingLocked };

  // Re-sync when switching RFQs
  useEffect(() => {
    const {
      rfq: currRfq,
      isArabic: currArabic,
      isPricingLocked: currLocked,
    } = initRfqRef.current;
    const initialOffers =
      currRfq.myQuotes && currRfq.myQuotes.length > 0
        ? currRfq.myQuotes
        : currRfq.quote
        ? [currRfq.quote]
        : [];
    setLocalOffers(initialOffers);
    setViewMode(
      initialOffers.length > 0 || currLocked ? "offers" : "composer"
    );
    setExpandedOfferId(initialOffers[0]?.id || null);
    setWasWithdrawnBanner(false);
    setReconfirmTarget(null);
    setHistoryTarget(null);
    setShowRequestVersionHistory(false);
    setPendingAmendedSubmit(null);

    setEditingOfferId(currRfq.quote?.id || null);
    setRoutingType(currRfq.quote?.routingType || "direct");
    setServiceType(currRfq.quote?.serviceType || "liner");
    setShippingLine(
      currRfq.quote?.shippingLine ||
        (currRfq.mode === "air" ? "Airline A" : "Shipping Line A")
    );
    setDeparturePort(
      currRfq.quote?.departurePort ||
        (currRfq.originCountry
          ? `${currRfq.origin}, ${currRfq.originCountry}`
          : currRfq.origin)
    );
    setArrivalPort(
      currRfq.quote?.arrivalPort ||
        (currRfq.destinationCountry
          ? `${currRfq.destination}, ${currRfq.destinationCountry}`
          : currRfq.destination)
    );
    setVesselName(
      currRfq.quote?.vesselName ||
        (isRealAccount
          ? ""
          : currRfq.mode === "air"
          ? "Direct flight"
          : "MSC Aurora")
    );
    setEtd(currRfq.quote?.etd || (isRealAccount ? "" : "2026-11-01"));
    setTransitDays(
      currRfq.quote?.transitDays !== undefined
        ? String(currRfq.quote.transitDays)
        : isRealAccount
        ? ""
        : String(currRfq.mode === "air" ? 1 : 21)
    );
    setFreeTimeDays(
      currRfq.quote?.freeTimeDays !== undefined
        ? String(currRfq.quote.freeTimeDays)
        : isRealAccount
        ? "14"
        : String(currRfq.mode === "air" ? 3 : 14)
    );
    setValidUntil(currRfq.quote?.validUntil || (isRealAccount ? "" : "2026-11-04"));
    setContainerRows(getDefaultContainers(currRfq, isRealAccount));
    setSingleCurrency(currRfq.quote?.currency || "USD");
    setSingleFreightPrice(
      currRfq.quote?.freightRate !== undefined && currRfq.quote.freightRate > 0
        ? String(currRfq.quote.freightRate)
        : isRealAccount
        ? ""
        : currRfq.mode === "air"
        ? "1240.00"
        : "1650.00"
    );
    setOtherCharges([]);
    setProviderNotes(
      currRfq.quote?.carrierNotes ||
        (isRealAccount
          ? ""
          : currArabic
          ? "إبحار أسبوعي؛ تم تأكيد المساحة لـ 3 حاويات."
          : "Weekly sailing; space confirmed for 3 containers.")
    );
    setDraftSavedAt(isRealAccount ? "" : "09:41");

    // Restore local draft if no offer has been submitted yet on this RFQ
    if (initialOffers.length === 0) {
      try {
        const rawDraft = localStorage.getItem(draftKey);
        if (rawDraft) {
          const parsed = JSON.parse(rawDraft);
          if (parsed.routingType) setRoutingType(parsed.routingType);
          if (parsed.serviceType) setServiceType(parsed.serviceType);
          if (parsed.shippingLine) setShippingLine(parsed.shippingLine);
          if (parsed.departurePort) setDeparturePort(parsed.departurePort);
          if (parsed.arrivalPort) setArrivalPort(parsed.arrivalPort);
          if (parsed.vesselName !== undefined) setVesselName(parsed.vesselName);
          if (parsed.etd !== undefined) setEtd(parsed.etd);
          if (parsed.transitDays !== undefined) setTransitDays(parsed.transitDays);
          if (parsed.freeTimeDays !== undefined) setFreeTimeDays(parsed.freeTimeDays);
          if (parsed.validUntil !== undefined) setValidUntil(parsed.validUntil);
          if (Array.isArray(parsed.containerRows) && parsed.containerRows.length > 0) {
            setContainerRows(parsed.containerRows);
          }
          if (parsed.singleCurrency) setSingleCurrency(parsed.singleCurrency);
          if (parsed.singleFreightPrice !== undefined) {
            setSingleFreightPrice(parsed.singleFreightPrice);
          }
          if (parsed.providerNotes !== undefined) setProviderNotes(parsed.providerNotes);
          if (parsed.savedAt) setDraftSavedAt(parsed.savedAt);
        }
      } catch {
        // Ignore malformed local draft
      }
    }
  }, [rfq.id, draftKey, isRealAccount]);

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
          containerRows,
          singleCurrency,
          singleFreightPrice,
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

  const handleConfirmReconfirm = async () => {
    if (!reconfirmTarget) return;
    const reqVer = effectiveRequestVersion;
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
      const submittedOfferVer = offerPayload.offerVersion ?? 1;
      showToast(
        offerPayload.revisionStatus === "updated"
          ? t(
              `Updated offer V${String(submittedOfferVer).padStart(2, "0")} submitted.`,
              `تم إرسال العرض المُحدَّث V${String(submittedOfferVer).padStart(2, "0")}.`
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

    // Spec Section 19: Sea discharge cost is mandatory (0 is valid; empty is NOT).
    if (rfq.mode === "sea") {
      const hasEmptyDischarge = isSinglePriceMode
        ? false
        : containerRows.some(
            (row) => String(row.dischargePrimaryRate ?? "").trim() === ""
          );
      if (hasEmptyDischarge) {
        showToast(
          t(
            "Discharge cost is required for sea freight offers (enter 0 if none).",
            "تكلفة التفريغ مطلوبة لعروض الشحن البحري (أدخل 0 إن لم توجد)."
          )
        );
        return;
      }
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
      submittedAgainstVersion: effectiveRequestVersion,
      revisionStatus: isAmendedEdit ? "updated" : prevOffer?.revisionStatus,
      history: prevOffer
        ? [
            {
              version: isAmendedEdit ? prevVersion + 1 : prevVersion,
              price: primaryFreightTotal + usdDischarge + usdAdditional,
              currency: primaryFreightCurrency,
              arrivalPort: arrivalPort || rfq.destination || "—",
              transitDays: Math.max(1, parseInt(transitDays, 10) || 14),
              metaEn: `Submitted for Request V${String(effectiveRequestVersion).padStart(2, "0")}`,
              metaAr: `تم التقديم للطلب الإصدار ${String(effectiveRequestVersion).padStart(2, "0")}`,
              isCurrent: true,
            },
            ...(prevOffer.history
              ? prevOffer.history.map((h) => ({ ...h, isCurrent: false }))
              : [
                  {
                    version: prevVersion,
                    price: prevOffer.totalPrice,
                    currency: prevOffer.currency || "USD",
                    arrivalPort: prevOffer.arrivalPort || rfq.destination || "—",
                    transitDays: prevOffer.transitDays,
                    metaEn: `Submitted against Request V${String(prevOffer.submittedAgainstVersion ?? 1).padStart(2, "0")}`,
                    metaAr: `مُقدَّم للطلب الإصدار ${String(prevOffer.submittedAgainstVersion ?? 1).padStart(2, "0")}`,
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
    rfq.mode === "air"
      ? t("Air", "جوي")
      : rfq.mode === "road"
      ? t("Road", "بري")
      : t("Sea", "بحري");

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
        <ProviderWithdrawOfferDialog
          rfqId={rfq.id}
          offerIndex={withdrawTarget.indexNum}
          onCancel={() => setWithdrawTarget(null)}
          onConfirm={handleConfirmWithdraw}
        />
      )}

      <ProviderRfqBreadcrumbBar
        rfq={rfq}
        allRfqs={allRfqs}
        onBack={onBack}
        onSelectRfq={onSelectRfq}
      />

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
          <ProviderRfqShipmentIntelligencePane
            rfq={rfq}
            isSelectedExecution={isSelectedExecution}
            hasAnyOffer={hasAnyOffer}
            modeShort={modeShort}
            subtypeLabel={subtypeLabel}
            operationLabel={operationLabel}
            routeThumbSrc={routeThumbSrc}
            equipmentSummary={equipmentSummary}
            rfqDocuments={rfqDocuments}
            copySuccess={copySuccess}
            onCopySummary={handleCopySummary}
            onOpenVersionHistory={() => setShowRequestVersionHistory(true)}
            onToast={showToast}
          />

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
              <ProviderShipmentTrackingCard
                rfq={rfq}
                onUpdateTracking={onUpdateTracking}
                onToast={showToast}
              />
            )}

            {/* ── PRICING LOCKED: ACCOUNT GATE OR FINAL CALL ── */}
            <ProviderFinalCallBanner
              rfq={rfq}
              userStatus={user?.status}
              isAccountLocked={isAccountLocked}
              isFinalCallClosed={isFinalCallClosed}
              isSelectedExecution={isSelectedExecution}
              viewMode={viewMode}
              countdownText={countdownText}
            />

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
              <ProviderSubmittedOffersPane
                rfq={rfq}
                localOffers={localOffers}
                isPricingLocked={isPricingLocked}
                isSelectedExecution={isSelectedExecution}
                isSinglePriceMode={isSinglePriceMode}
                expandedOfferId={expandedOfferId}
                effectiveRequestVersion={effectiveRequestVersion}
                onToggleExpand={setExpandedOfferId}
                onStartNewOffer={handleStartNewOffer}
                onLoadExistingOffer={handleLoadExistingOffer}
                onReconfirmTarget={setReconfirmTarget}
                onHistoryTarget={setHistoryTarget}
                onWithdrawTarget={setWithdrawTarget}
              />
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
                    {draftSavedAt && (
                      <span className="text-[13px] font-medium text-[#4e5e75] whitespace-nowrap">
                        {t(
                          `Draft saved ${draftSavedAt}`,
                          `تم حفظ المسودة ${draftSavedAt}`
                        )}
                      </span>
                    )}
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
                      {(isRefrigerated
                        ? (["Cooling / hr", "BL", "EUR.1", "Courier", "VGM"] as const)
                        : (["BL", "EUR.1", "Courier", "VGM"] as const)
                      ).map((key) => {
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
                            <select
                              value={oc.currency || "USD"}
                              onChange={(e) =>
                                setOtherCharges((prev) =>
                                  prev.map((x) =>
                                    x.id === oc.id ? { ...x, currency: e.target.value } : x
                                  )
                                )
                              }
                              className="h-[38px] bg-[#f2f5fa] border border-[#d0d9e6] rounded-[8px] px-2 font-mono text-[12px] font-semibold focus:outline-none cursor-pointer"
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
          requestVersion={effectiveRequestVersion}
          onCancel={() => setReconfirmTarget(null)}
          onConfirm={handleConfirmReconfirm}
        />
      )}

      {pendingAmendedSubmit && (
        <ReviewUpdatedOfferDialog
          offerIndex={pendingAmendedSubmit.indexNum}
          prevVersion={pendingAmendedSubmit.prevOffer.offerVersion ?? 1}
          nextVersion={
            pendingAmendedSubmit.payload.offerVersion ??
            (pendingAmendedSubmit.prevOffer.offerVersion ?? 1) + 1
          }
          requestVersion={effectiveRequestVersion}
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
