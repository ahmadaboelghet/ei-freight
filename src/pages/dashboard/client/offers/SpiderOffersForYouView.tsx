/**
 * @file src/pages/dashboard/client/offers/SpiderOffersForYouView.tsx
 * @description 100% Figma-matched `Client (Glass) / Offers for you / Interest sent (EN + AR)` (Node 4026:51043):
 *              - Page Header (`Offers for you` / `عروض لك`)
 *              - Info Explainer banner (`4026:51047`) with `Edit preferences` link to Account tab
 *              - Glass Filter & Sort Toolbar (`4026:51051`): `All · N`, `Sea`, `Air`, `Road` + Sort dropdown
 *              - 3-Column Frosted Glass Curated Offer Cards (`4026:51058`):
 *                  1. Space on Hand (Ningbo -> Port Said, pre-set `Interest sent` banner `4026:51086`)
 *                  2. Spot Rate (Shanghai -> Alexandria, `New` Info badge + `I'm interested` / `Not relevant`)
 *                  3. Limited-time space (Qingdao -> Alexandria, expiring soon + `I'm interested` / `Not relevant`)
 *              - Interactive `I'm interested` -> emerald `Interest sent` state & `Not relevant` dismiss + undo
 *              - Persists interest/dismissed state in localStorage
 *              - Full English (LTR) & Arabic (RTL) support
 */

import React, { useState, useMemo, useRef, useEffect } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../../../../config/firebase";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { respondToCuratedOfferApi } from "../../../../services/clientBackendService";

// ── Types & Seed Data ────────────────────────────────────────────────────────

type OfferMode = "sea" | "air" | "road";
type ModeFilter = "all" | OfferMode;
type SortKey = "expiring" | "price_asc" | "newest";

interface CuratedOfferFact {
  labelEn: string;
  labelAr: string;
  valueEn: string;
  valueAr: string;
}

interface CuratedOffer {
  id: string;
  badgeTypeEn: string;
  badgeTypeAr: string;
  isNew?: boolean;
  mode: OfferMode;
  modeLabelEn: string;
  modeLabelAr: string;
  originEn: string;
  originAr: string;
  destinationEn: string;
  destinationAr: string;
  facts: [CuratedOfferFact, CuratedOfferFact, CuratedOfferFact];
  priceUsd: number;
  priceDisplay: string;
  priceUnitEn: string;
  priceUnitAr: string;
  validUntilIso: string;
  validityEn: string;
  validityAr: string;
  expiringSoon: boolean;
  noteEn: string;
  noteAr: string;
  createdRank: number;
}

