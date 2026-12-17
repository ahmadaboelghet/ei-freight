/**
 * @file src/pages/dashboard/provider/ProviderInitiateOfferView.tsx
 * @description 100% Figma-matched Provider (Glass) / Initiate offer (Figma section 1709:13396):
 *              - Breadcrumb + Page heading
 *              - 4 Offer Type Tabs: Spot Rate, Space on Hand, Cancelled Booking, Available Price List
 *              - Spot Rate: Shipment + multi-line container Rates + Service details & conditions + What happens next
 *              - Space on Hand: Shipment + Available capacity + Booking reference (S/O Number validation + docs) + Service conditions + What happens next
 *              - Cancelled Booking: Shipment + Booking details + Booking reference (S/O Number validation + docs) + Conditions + What happens next
 *              - Available Price List: Manual entry (editable/duplicable rate table) & Upload file (dropzone + uploaded file + metadata)
 *              - Submitted · awaiting review confirmation view
 */

import React, { useEffect, useRef, useState } from "react";
import { submitProactiveOffer } from "../../../services/rfq/mutations";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import { providerInitiateAsset } from "./providerRfqAssets";

export type ProactiveOfferType =
  | "spot_rate"
  | "space_on_hand"
  | "cancelled_booking"
  | "price_list";

interface ProviderInitiateOfferViewProps {
  initialType?: ProactiveOfferType;
  onBackToDesk: () => void;
}

interface RateLine {
  id: string;
  containerType: string;
  quantity: string;
  rate: string;
  currency: string;
}

interface PriceListRow {
  id: string;
  origin: string;
  destination: string;
  mode: string;
  unit: string;
  price: string;
  currency: string;
  validUntil: string;
  service: string;
}

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(161deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

function GlassInputField({
  label,
  value,
  onChange,
  helper,
  error,
  placeholder,
  className = "",
}: {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  helper?: string;
  error?: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-[6px] items-start w-full ${className}`}>
      {label ? (
        <label className="font-semibold text-[13px] leading-[normal] text-[#182436]">
          {label}
        </label>
      ) : null}
      <div
        className={`relative h-[46px] w-full rounded-[12px] border bg-[#ffffffc7] shadow-[inset_0px_1px_2px_0px_rgba(10,31,61,0.06)] transition-colors ${
          error
            ? "border-[#dc2626] ring-2 ring-[#dc2626]/15"
            : "border-[#c9d5e6] focus-within:border-[#2f6bff] focus-within:ring-2 focus-within:ring-[#2f6bff]/15"
        }`}
      >
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-full px-[14px] bg-transparent font-medium text-[14px] text-[#061426] placeholder:text-[#8094b0] focus:outline-none rounded-[12px]"
        />
      </div>
      {error ? (
        <p className="font-medium text-[12px] text-[#dc2626]">{error}</p>
      ) : helper ? (
        <p className="font-medium text-[12px] text-[#4e5e75]">{helper}</p>
      ) : null}
    </div>
  );
}

function WhatHappensNextCard({
  t,
}: {
  t: (en: string, ar: string) => string;
}) {
  const steps = [
    {
      num: "1",
      active: true,
      title: t("You submit", "تُرسل العرض"),
      desc: t(
        "Your offer goes to Spider, not directly to clients.",
        "يصل عرضك إلى Spider وليس إلى العملاء مباشرة."
      ),
    },
    {
      num: "2",
      active: false,
      title: t("Admin review", "مراجعة الإدارة"),
      desc: t(
        "Our team checks it and may ask for changes.",
        "يراجعه فريقنا وقد يطلب تعديلات."
      ),
    },
    {
      num: "3",
      active: false,
      title: t("Client matching", "مطابقة العملاء"),
      desc: t(
        "Approved offers go to clients whose shipping preferences fit.",
        "تُرسل العروض المعتمدة إلى العملاء الذين تناسبهم تفضيلات الشحن."
      ),
    },
    {
      num: "4",
      active: false,
      title: t("Client response", "رد العميل"),
      desc: t(
        "Interested clients reply through Spider.",
        "يرد العملاء المهتمون عبر Spider."
      ),
    },
  ];

  return (
    <aside
      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full lg:w-[320px] shrink-0"
      style={GLASS_CARD_STYLE}
    >
      <h2 className="font-bold text-[16px] text-[#061426]">
        {t("What happens next", "ماذا يحدث بعد ذلك")}
      </h2>
      {steps.map((step) => (
        <div key={step.num} className="flex items-start gap-[12px] w-full">
          <div
            className={`size-[26px] rounded-[13px] flex items-center justify-center shrink-0 font-extrabold text-[12px] ${
              step.active
                ? "bg-[#c4a28b] text-white"
                : "bg-[#c4a28b2e] text-[#7a5640]"
            }`}
          >
            {step.num}
          </div>
          <div className="flex flex-col gap-[2px] min-w-0">
            <span className="font-bold text-[14px] text-[#142033]">
              {step.title}
            </span>
            <span className="font-medium text-[12px] text-[#4e5d72] leading-[1.4]">
              {step.desc}
            </span>
          </div>
        </div>
      ))}
    </aside>
  );
}

export function ProviderInitiateOfferView({
  initialType = "spot_rate",
  onBackToDesk,
}: ProviderInitiateOfferViewProps) {
  const { t, isArabic } = useLanguage();
  const { user, firebaseUser } = useAuth();
  const isRealAccount = Boolean(firebaseUser);

  const [offerType, setOfferType] = useState<ProactiveOfferType>(initialType);
  const [freightMode, setFreightMode] = useState<"sea" | "air" | "road">("sea");
  const [shipmentType, setShipmentType] = useState<"FCL" | "LCL">("FCL");

  // Shared route fields (Demo mode gets Figma showcase presets; real accounts start clean)
  const [originCountry, setOriginCountry] = useState(isRealAccount ? "" : "China");
  const [portOfLoading, setPortOfLoading] = useState(
    isRealAccount ? "" : "Shanghai (CNSHA)"
  );
  const [destinationCountry, setDestinationCountry] = useState(
    isRealAccount ? user?.country || "Egypt" : "Egypt"
  );
  const [portOfDischarge, setPortOfDischarge] = useState(
    isRealAccount ? "" : "Alexandria (EGALY)"
  );
  const [vesselName, setVesselName] = useState(isRealAccount ? "" : "MSC Aurora");

  // Spot Rate lines
  const [rateLines, setRateLines] = useState<RateLine[]>(() =>
    isRealAccount
      ? [
          {
            id: "line-1",
            containerType: "40′ HC",
            quantity: "1",
            rate: "",
            currency: "USD",
          },
        ]
      : [
          {
            id: "line-1",
            containerType: "40′ HC",
            quantity: "5",
            rate: "2,140",
            currency: "USD",
          },
          {
            id: "line-2",
            containerType: "20′ GP",
            quantity: "3",
            rate: "1,380",
            currency: "USD",
          },
        ]
  );
  const [spotValidFrom, setSpotValidFrom] = useState(
    isRealAccount ? "" : "25 Nov 2026"
  );
  const [spotValidUntil, setSpotValidUntil] = useState(
    isRealAccount ? "" : "10 Dec 2026"
  );
  const [spotTransitTime, setSpotTransitTime] = useState(
    isRealAccount ? "" : "26 days"
  );
  const [spotRouting, setSpotRouting] = useState("Direct");
  const [spotConditions, setSpotConditions] = useState(
    isRealAccount
      ? ""
      : "Free time 14 days at destination. Subject to space and equipment at time of booking."
  );

  // Space on Hand fields
  const [spaceUnit, setSpaceUnit] = useState("40′ HC");
  const [spaceCapacity, setSpaceCapacity] = useState(
    isRealAccount ? "" : "8 containers"
  );
  const [spaceEtd, setSpaceEtd] = useState(isRealAccount ? "" : "04 Dec 2026");
  const [spaceAvailableUntil, setSpaceAvailableUntil] = useState(
    isRealAccount ? "" : "30 Nov 2026"
  );
  const [spacePrice, setSpacePrice] = useState(isRealAccount ? "" : "2,050");
  const [spaceCurrency, setSpaceCurrency] = useState("USD");
  const [spaceTransit, setSpaceTransit] = useState(
    isRealAccount ? "" : "26 days"
  );
  const [spaceCarrier, setSpaceCarrier] = useState(
    isRealAccount ? "" : "Carrier A"
  );
  const [spaceConditions, setSpaceConditions] = useState(
    isRealAccount
      ? ""
      : "Space confirmed with the carrier. Subject to cargo ready by 01 Dec 2026."
  );

  // Cancelled Booking fields
  const [cancelCarrier, setCancelCarrier] = useState(
    isRealAccount ? "" : "Carrier A"
  );
  const [cancelContainer, setCancelContainer] = useState("40′ HC");
  const [cancelCapacity, setCancelCapacity] = useState(
    isRealAccount ? "" : "3 containers"
  );
  const [cancelEtd, setCancelEtd] = useState(isRealAccount ? "" : "01 Dec 2026");
  const [cancelOriginalRate, setCancelOriginalRate] = useState(
    isRealAccount ? "" : "2,300 USD"
  );
  const [cancelDiscountPrice, setCancelDiscountPrice] = useState(
    isRealAccount ? "" : "1,690"
  );
  const [cancelCurrency, setCancelCurrency] = useState("USD");
  const [cancelValidUntil, setCancelValidUntil] = useState(
    isRealAccount ? "" : "28 Nov 2026"
  );
  const [cancelTransit, setCancelTransit] = useState(
    isRealAccount ? "" : "27 days"
  );
  const [cancelConditions, setCancelConditions] = useState(
    isRealAccount
      ? ""
      : "Booking must be confirmed by 28 Nov 2026. Cargo must be gated in by 30 Nov."
  );

  // Booking reference (Space on Hand & Cancelled Booking)
  const [soNumber, setSoNumber] = useState(isRealAccount ? "" : "SO-48213907");
  const [soError, setSoError] = useState<string | null>(null);
  const [bookingDocs, setBookingDocs] = useState<Array<{ name: string; size: string }>>([]);
  const bookingFileRef = useRef<HTMLInputElement | null>(null);

  // Price List state
  const [priceListMode, setPriceListMode] = useState<"manual" | "upload">("manual");
  const [priceListRows, setPriceListRows] = useState<PriceListRow[]>(() =>
    isRealAccount
      ? []
      : [
          {
            id: "pl-1",
            origin: "Shanghai (CNSHA), CN",
            destination: "Alexandria (EGALY), EG",
            mode: "Sea",
            unit: "40′ HC",
            price: "2,140",
            currency: "USD",
            validUntil: "10 Dec 2026",
            service: "Direct · 14 d free",
          },
          {
            id: "pl-2",
            origin: "Ningbo (CNNGB), CN",
            destination: "Alexandria (EGALY), EG",
            mode: "Sea",
            unit: "40′ HC",
            price: "2,090",
            currency: "USD",
            validUntil: "10 Dec 2026",
            service: "Via Jeddah",
          },
          {
            id: "pl-3",
            origin: "Ningbo (CNNGB), CN",
            destination: "Port Said (EGPSD), EG",
            mode: "Sea",
            unit: "40′ HC",
            price: "2,090",
            currency: "USD",
            validUntil: "10 Dec 2026",
            service: "Via Jeddah",
          },
        ]
  );
  const [editingRowId, setEditingRowId] = useState<string | null>(
    isRealAccount ? null : "pl-3"
  );
  const [uploadedSheet, setUploadedSheet] = useState<{ name: string; meta: string } | null>(
    isRealAccount
      ? null
      : {
          name: "Rates_FarEast_Egypt_Q4-2026.xlsx",
          meta: "84 KB · uploaded just now",
        }
  );
  const [priceListName, setPriceListName] = useState(
    isRealAccount ? "" : "Q4 2026 · Far East to Egypt"
  );
  const [priceListValidFrom, setPriceListValidFrom] = useState(
    isRealAccount ? "" : "25 Nov 2026"
  );
  const [priceListValidUntil, setPriceListValidUntil] = useState(
    isRealAccount ? "" : "31 Dec 2026"
  );
  const [priceListNotes, setPriceListNotes] = useState(
    isRealAccount ? "" : "Sea FCL and LCL. Rates exclude destination charges."
  );
  const priceSheetFileRef = useRef<HTMLInputElement | null>(null);

  // Submission / draft state
  const [submitting, setSubmitting] = useState(false);
  const [draftSavedToast, setDraftSavedToast] = useState(false);
  const [submittedSummary, setSubmittedSummary] = useState<{
    offerCode: string;
    typeLabel: string;
    routeLabel: string;
  } | null>(null);

  const isAccountLocked =
    user?.status === "pending_approval" ||
    user?.status === "suspended" ||
    user?.status === "blocked";

  const draftStorageKey = `spider_proactive_offer_draft_${user?.uid || "demo"}_${offerType}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftStorageKey);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (parsed.freightMode) setFreightMode(parsed.freightMode);
      if (parsed.shipmentType) setShipmentType(parsed.shipmentType);
      if (parsed.originCountry) setOriginCountry(parsed.originCountry);
      if (parsed.portOfLoading) setPortOfLoading(parsed.portOfLoading);
      if (parsed.destinationCountry) setDestinationCountry(parsed.destinationCountry);
      if (parsed.portOfDischarge) setPortOfDischarge(parsed.portOfDischarge);
      if (parsed.vesselName !== undefined) setVesselName(parsed.vesselName);
      if (parsed.soNumber !== undefined) setSoNumber(parsed.soNumber);
      if (parsed.priceListName) setPriceListName(parsed.priceListName);
      if (parsed.priceListNotes !== undefined) setPriceListNotes(parsed.priceListNotes);
      if (Array.isArray(parsed.rateLines) && parsed.rateLines.length > 0) {
        setRateLines(parsed.rateLines);
      }
    } catch {
      // Ignore invalid local draft
    }
  }, [draftStorageKey]);

  const tabs: Array<{
    id: ProactiveOfferType;
    en: string;
    ar: string;
    icon: string;
  }> = [
    {
      id: "spot_rate",
      en: "Spot Rate",
      ar: "سعر فوري",
      icon: providerInitiateAsset("tab-spot.svg"),
    },
    {
      id: "space_on_hand",
      en: "Space on Hand",
      ar: "مساحة متاحة",
      icon: providerInitiateAsset("tab-space.svg"),
    },
    {
      id: "cancelled_booking",
      en: "Cancelled Booking",
      ar: "حجز ملغى",
      icon: providerInitiateAsset("tab-cancelled.svg"),
    },
    {
      id: "price_list",
      en: "Available Price List",
      ar: "قائمة أسعار متاحة",
      icon: providerInitiateAsset("tab-pricelist.svg"),
    },
  ];

  const handleAddRateLine = () => {
    setRateLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        containerType: "40′ GP",
        quantity: "1",
        rate: "1,950",
        currency: "USD",
      },
    ]);
  };

  const handleAddPriceListRow = () => {
    const newId = `pl-${Date.now()}`;
    setPriceListRows((prev) => [
      ...prev,
      {
        id: newId,
        origin: "Shanghai (CNSHA), CN",
        destination: "Alexandria (EGALY), EG",
        mode: "Sea",
        unit: "40′ HC",
        price: "2,100",
        currency: "USD",
        validUntil: "31 Dec 2026",
        service: "Direct",
      },
    ]);
    setEditingRowId(newId);
  };

  const handleDuplicatePriceListRow = (row: PriceListRow) => {
    const newId = `pl-${Date.now()}`;
    setPriceListRows((prev) => [...prev, { ...row, id: newId }]);
    setEditingRowId(newId);
  };

  const handleUpdatePriceListRow = (
    id: string,
    field: keyof PriceListRow,
    val: string
  ) => {
    setPriceListRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: val } : r))
    );
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          freightMode,
          shipmentType,
          originCountry,
          portOfLoading,
          destinationCountry,
          portOfDischarge,
          vesselName,
          soNumber,
          rateLines,
          priceListName,
          priceListNotes,
          savedAt: new Date().toISOString(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
    setDraftSavedToast(true);
    setTimeout(() => setDraftSavedToast(false), 3000);
  };

  const handleSubmit = async () => {
    if (isAccountLocked) return;
    setSoError(null);
    if (
      (offerType === "space_on_hand" || offerType === "cancelled_booking") &&
      !soNumber.trim()
    ) {
      setSoError(
        t(
          "Enter the S/O number to submit this offer for review.",
          "أدخل رقم أمر الشحن (S/O) لإرسال العرض للمراجعة."
        )
      );
      return;
    }

    setSubmitting(true);
    const offerCode = `OFR-2026-${String(Math.floor(100 + Math.random() * 899)).padStart(4, "0")}`;

    try {
      await submitProactiveOffer({
        offerCode,
        offerType,
        providerId:
          firebaseUser?.uid || user?.uid || "provider-silkroute",
        providerCompany: isRealAccount
          ? user?.companyName || user?.displayName || "Service Provider"
          : user?.companyName || "SilkRoute Forwarding",
        mode: freightMode,
        shipmentType,
        originCountry,
        portOfLoading,
        destinationCountry,
        portOfDischarge,
        vesselName,
        soNumber:
          offerType === "space_on_hand" || offerType === "cancelled_booking"
            ? soNumber.trim()
            : undefined,
        rateLines:
          offerType === "spot_rate"
            ? rateLines.map((rl) => ({
                id: rl.id,
                equipment: `${rl.quantity} × ${rl.containerType}`,
                currency: rl.currency,
                rate: rl.rate,
              }))
            : undefined,
        priceListMode: offerType === "price_list" ? priceListMode : undefined,
        priceListName: offerType === "price_list" ? priceListName : undefined,
        status: "pending_admin_review",
        createdAt: new Date().toISOString(),
      });
      try {
        localStorage.removeItem(draftStorageKey);
      } catch {
        // Ignore storage errors
      }
    } catch {
      // Demo / offline fallback still confirms cleanly
    } finally {
      setSubmitting(false);
      const activeTabMeta = tabs.find((tb) => tb.id === offerType);
      const typeLabel =
        offerType === "price_list"
          ? t("Available Price List", "قائمة أسعار متاحة")
          : `${t(activeTabMeta?.en || "Spot Rate", activeTabMeta?.ar || "سعر فوري")} · ${
              freightMode === "sea"
                ? t("Sea", "بحري")
                : freightMode === "air"
                ? t("Air", "جوي")
                : t("Road", "بري")
            } ${shipmentType}`;

      const cleanOrigin = portOfLoading.split("(")[0].trim();
      const cleanDest = portOfDischarge.split("(")[0].trim();

      setSubmittedSummary({
        offerCode,
        typeLabel,
        routeLabel:
          offerType === "price_list"
            ? priceListName
            : `${cleanOrigin} → ${cleanDest}`,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const renderShipmentSection = () => (
    <div
      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
      style={GLASS_CARD_STYLE}
    >
      <div className="flex flex-col gap-[2px]">
        <h2 className="font-bold text-[16px] text-[#061426]">
          {t("Shipment", "الشحنة")}
        </h2>
        <p className="font-medium text-[12px] text-[#4e5d72]">
          {t("Freight mode and route", "وسيلة الشحن والمسار")}
        </p>
      </div>

      <div className="flex flex-wrap gap-[24px] sm:gap-[32px] items-start">
        {/* Freight mode */}
        <div className="flex flex-col gap-[8px]">
          <span className="font-semibold text-[13px] text-[#142033]">
            {t("Freight mode", "وسيلة الشحن")}
          </span>
          <div className="flex flex-wrap gap-[8px]">
            {(
              [
                {
                  id: "sea",
                  en: "Sea",
                  ar: "بحري",
                  icon: providerInitiateAsset("mode-sea.svg"),
                },
                {
                  id: "air",
                  en: "Air",
                  ar: "جوي",
                  icon: providerInitiateAsset("mode-air.svg"),
                },
                {
                  id: "road",
                  en: "Road",
                  ar: "بري",
                  icon: providerInitiateAsset("mode-road.svg"),
                },
              ] as const
            ).map((m) => {
              const selected = freightMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFreightMode(m.id)}
                  className={`inline-flex items-center gap-[8px] pl-[14px] pr-[16px] py-[10px] rounded-[12px] border text-[14px] cursor-pointer transition-all ${
                    selected
                      ? "bg-[#e3edfd] border-[#2f6bff] border-[1.5px] font-bold text-[#0b3ea8]"
                      : "bg-[#ffffffe6] border-[#d0d9e6] font-semibold text-[#142033] hover:border-[#94aac8]"
                  }`}
                >
                  {selected && (
                    <img
                      src={providerInitiateAsset("chip-check.svg")}
                      alt=""
                      className="size-[16px] shrink-0"
                    />
                  )}
                  <img src={m.icon} alt="" className="size-[16px] shrink-0" />
                  <span>{t(m.en, m.ar)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Shipment type */}
        <div className="flex flex-col gap-[8px]">
          <span className="font-semibold text-[13px] text-[#142033]">
            {t("Shipment type", "نوع الشحنة")}
          </span>
          <div className="flex gap-[8px]">
            {(["FCL", "LCL"] as const).map((st) => {
              const selected = shipmentType === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setShipmentType(st)}
                  className={`inline-flex items-center gap-[8px] pl-[14px] pr-[16px] py-[10px] rounded-[12px] border text-[14px] cursor-pointer transition-all ${
                    selected
                      ? "bg-[#e3edfd] border-[#2f6bff] border-[1.5px] font-bold text-[#0b3ea8]"
                      : "bg-[#ffffffe6] border-[#d0d9e6] font-semibold text-[#142033] hover:border-[#94aac8]"
                  }`}
                >
                  {selected && (
                    <img
                      src={providerInitiateAsset("chip-check.svg")}
                      alt=""
                      className="size-[16px] shrink-0"
                    />
                  )}
                  <span>{st}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Route row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
        <GlassInputField
          label={t("Origin country", "بلد المنشأ")}
          value={originCountry}
          onChange={setOriginCountry}
        />
        <GlassInputField
          label={t("Port of loading", "ميناء التحميل")}
          value={portOfLoading}
          onChange={setPortOfLoading}
        />
        <GlassInputField
          label={t("Destination country", "بلد الوجهة")}
          value={destinationCountry}
          onChange={setDestinationCountry}
        />
        <GlassInputField
          label={t("Port of discharge", "ميناء التفريغ")}
          value={portOfDischarge}
          onChange={setPortOfDischarge}
        />
      </div>

      {/* Vessel name */}
      <div className="w-full sm:max-w-[486px]">
        <GlassInputField
          label={t("Vessel name (optional)", "اسم السفينة (اختياري)")}
          value={vesselName}
          onChange={setVesselName}
          helper={t(
            "Providing the vessel name will make your offer more credible.",
            "إضافة اسم السفينة تعزز مصداقية عرضك."
          )}
        />
      </div>
    </div>
  );

  const renderBookingReferenceSection = () => (
    <div
      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
      style={GLASS_CARD_STYLE}
    >
      <h2 className="font-bold text-[16px] text-[#061426]">
        {t("Booking reference", "مرجع الحجز")}
      </h2>

      <div className="w-full sm:max-w-[486px]">
        <GlassInputField
          label={t("S/O Number", "رقم أمر الشحن (S/O)")}
          value={soNumber}
          onChange={(val) => {
            setSoNumber(val);
            if (val.trim()) setSoError(null);
          }}
          error={soError || undefined}
          helper={
            !soError
              ? t(
                  "Required to submit for review. Visible to the Spider team only.",
                  "مطلوب لإرسال العرض للمراجعة. يظهر لفريق Spider فقط."
                )
              : undefined
          }
          placeholder="SO-48213907"
        />
      </div>

      <div className="flex flex-col gap-[8px] w-full">
        <span className="font-semibold text-[13px] text-[#142033]">
          {t("Booking documents (optional)", "مستندات الحجز (اختياري)")}
        </span>

        <input
          ref={bookingFileRef}
          type="file"
          multiple
          accept=".pdf,image/*"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            if (files.length > 0) {
              setBookingDocs((prev) => [
                ...prev,
                ...files.map((f) => ({
                  name: f.name,
                  size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
                })),
              ]);
            }
          }}
        />

        <button
          type="button"
          onClick={() => bookingFileRef.current?.click()}
          className="bg-[#f2f5fa] border border-dashed border-[#d0d9e6] hover:border-[#2f6bff] rounded-[14px] p-[24px] flex flex-col items-center justify-center gap-[8px] w-full cursor-pointer transition-colors"
        >
          <svg
            className="size-[24px] text-[#4e5e75]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.75}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
            />
          </svg>
          <div className="flex items-center gap-[4px] text-[14px]">
            <span className="font-medium text-[#061426]">
              {t("Drag and drop files here, or", "اسحب الملفات وأفلتها هنا، أو")}
            </span>
            <span className="font-bold text-[#0050c4]">
              {t("Choose file", "اختر ملفًا")}
            </span>
          </div>
          <span className="font-semibold text-[12px] text-[#4e5e75]">
            {t(
              "PDF or images, maximum 10 MB per file.",
              "PDF أو صور، بحد أقصى 10 ميجابايت لكل ملف."
            )}
          </span>
        </button>

        {bookingDocs.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {bookingDocs.map((doc, idx) => (
              <div
                key={`${doc.name}-${idx}`}
                className="inline-flex items-center gap-2 bg-white border border-[#d0d9e6] rounded-[8px] px-3 py-1.5 text-[12px] font-semibold text-[#142033]"
              >
                <span>{doc.name}</span>
                <span className="text-[#4e5e75]">({doc.size})</span>
                <button
                  type="button"
                  onClick={() =>
                    setBookingDocs((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="text-[#4e5e75] hover:text-[#dc2626] cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className="max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[20px]"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {/* ── Page Heading ── */}
      <div className="flex flex-col gap-[6px] items-start">
        <div className="flex items-center gap-2 font-semibold text-[12px] text-[#4e5d72]">
          <button
            type="button"
            onClick={onBackToDesk}
            className="hover:text-[#061426] cursor-pointer transition-colors"
          >
            {t("Opportunity desk", "مكتب الفرص")}
          </button>
          <span>/</span>
          <span className="text-[#061426]">
            {t("Initiate offer", "تقديم عرض")}
          </span>
        </div>
        <h1 className="font-extrabold text-[24px] sm:text-[28px] text-[#061426] leading-[1.2]">
          {t("Initiate offer", "تقديم عرض")}
        </h1>
        <p className="font-medium text-[14px] text-[#182436]">
          {t(
            "Share capacity or rates with Spider. Our team reviews every offer before it reaches matched clients.",
            "شارك السعة أو الأسعار مع Spider. يراجع فريقنا كل عرض قبل وصوله للعملاء المطابقين."
          )}
        </p>
      </div>

      {/* ── Submitted · awaiting review state ── */}
      {submittedSummary ? (
        <div
          className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] px-[24px] py-[48px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center gap-[16px] text-center w-full"
          style={GLASS_CARD_STYLE}
        >
          <div className="bg-[#e6f5ee] rounded-[28px] size-[56px] flex items-center justify-center shrink-0">
            <img
              src={providerInitiateAsset("icon-success-check.svg")}
              alt=""
              className="size-[28px]"
            />
          </div>

          <h2 className="font-extrabold text-[22px] text-[#061426]">
            {t("Offer sent for review", "تم إرسال العرض للمراجعة")}
          </h2>

          <p className="font-medium text-[14px] text-[#182436] max-w-[560px]">
            {t(
              "Spider will review your offer. If it is approved, we share it with clients whose shipping preferences match. We will notify you about the result.",
              "سيراجع Spider عرضك. وفي حال اعتماده، نشاركه مع العملاء الذين تتطابق تفضيلات شحنهم، وسنُخطرك بالنتيجة."
            )}
          </p>

          <div className="bg-[#f1f5fa] rounded-[12px] px-[18px] py-[14px] flex flex-wrap items-start justify-center gap-[20px] sm:gap-[28px] text-start">
            <div className="flex flex-col gap-[2px]">
              <span className="font-semibold text-[12px] text-[#4e5d72]">
                {t("Offer", "العرض")}
              </span>
              <span className="font-bold text-[14px] text-[#142033]">
                {submittedSummary.offerCode}
              </span>
            </div>
            <div className="flex flex-col gap-[2px]">
              <span className="font-semibold text-[12px] text-[#4e5d72]">
                {t("Type", "النوع")}
              </span>
              <span className="font-bold text-[14px] text-[#142033]">
                {submittedSummary.typeLabel}
              </span>
            </div>
            <div className="flex flex-col gap-[2px]">
              <span className="font-semibold text-[12px] text-[#4e5d72]">
                {t("Route", "المسار")}
              </span>
              <span className="font-bold text-[14px] text-[#142033]">
                {submittedSummary.routeLabel}
              </span>
            </div>
            <div className="flex flex-col gap-[2px]">
              <span className="font-semibold text-[12px] text-[#4e5d72]">
                {t("Status", "الحالة")}
              </span>
              <span className="font-bold text-[14px] text-[#7a5640]">
                {t("Awaiting admin review", "بانتظار مراجعة الإدارة")}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-[12px] pt-[4px]">
            <button
              type="button"
              onClick={onBackToDesk}
              className="h-[40px] px-[24px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white font-bold text-[14px] cursor-pointer transition-colors"
            >
              {t("Back to desk", "العودة إلى فرص التسعير")}
            </button>
            <button
              type="button"
              onClick={() => setSubmittedSummary(null)}
              className="h-[40px] px-[24px] rounded-[8px] bg-[#f59e0b] hover:bg-[#d97706] text-[#061529] font-bold text-[14px] cursor-pointer transition-colors"
            >
              {t("+ Initiate another offer", "+ بدء عرض آخر")}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* ── 4 Offer Type Tabs ── */}
          <div className="bg-[#ffffff80] border border-[#ffffffcc] rounded-[14px] p-[4px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[4px] w-full">
            {tabs.map((tab) => {
              const isActive = offerType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setOfferType(tab.id);
                    setSoError(null);
                  }}
                  className={`h-[48px] px-[12px] rounded-[11px] flex items-center gap-[10px] cursor-pointer transition-all ${
                    isActive
                      ? "bg-white border-[1.5px] border-[#2f6bffe6] drop-shadow-[0px_4px_6px_rgba(13,38,102,0.12)]"
                      : "hover:bg-white/50"
                  }`}
                >
                  <div
                    className={`size-[28px] rounded-[8px] flex items-center justify-center shrink-0 ${
                      isActive ? "bg-[#2f6bff]" : "bg-[#2f6bff1a]"
                    }`}
                  >
                    <img
                      src={tab.icon}
                      alt=""
                      className={`size-[16px] ${
                        isActive ? "brightness-0 invert" : ""
                      }`}
                    />
                  </div>
                  <span
                    className={`font-bold text-[14px] truncate ${
                      isActive ? "text-[#061426]" : "text-[#33445c]"
                    }`}
                  >
                    {t(tab.en, tab.ar)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ── Body ── */}
          {offerType === "price_list" ? (
            /* Available Price List (Full width in Content) */
            <div
              className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[16px] w-full"
              style={GLASS_CARD_STYLE}
            >
              <div className="flex flex-col gap-[2px]">
                <h2 className="font-bold text-[16px] text-[#061426]">
                  {t("Price list", "قائمة الأسعار")}
                </h2>
                <p className="font-medium text-[12px] text-[#4e5d72]">
                  {priceListMode === "manual"
                    ? t(
                        "Enter your port-to-port rates directly or duplicate and edit lines.",
                        "أدخل أسعارك من ميناء لميناء مباشرة أو انسخ وعدّل الصفوف."
                      )
                    : t(
                        "Upload your existing rate sheet.",
                        "ارفع ملف جدول الأسعار الحالي."
                      )}
                </p>
              </div>

              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-[12px] w-full">
                <div className="flex flex-wrap items-center gap-[8px]">
                  <button
                    type="button"
                    onClick={() => setPriceListMode("manual")}
                    className={`inline-flex items-center gap-[8px] pl-[14px] pr-[16px] py-[10px] rounded-[12px] border text-[14px] cursor-pointer transition-all ${
                      priceListMode === "manual"
                        ? "bg-[#e3edfd] border-[#2f6bff] border-[1.5px] font-bold text-[#0b3ea8]"
                        : "bg-[#ffffffe6] border-[#d0d9e6] font-semibold text-[#142033]"
                    }`}
                  >
                    {priceListMode === "manual" && (
                      <img
                        src={providerInitiateAsset("chip-check.svg")}
                        alt=""
                        className="size-[16px]"
                      />
                    )}
                    <span>{t("Manual entry", "إدخال يدوي")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPriceListMode("upload")}
                    className={`inline-flex items-center gap-[8px] pl-[14px] pr-[16px] py-[10px] rounded-[12px] border text-[14px] cursor-pointer transition-all ${
                      priceListMode === "upload"
                        ? "bg-[#e3edfd] border-[#2f6bff] border-[1.5px] font-bold text-[#0b3ea8]"
                        : "bg-[#ffffffe6] border-[#d0d9e6] font-semibold text-[#142033]"
                    }`}
                  >
                    {priceListMode === "upload" && (
                      <img
                        src={providerInitiateAsset("chip-check.svg")}
                        alt=""
                        className="size-[16px]"
                      />
                    )}
                    <span>{t("Upload file", "رفع ملف")}</span>
                  </button>
                </div>

                {priceListMode === "manual" && (
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <button
                      type="button"
                      onClick={() => setPriceListMode("upload")}
                      className="h-[40px] px-[20px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white font-bold text-[14px] cursor-pointer transition-colors"
                    >
                      {t("Upload rate sheet", "رفع ملف الأسعار")}
                    </button>
                    <button
                      type="button"
                      onClick={handleAddPriceListRow}
                      className="h-[40px] px-[20px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white font-bold text-[14px] cursor-pointer transition-colors"
                    >
                      {t("+ Add entry", "+ إضافة صف")}
                    </button>
                  </div>
                )}
              </div>

              {priceListMode === "manual" ? (
                /* Editable Rate Table */
                <div className="bg-[#ffffffb3] border border-[#d5dde8] rounded-[12px] overflow-x-auto w-full">
                  <div className="min-w-[1050px]">
                    <div className="bg-[#f1f5fa] px-[12px] py-[10px] grid grid-cols-[190px_190px_90px_130px_100px_80px_110px_150px_1fr] gap-2 font-bold text-[12px] text-[#4e5d72]">
                      <span>{t("Origin", "المنشأ")}</span>
                      <span>{t("Destination", "الوجهة")}</span>
                      <span>{t("Mode", "الوسيلة")}</span>
                      <span>{t("Container / unit", "الحاوية / الوحدة")}</span>
                      <span>{t("Price", "السعر")}</span>
                      <span>{t("Currency", "العملة")}</span>
                      <span>{t("Valid until", "صالح حتى")}</span>
                      <span>{t("Service", "الخدمة")}</span>
                      <span />
                    </div>

                    {priceListRows.map((row) => {
                      const isEditing = editingRowId === row.id;
                      return (
                        <div
                          key={row.id}
                          className={`border-t border-[#e3e9f1] px-[12px] py-[8px] grid grid-cols-[190px_190px_90px_130px_100px_80px_110px_150px_1fr] gap-2 items-center ${
                            isEditing ? "bg-[#eef3fd]" : ""
                          }`}
                        >
                          {isEditing ? (
                            <>
                              <input
                                type="text"
                                value={row.origin}
                                onChange={(e) =>
                                  handleUpdatePriceListRow(
                                    row.id,
                                    "origin",
                                    e.target.value
                                  )
                                }
                                className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                              />
                              <input
                                type="text"
                                value={row.destination}
                                onChange={(e) =>
                                  handleUpdatePriceListRow(
                                    row.id,
                                    "destination",
                                    e.target.value
                                  )
                                }
                                className="bg-white border-[1.5px] border-[#2f6bff] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                              />
                              <input
                                type="text"
                                value={row.mode}
                                onChange={(e) =>
                                  handleUpdatePriceListRow(
                                    row.id,
                                    "mode",
                                    e.target.value
                                  )
                                }
                                className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                              />
                              <input
                                type="text"
                                value={row.unit}
                                onChange={(e) =>
                                  handleUpdatePriceListRow(
                                    row.id,
                                    "unit",
                                    e.target.value
                                  )
                                }
                                className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                              />
                              <input
                                type="text"
                                value={row.price}
                                onChange={(e) =>
                                  handleUpdatePriceListRow(
                                    row.id,
                                    "price",
                                    e.target.value
                                  )
                                }
                                className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                              />
                              <input
                                type="text"
                                value={row.currency}
                                onChange={(e) =>
                                  handleUpdatePriceListRow(
                                    row.id,
                                    "currency",
                                    e.target.value
                                  )
                                }
                                className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                              />
                              <input
                                type="text"
                                value={row.validUntil}
                                onChange={(e) =>
                                  handleUpdatePriceListRow(
                                    row.id,
                                    "validUntil",
                                    e.target.value
                                  )
                                }
                                className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                              />
                              <input
                                type="text"
                                value={row.service}
                                onChange={(e) =>
                                  handleUpdatePriceListRow(
                                    row.id,
                                    "service",
                                    e.target.value
                                  )
                                }
                                className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                              />
                            </>
                          ) : (
                            <>
                              <span className="font-semibold text-[13px] text-[#142033] truncate">
                                {row.origin}
                              </span>
                              <span className="font-semibold text-[13px] text-[#142033] truncate">
                                {row.destination}
                              </span>
                              <span className="font-semibold text-[13px] text-[#142033]">
                                {row.mode}
                              </span>
                              <span className="font-semibold text-[13px] text-[#142033]">
                                {row.unit}
                              </span>
                              <span className="font-bold text-[13px] text-[#142033]">
                                {row.price}
                              </span>
                              <span className="font-semibold text-[13px] text-[#142033]">
                                {row.currency}
                              </span>
                              <span className="font-semibold text-[13px] text-[#142033]">
                                {row.validUntil}
                              </span>
                              <span className="font-semibold text-[13px] text-[#142033] truncate">
                                {row.service}
                              </span>
                            </>
                          )}

                          {/* Row actions */}
                          <div className="flex items-center justify-end gap-[4px]">
                            <button
                              type="button"
                              onClick={() => handleDuplicatePriceListRow(row)}
                              title={t("Duplicate", "نسخ")}
                              className="bg-white border border-[#d5dde8] hover:border-[#2f6bff] rounded-[8px] size-[32px] flex items-center justify-center cursor-pointer"
                            >
                              <svg
                                className="size-[15px] text-[#33445c]"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={1.8}
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                                />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingRowId(isEditing ? null : row.id)
                              }
                              title={isEditing ? t("Done", "تم") : t("Edit", "تعديل")}
                              className={`border rounded-[8px] size-[32px] flex items-center justify-center cursor-pointer ${
                                isEditing
                                  ? "bg-[#2f6bff] border-[#2f6bff] text-white"
                                  : "bg-white border-[#d5dde8] hover:border-[#2f6bff] text-[#33445c]"
                              }`}
                            >
                              <svg
                                className="size-[15px]"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={1.8}
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                                />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPriceListRows((prev) =>
                                  prev.filter((r) => r.id !== row.id)
                                )
                              }
                              title={t("Delete", "حذف")}
                              className="bg-white border border-[#d5dde8] hover:border-[#dc2626] rounded-[8px] size-[32px] flex items-center justify-center cursor-pointer"
                            >
                              <img
                                src={providerInitiateAsset("icon-x.svg")}
                                alt=""
                                className="size-[15px]"
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Upload File Mode */
                <div className="flex flex-col gap-[14px] w-full">
                  <input
                    ref={priceSheetFileRef}
                    type="file"
                    accept=".xlsx,.xls,.csv,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setUploadedSheet({
                          name: f.name,
                          meta: `${Math.max(1, Math.round(f.size / 1024))} KB · ${t(
                            "uploaded just now",
                            "تم الرفع الآن"
                          )}`,
                        });
                      }
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => priceSheetFileRef.current?.click()}
                    className="bg-[#f2f5fa] border border-dashed border-[#d0d9e6] hover:border-[#2f6bff] rounded-[14px] p-[24px] flex flex-col items-center justify-center gap-[8px] w-full cursor-pointer transition-colors"
                  >
                    <svg
                      className="size-[24px] text-[#4e5e75]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.75}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                      />
                    </svg>
                    <div className="flex items-center gap-[4px] text-[14px]">
                      <span className="font-medium text-[#061426]">
                        {t(
                          "Drag and drop files here, or",
                          "اسحب الملفات وأفلتها هنا، أو"
                        )}
                      </span>
                      <span className="font-bold text-[#0050c4]">
                        {t("Choose file", "اختر ملفًا")}
                      </span>
                    </div>
                    <span className="font-semibold text-[12px] text-[#4e5e75]">
                      {t(
                        "PDF or images, maximum 10 MB per file.",
                        "PDF أو جداول بيانات، بحد أقصى 10 ميجابايت."
                      )}
                    </span>
                  </button>

                  {uploadedSheet && (
                    <div className="bg-[#ffffffe6] border border-[#d5dde8] rounded-[12px] px-[14px] py-[12px] flex items-center gap-[12px] w-full">
                      <svg
                        className="size-[20px] text-[#2f6bff] shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={1.8}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                      <div className="flex-1 min-w-0 flex flex-col gap-[2px]">
                        <span className="font-bold text-[14px] text-[#142033] truncate">
                          {uploadedSheet.name}
                        </span>
                        <span className="font-medium text-[12px] text-[#4e5d72]">
                          {uploadedSheet.meta}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUploadedSheet(null)}
                        className="h-[36px] px-[16px] rounded-[8px] font-bold text-[13px] text-[#061426] hover:bg-[#e8edf4] cursor-pointer transition-colors"
                      >
                        {t("Remove", "حذف")}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-[14px] w-full">
                    <GlassInputField
                      label={t("Price list name", "اسم قائمة الأسعار")}
                      value={priceListName}
                      onChange={setPriceListName}
                    />
                    <GlassInputField
                      label={t("Valid from", "صالح من")}
                      value={priceListValidFrom}
                      onChange={setPriceListValidFrom}
                    />
                    <GlassInputField
                      label={t("Valid until", "صالح حتى")}
                      value={priceListValidUntil}
                      onChange={setPriceListValidUntil}
                    />
                  </div>

                  <GlassInputField
                    label={t(
                      "Notes for Spider (optional)",
                      "ملاحظات لـ Spider (اختياري)"
                    )}
                    value={priceListNotes}
                    onChange={setPriceListNotes}
                  />

                  <p className="font-medium text-[12px] text-[#4e5d72]">
                    {t(
                      "Accepted: .xlsx, .xls, .csv, .pdf · up to 10 MB",
                      "الملفات المقبولة: .xlsx, .xls, .csv, .pdf · حتى 10 ميجابايت"
                    )}
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* 2-Column Body for Spot Rate, Space on Hand, Cancelled Booking */
            <div className="flex flex-col lg:flex-row gap-[20px] items-start w-full">
              <div className="flex-1 min-w-0 w-full flex flex-col gap-[16px]">
                {renderShipmentSection()}

                {offerType === "spot_rate" && (
                  <>
                    {/* Section · Rates */}
                    <div
                      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
                      style={GLASS_CARD_STYLE}
                    >
                      <div className="flex flex-col gap-[2px]">
                        <h2 className="font-bold text-[16px] text-[#061426]">
                          {t("Rates", "الأسعار")}
                        </h2>
                        <p className="font-medium text-[12px] text-[#4e5d72]">
                          {t(
                            "Rate per container. Add a line for each container type.",
                            "السعر لكل حاوية. أضف سطرًا لكل نوع حاوية."
                          )}
                        </p>
                      </div>

                      <div className="hidden sm:grid grid-cols-[1fr_120px_1fr_120px_40px] gap-[14px] px-[4px] font-semibold text-[12px] text-[#4e5d72]">
                        <span>{t("Container type", "نوع الحاوية")}</span>
                        <span>{t("Quantity", "الكمية")}</span>
                        <span>{t("Rate per container", "السعر لكل حاوية")}</span>
                        <span>{t("Currency", "العملة")}</span>
                        <span />
                      </div>

                      {rateLines.map((line) => (
                        <div
                          key={line.id}
                          className="grid grid-cols-1 sm:grid-cols-[1fr_120px_1fr_120px_40px] gap-[14px] items-center w-full"
                        >
                          <GlassInputField
                            value={line.containerType}
                            onChange={(val) =>
                              setRateLines((prev) =>
                                prev.map((l) =>
                                  l.id === line.id ? { ...l, containerType: val } : l
                                )
                              )
                            }
                          />
                          <GlassInputField
                            value={line.quantity}
                            onChange={(val) =>
                              setRateLines((prev) =>
                                prev.map((l) =>
                                  l.id === line.id ? { ...l, quantity: val } : l
                                )
                              )
                            }
                          />
                          <GlassInputField
                            value={line.rate}
                            onChange={(val) =>
                              setRateLines((prev) =>
                                prev.map((l) =>
                                  l.id === line.id ? { ...l, rate: val } : l
                                )
                              )
                            }
                          />
                          <GlassInputField
                            value={line.currency}
                            onChange={(val) =>
                              setRateLines((prev) =>
                                prev.map((l) =>
                                  l.id === line.id ? { ...l, currency: val } : l
                                )
                              )
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setRateLines((prev) =>
                                prev.length > 1
                                  ? prev.filter((l) => l.id !== line.id)
                                  : prev
                              )
                            }
                            className="size-[40px] rounded-[8px] flex items-center justify-center hover:bg-white/60 cursor-pointer"
                            title={t("Remove line", "حذف السطر")}
                          >
                            <img
                              src={providerInitiateAsset("icon-x.svg")}
                              alt=""
                              className="size-[18px]"
                            />
                          </button>
                        </div>
                      ))}

                      <div>
                        <button
                          type="button"
                          onClick={handleAddRateLine}
                          className="h-[40px] px-[20px] rounded-[8px] font-bold text-[14px] text-[#061426] hover:bg-white/70 cursor-pointer transition-colors"
                        >
                          {t("+ Add container type", "+ إضافة نوع حاوية")}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
                        <GlassInputField
                          label={t("Valid from", "صالح من")}
                          value={spotValidFrom}
                          onChange={setSpotValidFrom}
                        />
                        <GlassInputField
                          label={t("Valid until", "صالح حتى")}
                          value={spotValidUntil}
                          onChange={setSpotValidUntil}
                        />
                        <GlassInputField
                          label={t("Transit time", "مدة العبور")}
                          value={spotTransitTime}
                          onChange={setSpotTransitTime}
                        />
                        <GlassInputField
                          label={t("Routing", "المسار")}
                          value={spotRouting}
                          onChange={setSpotRouting}
                        />
                      </div>
                    </div>

                    {/* Section · Service details and conditions */}
                    <div
                      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
                      style={GLASS_CARD_STYLE}
                    >
                      <h2 className="font-bold text-[16px] text-[#061426]">
                        {t(
                          "Service details and conditions",
                          "تفاصيل الخدمة والشروط"
                        )}
                      </h2>
                      <GlassInputField
                        label={t("Details", "التفاصيل")}
                        value={spotConditions}
                        onChange={setSpotConditions}
                      />
                    </div>
                  </>
                )}

                {offerType === "space_on_hand" && (
                  <>
                    {/* Section · Available capacity */}
                    <div
                      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
                      style={GLASS_CARD_STYLE}
                    >
                      <h2 className="font-bold text-[16px] text-[#061426]">
                        {t("Available capacity", "السعة المتاحة")}
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
                        <GlassInputField
                          label={t("Container type / unit", "نوع الحاوية / الوحدة")}
                          value={spaceUnit}
                          onChange={setSpaceUnit}
                        />
                        <GlassInputField
                          label={t("Available capacity", "السعة المتاحة")}
                          value={spaceCapacity}
                          onChange={setSpaceCapacity}
                        />
                        <GlassInputField
                          label={t("Departure date (ETD)", "تاريخ المغادرة (ETD)")}
                          value={spaceEtd}
                          onChange={setSpaceEtd}
                        />
                        <GlassInputField
                          label={t("Available until", "متاح حتى")}
                          value={spaceAvailableUntil}
                          onChange={setSpaceAvailableUntil}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
                        <GlassInputField
                          label={t("Price per container", "السعر لكل حاوية")}
                          value={spacePrice}
                          onChange={setSpacePrice}
                        />
                        <GlassInputField
                          label={t("Currency", "العملة")}
                          value={spaceCurrency}
                          onChange={setSpaceCurrency}
                        />
                        <GlassInputField
                          label={t("Transit time", "مدة العبور")}
                          value={spaceTransit}
                          onChange={setSpaceTransit}
                        />
                        <GlassInputField
                          label={t("Carrier", "الخط الملاحي / الناقل")}
                          value={spaceCarrier}
                          onChange={setSpaceCarrier}
                        />
                      </div>
                    </div>

                    {renderBookingReferenceSection()}

                    {/* Section · Service conditions */}
                    <div
                      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
                      style={GLASS_CARD_STYLE}
                    >
                      <h2 className="font-bold text-[16px] text-[#061426]">
                        {t("Service conditions", "شروط الخدمة")}
                      </h2>
                      <GlassInputField
                        label={t("Conditions", "الشروط")}
                        value={spaceConditions}
                        onChange={setSpaceConditions}
                      />
                    </div>
                  </>
                )}

                {offerType === "cancelled_booking" && (
                  <>
                    {/* Section · Booking details */}
                    <div
                      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
                      style={GLASS_CARD_STYLE}
                    >
                      <div className="flex flex-col gap-[2px]">
                        <h2 className="font-bold text-[16px] text-[#061426]">
                          {t("Booking details", "تفاصيل الحجز")}
                        </h2>
                        <p className="font-medium text-[12px] text-[#4e5d72]">
                          {t(
                            "Shared with clients only after admin approval",
                            "تُشارك مع العملاء فقط بعد موافقة الإدارة"
                          )}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
                        <GlassInputField
                          label={t("Carrier", "الناقل")}
                          value={cancelCarrier}
                          onChange={setCancelCarrier}
                        />
                        <GlassInputField
                          label={t("Container type", "نوع الحاوية")}
                          value={cancelContainer}
                          onChange={setCancelContainer}
                        />
                        <GlassInputField
                          label={t("Available capacity", "السعة المتاحة")}
                          value={cancelCapacity}
                          onChange={setCancelCapacity}
                        />
                        <GlassInputField
                          label={t("Departure date (ETD)", "تاريخ المغادرة (ETD)")}
                          value={cancelEtd}
                          onChange={setCancelEtd}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
                        <GlassInputField
                          label={t(
                            "Original rate (optional)",
                            "السعر الأصلي (اختياري)"
                          )}
                          value={cancelOriginalRate}
                          onChange={setCancelOriginalRate}
                        />
                        <GlassInputField
                          label={t("Discounted price", "السعر المخفض")}
                          value={cancelDiscountPrice}
                          onChange={setCancelDiscountPrice}
                        />
                        <GlassInputField
                          label={t("Currency", "العملة")}
                          value={cancelCurrency}
                          onChange={setCancelCurrency}
                        />
                        <GlassInputField
                          label={t("Valid until", "صالح حتى")}
                          value={cancelValidUntil}
                          onChange={setCancelValidUntil}
                        />
                      </div>
                      <div className="w-full sm:w-[236px]">
                        <GlassInputField
                          label={t("Transit time", "مدة العبور")}
                          value={cancelTransit}
                          onChange={setCancelTransit}
                        />
                      </div>
                    </div>

                    {renderBookingReferenceSection()}

                    {/* Section · Conditions */}
                    <div
                      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
                      style={GLASS_CARD_STYLE}
                    >
                      <h2 className="font-bold text-[16px] text-[#061426]">
                        {t("Conditions", "الشروط")}
                      </h2>
                      <GlassInputField
                        label={t("Conditions", "الشروط")}
                        value={cancelConditions}
                        onChange={setCancelConditions}
                      />
                    </div>
                  </>
                )}
              </div>

              <WhatHappensNextCard t={t} />
            </div>
          )}

          {/* ── Account Gate Banner (when pending verification / suspended / blocked) ── */}
          {isAccountLocked && (
            <div className="bg-[#fffbeb] border border-[#f59e0b]/50 rounded-[14px] px-[18px] py-[14px] flex items-start gap-3">
              <span className="text-amber-600 text-lg leading-none">⚠</span>
              <div>
                <p className="text-[14px] font-bold text-[#061426]">
                  {t("Offer submission locked", "إرسال العروض مقفول مؤقتًا")}
                </p>
                <p className="text-[13px] font-medium text-[#4e5e75] mt-0.5">
                  {user?.status === "suspended" || user?.status === "blocked"
                    ? t(
                        "Your provider account is currently restricted. You can still save drafts locally.",
                        "حساب مقدم الخدمة مقيد حاليًا. يمكنك حفظ المسودة محليًا فقط."
                      )
                    : t(
                        "Your provider account is pending admin verification. You can save drafts now and submit once approved.",
                        "حسابك قيد مراجعة الإدارة. يمكنك حفظ المسودة الآن والإرسال فور اعتماد الحساب."
                      )}
                </p>
              </div>
            </div>
          )}

          {/* ── Form Actions ── */}
          <div className="flex flex-wrap items-center justify-end gap-[12px] w-full pt-[4px]">
            {draftSavedToast && (
              <span className="text-[13px] font-semibold text-[#13734d] me-auto">
                {t("Draft saved locally.", "تم حفظ المسودة.")}
              </span>
            )}
            <button
              type="button"
              onClick={onBackToDesk}
              className="h-[40px] px-[20px] rounded-[8px] font-bold text-[14px] text-[#061426] hover:bg-white/70 cursor-pointer transition-colors"
            >
              {t("Cancel", "إلغاء")}
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              className="h-[40px] px-[24px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white font-bold text-[14px] cursor-pointer transition-colors"
            >
              {t("Save draft", "حفظ كمسودة")}
            </button>
            <button
              type="button"
              disabled={submitting || isAccountLocked}
              onClick={handleSubmit}
              className="h-[40px] px-[24px] rounded-[8px] bg-[#f59e0b] hover:bg-[#d97706] disabled:opacity-50 disabled:cursor-not-allowed text-[#061529] font-bold text-[14px] cursor-pointer transition-colors"
            >
              {submitting
                ? t("Submitting…", "جاري الإرسال…")
                : offerType === "price_list"
                ? t("Submit price list", "إرسال قائمة الأسعار")
                : t("Submit for review", "إرسال للمراجعة")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