const CURATED_OFFERS: CuratedOffer[] = [
  {
    id: "offer-ningbo-portsaid",
    badgeTypeEn: "Space on hand",
    badgeTypeAr: "مساحة متاحة",
    isNew: true,
    mode: "sea",
    modeLabelEn: "Sea · FCL",
    modeLabelAr: "بحري · FCL",
    originEn: "Ningbo (CNNGB), China",
    originAr: "نينغبو (CNNGB)، الصين",
    destinationEn: "Port Said (EGPSD), Egypt",
    destinationAr: "بورسعيد (EGPSD)، مصر",
    facts: [
      {
        labelEn: "Available",
        labelAr: "متاح",
        valueEn: "8 × 40′ HC",
        valueAr: "8 × 40′ HC",
      },
      {
        labelEn: "Departure",
        labelAr: "المغادرة",
        valueEn: "4 Dec 2026",
        valueAr: "4 ديسمبر 2026",
      },
      {
        labelEn: "Transit",
        labelAr: "مدة الشحن",
        valueEn: "26 days",
        valueAr: "26 يومًا",
      },
    ],
    priceUsd: 2290,
    priceDisplay: "USD 2,290",
    priceUnitEn: "per 40′ HC",
    priceUnitAr: "لكل 40′ HC",
    validUntilIso: "2026-11-30",
    validityEn: "Valid until 30 Nov 2026 · Expiring soon",
    validityAr: "صالح حتى 30 نوفمبر 2026 · ينتهي قريبًا",
    expiringSoon: true,
    noteEn: "Space confirmed. Cargo ready by 1 Dec 2026.",
    noteAr: "المساحة مؤكدة. البضاعة جاهزة بحلول 1 ديسمبر 2026.",
    createdRank: 2,
  },
  {
    id: "offer-shanghai-alex",
    badgeTypeEn: "Spot rate",
    badgeTypeAr: "سعر فوري",
    isNew: true,
    mode: "sea",
    modeLabelEn: "Sea · FCL",
    modeLabelAr: "بحري · FCL",
    originEn: "Shanghai (CNSHA), China",
    originAr: "شنغهاي (CNSHA)، الصين",
    destinationEn: "Alexandria (EGALY), Egypt",
    destinationAr: "الإسكندرية (EGALY)، مصر",
    facts: [
      {
        labelEn: "Containers",
        labelAr: "الحاويات",
        valueEn: "40′ HC · 20′ GP",
        valueAr: "40′ HC · 20′ GP",
      },
      {
        labelEn: "Routing",
        labelAr: "المسار",
        valueEn: "Direct",
        valueAr: "مباشر",
      },
      {
        labelEn: "Transit",
        labelAr: "مدة الشحن",
        valueEn: "26 days",
        valueAr: "26 يومًا",
      },
    ],
    priceUsd: 2380,
    priceDisplay: "USD 2,380",
    priceUnitEn: "per 40′ HC",
    priceUnitAr: "لكل 40′ HC",
    validUntilIso: "2026-12-10",
    validityEn: "Valid until 10 Dec 2026",
    validityAr: "صالح حتى 10 ديسمبر 2026",
    expiringSoon: false,
    noteEn: "14 days destination free time.",
    noteAr: "14 يومًا فترة سماح في الوجهة.",
    createdRank: 1,
  },
  {
    id: "offer-qingdao-alex",
    badgeTypeEn: "Limited-time space",
    badgeTypeAr: "مساحة لفترة محدودة",
    mode: "sea",
    modeLabelEn: "Sea · FCL",
    modeLabelAr: "بحري · FCL",
    originEn: "Qingdao (CNTAO), China",
    originAr: "تشينغداو (CNTAO)، الصين",
    destinationEn: "Alexandria (EGALY), Egypt",
    destinationAr: "الإسكندرية (EGALY)، مصر",
    facts: [
      {
        labelEn: "Available",
        labelAr: "متاح",
        valueEn: "3 × 40′ HC",
        valueAr: "3 × 40′ HC",
      },
      {
        labelEn: "Departure",
        labelAr: "المغادرة",
        valueEn: "1 Dec 2026",
        valueAr: "1 ديسمبر 2026",
      },
      {
        labelEn: "Transit",
        labelAr: "مدة الشحن",
        valueEn: "27 days",
        valueAr: "27 يومًا",
      },
    ],
    priceUsd: 1840,
    priceDisplay: "USD 1,840",
    priceUnitEn: "per 40′ HC",
    priceUnitAr: "لكل 40′ HC",
    validUntilIso: "2026-11-28",
    validityEn: "Valid until 28 Nov 2026 · Expiring soon",
    validityAr: "صالح حتى 28 نوفمبر 2026 · ينتهي قريبًا",
    expiringSoon: true,
    noteEn: "Booking must be confirmed before 28 Nov.",
    noteAr: "يجب تأكيد الحجز قبل 28 نوفمبر.",
    createdRank: 3,
  },
];

const INTEREST_STORAGE_KEY = "spider_client_offers_interest_v1";
const DISMISSED_STORAGE_KEY = "spider_client_offers_dismissed_v1";

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(135deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

export interface SpiderOffersForYouViewProps {
  userId?: string;
  isDemoMode?: boolean;
  onEditPreferences: () => void;
}

// ── Crisp Inline SVG Icons ───────────────────────────────────────────────────

function InfoCircleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1d4f91" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}

function ShipIcon({ color = "#1f5fe0", size = 16 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 20c2 0 3-1 4-1s2 1 4 1 3-1 4-1 2 1 4 1 2-1 4-1" />
      <path d="M4 17l-1-6h18l-1 6" />
      <path d="M12 4v7" />
      <path d="M8 7h8" />
    </svg>
  );
}

function AirIcon({ color = "#4e5e75", size = 16 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
    </svg>
  );
}

function RoadIcon({ color = "#4e5e75", size = 16 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </svg>
  );
}

function CheckIcon({ color = "currentColor", size = 16 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
    </svg>
  );
}

function ClockIcon({ color }: { color: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function ChevronDownIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
      aria-hidden
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────

export function SpiderOffersForYouView({
  userId,
  isDemoMode = false,
  onEditPreferences,
}: SpiderOffersForYouViewProps) {
  const { isArabic, t } = useLanguage();

  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey>("expiring");
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  const interestKey = `${INTEREST_STORAGE_KEY}_${userId || "demo"}`;
  const dismissedKey = `${DISMISSED_STORAGE_KEY}_${userId || "demo"}`;

  // Live Firestore curatedOffers for real accounts; Figma showcase offers in Demo Mode
  const [liveOffers, setLiveOffers] = useState<CuratedOffer[]>(() =>
    isDemoMode ? CURATED_OFFERS : []
  );

  // Default state (Figma 4026:50687): all cards start with `I'm interested` / `Not relevant`;
  // clicking `I'm interested` transitions the card into `Interest sent` (Figma 4026:51043).
  const [interestedIds, setInterestedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(interestKey);
      if (raw) return JSON.parse(raw) as string[];
    } catch {
      // ignore
    }
    return [];
  });

  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(dismissedKey);
      if (raw) return JSON.parse(raw) as string[];
    } catch {
      // ignore
    }
    return [];
  });

  // Subscribe to Firestore curatedOffers & user's persisted responses when authenticated
  useEffect(() => {
    if (isDemoMode || !userId) {
      setLiveOffers(CURATED_OFFERS);
      return;
    }

    const unsubOffers = onSnapshot(
      collection(db, "curatedOffers"),
      (snap) => {
        const mapped: CuratedOffer[] = [];
        snap.docs.forEach((docSnap, idx) => {
          const d = docSnap.data() as Record<string, unknown>;
          const status = String(d.status || "published").toLowerCase();
          if (status === "draft" || status === "rejected" || status === "archived") return;

          // Respect targetClientIds if Admin distributed to specific clients
          if (
            Array.isArray(d.targetClientIds) &&
            d.targetClientIds.length > 0 &&
            !d.targetClientIds.includes(userId)
          ) {
            return;
          }

          const modeRaw = String(d.mode || "sea").toLowerCase();
          const mode: OfferMode = modeRaw.includes("air")
            ? "air"
            : modeRaw.includes("road")
            ? "road"
            : "sea";
          const validIso = String(d.validUntilIso || d.validUntil || "2026-12-31");
          const daysLeft = Math.ceil(
            (new Date(validIso).getTime() - Date.now()) / 86_400_000
          );

          mapped.push({
            id: docSnap.id,
            badgeTypeEn: String(d.badgeTypeEn || d.offerType || "Spot rate"),
            badgeTypeAr: String(d.badgeTypeAr || d.offerType || "سعر فوري"),
            isNew: Boolean(d.isNew ?? true),
            mode,
            modeLabelEn: String(d.modeLabelEn || `${mode.toUpperCase()} Freight`),
            modeLabelAr: String(
              d.modeLabelAr ||
                (mode === "air" ? "شحن جوي" : mode === "road" ? "شحن بري" : "شحن بحري")
            ),
            originEn: String(d.originEn || d.origin || "Origin"),
            originAr: String(d.originAr || d.origin || "المنشأ"),
            destinationEn: String(d.destinationEn || d.destination || "Destination"),
            destinationAr: String(d.destinationAr || d.destination || "الوجهة"),
            facts: Array.isArray(d.facts) && d.facts.length === 3
              ? (d.facts as [CuratedOfferFact, CuratedOfferFact, CuratedOfferFact])
              : [
                  {
                    labelEn: "Capacity",
                    labelAr: "السعة",
                    valueEn: String(d.capacity || "Available"),
                    valueAr: String(d.capacity || "متاح"),
                  },
                  {
                    labelEn: "Departure",
                    labelAr: "المغادرة",
                    valueEn: String(d.etd || "Weekly"),
                    valueAr: String(d.etd || "أسبوعي"),
                  },
                  {
                    labelEn: "Transit",
                    labelAr: "مدة الشحن",
                    valueEn: String(d.transit || "—"),
                    valueAr: String(d.transit || "—"),
                  },
                ],
            priceUsd: Number(d.priceUsd || d.price || 0),
            priceDisplay: String(d.priceDisplay || `USD ${Number(d.price || 0).toLocaleString("en-US")}`),
            priceUnitEn: String(d.priceUnitEn || "per unit"),
            priceUnitAr: String(d.priceUnitAr || "للوحدة"),
            validUntilIso: validIso,
            validityEn: String(d.validityEn || `Valid until ${validIso}`),
            validityAr: String(d.validityAr || `صالح حتى ${validIso}`),
            expiringSoon: daysLeft >= 0 && daysLeft <= 7,
            noteEn: String(d.noteEn || d.notes || "Reviewed by Spider brokerage team."),
            noteAr: String(d.noteAr || d.notes || "تمت المراجعة بواسطة فريق Spider."),
            createdRank: idx + 1,
          });
        });
        setLiveOffers(mapped);
      },
      () => {
        setLiveOffers([]);
      }
    );

    const unsubResponses = onSnapshot(
      collection(db, "users", userId, "curatedOfferResponses"),
      (snap) => {
        const nextInt: string[] = [];
        const nextDis: string[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as { action?: string };
          if (d.action === "interested") nextInt.push(docSnap.id);
          else if (d.action === "dismissed") nextDis.push(docSnap.id);
        });
        setInterestedIds(nextInt);
        setDismissedIds(nextDis);
      },
      () => {
        // Fallback to localStorage state on offline error
      }
    );

    return () => {
      unsubOffers();
      unsubResponses();
    };
  }, [isDemoMode, userId]);

  const [toast, setToast] = useState<{ message: string; undoId?: string } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = (message: string, undoId?: string) => {
    setToast({ message, undoId });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const persistInterest = (next: string[]) => {
    setInterestedIds(next);
    try {
      localStorage.setItem(interestKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistDismissed = (next: string[]) => {
    setDismissedIds(next);
    try {
      localStorage.setItem(dismissedKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleMarkInterested = (offerId: string) => {
    const offer = liveOffers.find((o) => o.id === offerId);
    if (!interestedIds.includes(offerId)) {
      persistInterest([...interestedIds, offerId]);
    }
    void respondToCuratedOfferApi({
      offerId,
      action: "interested",
      routeSummary: offer
        ? `${offer.originEn} -> ${offer.destinationEn}`
        : undefined,
      priceDisplay: offer?.priceDisplay,
    }).catch((err) => console.warn("[Offers] Cloud interest sync failed:", err));

    showToast(
      t(
        "Your interest has been sent to our brokerage team.",
        "تم إرسال اهتمامك إلى فريق الوساطة لدينا."
      )
    );
  };

  const handleDismissOffer = (offerId: string) => {
    if (!dismissedIds.includes(offerId)) {
      persistDismissed([...dismissedIds, offerId]);
    }
    void respondToCuratedOfferApi({
      offerId,
      action: "dismissed",
    }).catch((err) => console.warn("[Offers] Cloud dismiss sync failed:", err));

    showToast(
      t("Offer hidden from your feed.", "تم إخفاء العرض من قائمتك."),
      offerId
    );
  };

  const handleUndoDismiss = (offerId: string) => {
    persistDismissed(dismissedIds.filter((id) => id !== offerId));
    void respondToCuratedOfferApi({
      offerId,
      action: "restore",
    }).catch((err) => console.warn("[Offers] Cloud restore sync failed:", err));
    setToast(null);
  };

  const activeOffers = useMemo(
    () => liveOffers.filter((o) => !dismissedIds.includes(o.id)),
    [liveOffers, dismissedIds]
  );

  const visibleOffers = useMemo(() => {
    const filtered = activeOffers.filter((o) =>
      modeFilter === "all" ? true : o.mode === modeFilter
    );
    return [...filtered].sort((a, b) => {
      if (sortBy === "price_asc") return a.priceUsd - b.priceUsd;
      if (sortBy === "newest") return a.createdRank - b.createdRank;
      // Default: expiring soonest (Figma order: Space on hand, Spot rate, Limited-time or by validUntil)
      return a.validUntilIso.localeCompare(b.validUntilIso);
    });
  }, [activeOffers, modeFilter, sortBy]);

  const sortLabels: Record<SortKey, string> = {
    expiring: t("Sort: Expiring soonest", "الترتيب: الأقرب انتهاءً"),
    price_asc: t("Sort: Lowest price", "الترتيب: الأقل سعرًا"),
    newest: t("Sort: Newest first", "الترتيب: الأحدث أولًا"),
  };

  const modeChips: { id: ModeFilter; label: string }[] = [
    {
      id: "all",
      label: t(`All · ${activeOffers.length}`, `الكل · ${activeOffers.length}`),
    },
    { id: "sea", label: t("Sea", "بحري") },
    { id: "air", label: t("Air", "جوي") },
    { id: "road", label: t("Road", "بري") },
  ];

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[24px]">
      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 end-6 z-50 flex items-center gap-[12px] px-[18px] py-[12px] rounded-[12px] bg-[#061529]/95 backdrop-blur-md border border-white/15 text-white shadow-[0_12px_32px_rgba(6,21,41,0.32)]"
        >
          <span className="w-[8px] h-[8px] rounded-[2px] bg-[#16a34a] shrink-0" />
          <span className="text-[13px] font-bold">{toast.message}</span>
          {toast.undoId && (
            <button
              type="button"
              onClick={() => handleUndoDismiss(toast.undoId!)}
              className="text-[12px] font-bold text-[#8cc7ff] hover:text-white underline cursor-pointer"
            >
              {t("Undo", "تراجع")}
            </button>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          1. PAGE HEADER (Figma 4026:51046)
      ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-[4px]">
        <h1 className="text-[26px] sm:text-[28px] font-bold leading-[38px] sm:leading-[44px] text-[#061426]">
          {t("Offers for you", "عروض لك")}
        </h1>
        <p className="text-[13px] font-medium leading-[22px] text-[#4e5e75]">
          {t(
            "Freight offers curated by our team based on your shipping preferences.",
            "عروض شحن اختارها فريقنا وفقًا لتفضيلات الشحن لديك."
          )}
        </p>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. EXPLAINER BANNER (Figma 4026:51047)
      ───────────────────────────────────────────────────────────── */}
      <div className="bg-[#eef3fa] border border-[#c9d4e3] rounded-[12px] px-[16px] py-[12px] flex flex-col sm:flex-row sm:items-center gap-[10px]">
        <div className="flex items-start sm:items-center gap-[10px] flex-1 min-w-0">
          <span className="shrink-0 mt-0.5 sm:mt-0">
            <InfoCircleIcon />
          </span>
          <p className="text-[13px] font-medium leading-[20px] text-[#182436]">
            {t(
              "These offers are separate from quotes for your requests. They are optional, reviewed by Spider, and based on the preferences in your profile.",
              "هذه العروض منفصلة عن عروض الأسعار الخاصة بطلباتك. وهي اختيارية، يراجعها Spider، وتعتمد على التفضيلات في ملفك."
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onEditPreferences}
          className="text-[13px] font-bold text-[#0062e6] hover:text-[#004bb5] hover:underline whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
        >
          {t("Edit preferences", "تعديل التفضيلات")}
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. FILTER & SORT TOOLBAR (Figma 4026:51051)
      ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-[10px]">
        {/* Mode Chips */}
        <div className="flex flex-wrap items-center gap-[8px]">
          {modeChips.map((chip) => {
            const selected = modeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setModeFilter(chip.id)}
                className={`inline-flex items-center gap-[8px] px-[15px] py-[9px] rounded-[12px] text-[14px] transition-all cursor-pointer ${
                  selected
                    ? "bg-[#e3edfd] border-[1.5px] border-[#2f6bff] text-[#0b3ea8] font-bold shadow-[0_2px_8px_rgba(47,107,255,0.12)]"
                    : "bg-white/90 border border-[#d0d9e6] text-[#142033] font-semibold hover:bg-white hover:border-[#9eb3d1]"
                }`}
              >
                {chip.id === "sea" && (
                  <ShipIcon color={selected ? "#0b3ea8" : "#4e5e75"} size={16} />
                )}
                {chip.id === "air" && (
                  <AirIcon color={selected ? "#0b3ea8" : "#4e5e75"} size={16} />
                )}
                {chip.id === "road" && (
                  <RoadIcon color={selected ? "#0b3ea8" : "#4e5e75"} size={16} />
                )}
                <span>{chip.label}</span>
                {selected && <CheckIcon color="#0b3ea8" size={15} />}
              </button>
            );
          })}
        </div>

        {/* Sort Dropdown Chip */}
        <div ref={sortRef} className="relative">
          <button
            type="button"
            onClick={() => setSortOpen((o) => !o)}
            className="inline-flex items-center gap-[8px] px-[15px] py-[9px] rounded-[12px] bg-white/90 border border-[#d0d9e6] text-[#142033] text-[14px] font-semibold hover:bg-white hover:border-[#9eb3d1] transition-all cursor-pointer"
          >
            <span>{sortLabels[sortBy]}</span>
            <ChevronDownIcon open={sortOpen} />
          </button>

          {sortOpen && (
            <div className="absolute end-0 mt-1.5 z-30 min-w-[210px] rounded-[12px] bg-white/95 backdrop-blur-md border border-[#d0d9e6] shadow-[0_12px_28px_rgba(10,31,61,0.14)] p-1.5">
              {(["expiring", "price_asc", "newest"] as SortKey[]).map((key) => {
                const active = sortBy === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSortBy(key);
                      setSortOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] text-[13px] transition-colors cursor-pointer ${
                      active
                        ? "bg-[#e3edfd] text-[#0b3ea8] font-bold"
                        : "text-[#142033] font-medium hover:bg-[#f2f5fa]"
                    }`}
                  >
                    <span>{sortLabels[key]}</span>
                    {active && <CheckIcon color="#0b3ea8" size={14} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4. OFFER CARDS GRID (Figma 4026:51058)
      ───────────────────────────────────────────────────────────── */}
      {visibleOffers.length === 0 ? (
        <div
          style={GLASS_CARD_STYLE}
          className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[36px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center text-center gap-[12px]"
        >
          <h3 className="text-[17px] font-bold text-[#061426]">
            {t(
              "No matching offers right now",
              "لا توجد عروض مطابقة حاليًا"
            )}
          </h3>
          <p className="text-[13px] font-medium text-[#4e5e75] max-w-[440px]">
            {t(
              "Try switching the freight mode filter or restoring hidden offers.",
              "جرّب تغيير فلتر نمط الشحن أو استعادة العروض المخفية."
            )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-[10px] pt-1">
            {modeFilter !== "all" && (
              <button
                type="button"
                onClick={() => setModeFilter("all")}
                className="h-[38px] px-[18px] rounded-[8px] bg-[#0062e6] hover:bg-[#0050c4] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("Show all modes", "عرض كل الأنماط")}
              </button>
            )}
            {dismissedIds.length > 0 && (
              <button
                type="button"
                onClick={() => persistDismissed([])}
                className="h-[38px] px-[18px] rounded-[8px] bg-white border border-[#d0d9e6] text-[#061426] text-[13px] font-bold hover:bg-[#f2f5fa] cursor-pointer"
              >
                {t("Restore hidden offers", "استعادة العروض المخفية")}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[20px] items-stretch">
          {visibleOffers.map((offer) => {
            const isInterested = interestedIds.includes(offer.id);
            const routeArrow = isArabic ? "←" : "→";
            const isExpiredOffer =
              !isDemoMode &&
              Boolean(offer.validUntilIso) &&
              new Date(`${offer.validUntilIso}T23:59:59`).getTime() < Date.now();

            return (
              <article
                key={offer.id}
                style={GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[20px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] justify-between"
              >
                <div className="flex flex-col gap-[14px]">
                  {/* Top Row: Offer Type Badge + Optional `New` Info Badge */}
                  <div className="flex items-center justify-between gap-[8px]">
                    <span className="inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full bg-[#e8edf4]">
                      <span className="w-[6px] h-[6px] bg-[#46566a] shrink-0" />
                      <span className="text-[12px] font-bold leading-[20px] text-[#46566a]">
                        {isArabic ? offer.badgeTypeAr : offer.badgeTypeEn}
                      </span>
                    </span>

                    {offer.isNew && !isInterested && (
                      <span className="inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full bg-[#e8f1ff]">
                        <span className="w-[6px] h-[6px] bg-[#1d4f91] shrink-0" />
                        <span className="text-[12px] font-bold leading-[20px] text-[#1d4f91]">
                          {t("New", "جديد")}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Mode Row */}
                  <div className="inline-flex items-center gap-[6px]">
                    {offer.mode === "air" ? (
                      <AirIcon color="#1f5fe0" size={16} />
                    ) : offer.mode === "road" ? (
                      <RoadIcon color="#1f5fe0" size={16} />
                    ) : (
                      <ShipIcon color="#1f5fe0" size={16} />
                    )}
                    <span className="text-[12px] font-bold text-[#1f5fe0]">
                      {isArabic ? offer.modeLabelAr : offer.modeLabelEn}
                    </span>
                  </div>

                  {/* Route (2-line Origin -> Destination) */}
                  <div className="flex flex-col gap-[2px] text-[15px] font-bold leading-[22px] text-[#061426]">
                    <p>{isArabic ? offer.originAr : offer.originEn}</p>
                    <p>
                      {routeArrow}{" "}
                      {isArabic ? offer.destinationAr : offer.destinationEn}
                    </p>
                  </div>

                  {/* Facts Strip (3 Columns) */}
                  <div className="border-y border-[#e3e9f1] py-[12px] grid grid-cols-3 gap-[12px]">
                    {offer.facts.map((fact, idx) => (
                      <div key={idx} className="flex flex-col gap-[2px] min-w-0">
                        <span className="text-[11px] font-semibold text-[#4e5e75] truncate">
                          {isArabic ? fact.labelAr : fact.labelEn}
                        </span>
                        <span className="text-[13px] font-bold text-[#142033] truncate">
                          {isArabic ? fact.valueAr : fact.valueEn}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Price Row */}
                  <div className="flex items-baseline gap-[6px]">
                    <span
                      dir="ltr"
                      className="text-[24px] font-bold leading-[30px] text-[#061426]"
                    >
                      {offer.priceDisplay}
                    </span>
                    <span className="text-[12px] font-semibold text-[#4e5e75]">
                      {isArabic ? offer.priceUnitAr : offer.priceUnitEn}
                    </span>
                  </div>

                  {/* Validity Row */}
                  <div className="inline-flex items-center gap-[6px]">
                    <ClockIcon
                      color={offer.expiringSoon ? "#8a5a00" : "#4e5e75"}
                    />
                    <span
                      className={`text-[12px] font-semibold ${
                        offer.expiringSoon
                          ? "text-[#8a5a00]"
                          : "text-[#4e5e75]"
                      }`}
                    >
                      {isArabic ? offer.validityAr : offer.validityEn}
                    </span>
                  </div>

                  {/* Offer Note */}
                  <p className="text-[12px] font-medium leading-[19px] text-[#182436]">
                    {isArabic ? offer.noteAr : offer.noteEn}
                  </p>
                </div>

                {/* Card Footer: Interest Sent Banner (4026:51086) OR Action Buttons */}
                {isInterested ? (
                  <div className="bg-[#e6f5ee] rounded-[10px] px-[12px] py-[10px] flex items-center gap-[8px]">
                    <span className="shrink-0">
                      <CheckIcon color="#1f7a4a" size={16} />
                    </span>
                    <p className="text-[12px] font-bold leading-[18px] text-[#1f7a4a]">
                      {t(
                        "Your interest has been sent. Our team will contact you to confirm details.",
                        "تم إرسال اهتمامك. سيتواصل معك فريقنا لتأكيد التفاصيل."
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-[8px]">
                    <button
                      type="button"
                      disabled={isExpiredOffer}
                      onClick={() => handleMarkInterested(offer.id)}
                      className={`flex-1 h-[40px] px-[20px] rounded-[8px] text-[14px] font-bold transition-all ${
                        isExpiredOffer
                          ? "bg-[#e2e8f0] text-[#64748b] cursor-not-allowed"
                          : "bg-[#f1a037] hover:bg-[#e59225] text-[#061529] shadow-[0_4px_12px_rgba(241,160,55,0.26)] active:scale-[0.98] cursor-pointer"
                      }`}
                    >
                      {isExpiredOffer
                        ? t("Expired", "منتهي الصلاحية")
                        : t("I'm interested", "أنا مهتم")}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDismissOffer(offer.id)}
                      className="h-[40px] px-[16px] rounded-[8px] text-[#0050c4] hover:bg-white/70 text-[14px] font-bold transition-colors cursor-pointer shrink-0"
                    >
                      {t("Not relevant", "غير مناسب")}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
