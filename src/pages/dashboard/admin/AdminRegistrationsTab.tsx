import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { ClientProfile, ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { IconCheck, IconClose } from "../../../components/ui/Icons";
import {
  ALL_WORLD_COUNTRIES,
  findCountryByEnName,
} from "../../../features/auth/domain/countries";
import { VerificationDocumentsCard } from "./VerificationDocumentsCard";

interface AdminRegistrationsTabProps {
  clients: ClientProfile[];
  providers: ProviderProfile[];
  onApproveClient: (clientId: string) => Promise<void>;
  onRejectClient: (clientId: string, reason?: string) => Promise<void>;
  onSuspendClient?: (clientId: string) => Promise<void>;
  onApproveProvider: (providerId: string) => Promise<void>;
  onRejectProvider: (providerId: string, reason?: string) => Promise<void>;
  onSuspendProvider?: (providerId: string) => Promise<void>;
  onRequestMoreInfo?: (
    role: "client" | "provider",
    accountId: string,
    message: string
  ) => Promise<void>;
}

type SelectedRef =
  | { kind: "client"; id: string; fallback: ClientProfile }
  | { kind: "provider"; id: string; fallback: ProviderProfile }
  | null;

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(166deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

const GLASS_BUTTON_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(173deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

const GLASS_DIALOG_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(159deg, rgba(255, 255, 255, 0.6) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.9) 100%)",
};

export function AdminRegistrationsTab({
  clients,
  providers,
  onApproveClient,
  onRejectClient,
  onSuspendClient,
  onApproveProvider,
  onRejectProvider,
  onSuspendProvider,
  onRequestMoreInfo,
}: AdminRegistrationsTabProps) {
  const [, setSearchParams] = useSearchParams();
  const { lang, isArabic, t } = useLanguage();
  const [selectedRef, setSelectedRef] = useState<SelectedRef>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showMoreInfoDialog, setShowMoreInfoDialog] = useState(false);
  const [moreInfoMsg, setMoreInfoMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [justApprovedInfo, setJustApprovedInfo] = useState<{
    id: string;
    atIso: string;
  } | null>(null);

  const pendingClients = useMemo(
    () => clients.filter((c) => c.status === "pending_approval"),
    [clients]
  );
  const pendingProviders = useMemo(
    () => providers.filter((p) => p.status === "pending_approval"),
    [providers]
  );

  // Resolve live Firestore record so updates (status, newly uploaded docs) appear immediately
  const activeReview = useMemo(() => {
    if (!selectedRef) return null;
    if (selectedRef.kind === "client") {
      const live = clients.find((c) => c.id === selectedRef.id);
      return { kind: "client" as const, data: live || selectedRef.fallback };
    }
    const live = providers.find((p) => p.id === selectedRef.id);
    return { kind: "provider" as const, data: live || selectedRef.fallback };
  }, [selectedRef, clients, providers]);

  const formatDate = (iso?: string) => {
    if (!iso) return t("Recently", "حديثاً");
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatClassification = (cls?: string) => {
    if (cls === "carrier") return t("Carrier", "ناقل");
    if (cls === "nvocc") return "NVOCC";
    if (cls === "agent") return t("Booking Agent", "وكيل حجز");
    if (cls === "consolidator") return t("Consolidator", "مُجمّع شحن");
    return t("Freight Forwarder", "وكيل شحن");
  };

  const formatClientType = (type?: string) => {
    if (type === "personal") return t("Individual", "فردي");
    if (type === "freelancer") return t("Logistics Freelancer", "مستقل لوجستي");
    return t("Business", "شركة");
  };

  const formatMode = (mode: string) => {
    const m = mode.toLowerCase();
    if (m === "sea") return t("Sea", "بحري");
    if (m === "air") return t("Air", "جوي");
    if (m === "road") return t("Road", "بري");
    return mode;
  };

  const localizeCountry = (rawCountry?: string) => {
    if (!rawCountry) return "";
    const trimmed = rawCountry.trim();
    const byCode = ALL_WORLD_COUNTRIES.find(
      (c) => c.code.toUpperCase() === trimmed.toUpperCase()
    );
    if (byCode) return isArabic ? byCode.ar : byCode.en;
    const byEn = findCountryByEnName(trimmed);
    if (byEn) return isArabic ? byEn.ar : byEn.en;
    const byAr = ALL_WORLD_COUNTRIES.find((c) => c.ar === trimmed);
    if (byAr) return isArabic ? byAr.ar : byAr.en;
    return trimmed;
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const handleCloseReview = () => {
    setSelectedRef(null);
    setJustApprovedInfo(null);
    setShowRejectDialog(false);
    setShowMoreInfoDialog(false);
    setRejectReason("");
    setMoreInfoMsg("");
  };

  const handleApprove = async () => {
    if (!activeReview) return;
    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      if (activeReview.kind === "client") {
        await onApproveClient(activeReview.data.id);
      } else {
        await onApproveProvider(activeReview.data.id);
      }
      setSelectedRef((prev) => {
        if (!prev) return null;
        if (prev.kind === "client" && activeReview.kind === "client") {
          return {
            ...prev,
            fallback: { ...activeReview.data, status: "approved", reviewedAt: nowIso },
          };
        }
        if (prev.kind === "provider" && activeReview.kind === "provider") {
          return {
            ...prev,
            fallback: { ...activeReview.data, status: "approved", reviewedAt: nowIso },
          };
        }
        return prev;
      });
      setJustApprovedInfo({ id: activeReview.data.id, atIso: nowIso });
      showToast(t("Account approved.", "تم اعتماد الحساب."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuspend = async () => {
    if (!activeReview) return;
    setSubmitting(true);
    try {
      if (activeReview.kind === "client") {
        await onSuspendClient?.(activeReview.data.id);
      } else {
        await onSuspendProvider?.(activeReview.data.id);
      }
      showToast(t("Account suspended.", "تم إيقاف الحساب."));
      handleCloseReview();
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!activeReview) return;
    const reasonTrimmed = rejectReason.trim();
    if (!reasonTrimmed) return;
    setSubmitting(true);
    try {
      if (activeReview.kind === "client") {
        await onRejectClient(activeReview.data.id, reasonTrimmed);
      } else {
        await onRejectProvider(activeReview.data.id, reasonTrimmed);
      }
      setShowRejectDialog(false);
      setRejectReason("");
      handleCloseReview();
      showToast(t("Registration rejected.", "تم رفض طلب التسجيل."));
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (status: string) => {
    if (status === "approved") {
      return (
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold tracking-[0.06em] uppercase bg-[#e6f5ee] text-[#13734d] whitespace-nowrap">
          <span className="w-[6px] h-[6px] bg-[#13734d] shrink-0" />
          {t("Approved", "معتمد")}
        </span>
      );
    }
    if (status === "rejected" || status === "suspended" || status === "blocked") {
      return (
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold tracking-[0.06em] uppercase bg-[#fde8e8] text-[#b42318] whitespace-nowrap">
          <span className="w-[6px] h-[6px] bg-[#b42318] shrink-0" />
          {status === "rejected"
            ? t("Rejected", "مرفوض")
            : t("Suspended", "موقوف")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold tracking-[0.06em] uppercase bg-[#fff4dc] text-[#8a5a00] whitespace-nowrap">
        <span className="w-[6px] h-[6px] bg-[#8a5a00] shrink-0" />
        {t("Pending approval", "بانتظار الاعتماد")}
      </span>
    );
  };

  // ═══════════════════════════════════════════════════════════
  // DETAIL REVIEW VIEW (Figma 1410:26881 / 1410:26939 / 1410:27003)
  // ═══════════════════════════════════════════════════════════
  if (activeReview) {
    const isClient = activeReview.kind === "client";
    const c = isClient ? (activeReview.data as ClientProfile) : null;
    const p = !isClient ? (activeReview.data as ProviderProfile) : null;
    const accountId = activeReview.data.id;
    const companyName = isClient ? c?.company : p?.company;
    const contactName = isClient ? c?.name : p?.name;
    const jobTitle = isClient ? c?.jobTitle : p?.jobTitle;
    const email = isClient ? c?.email : p?.email;
    const phone = isClient ? c?.phone : p?.phone;
    const countryLabel = localizeCountry(isClient ? c?.country : p?.country) || "—";
    const submittedDate = formatDate(isClient ? c?.createdAt : p?.createdAt);
    const effectiveStatus =
      justApprovedInfo?.id === accountId
        ? "approved"
        : activeReview.data.status;
    const isApproved = effectiveStatus === "approved";
    const approvedDate = formatDate(
      justApprovedInfo?.id === accountId
        ? justApprovedInfo.atIso
        : activeReview.data.reviewedAt
    );

    const canSuspend = isClient ? Boolean(onSuspendClient) : Boolean(onSuspendProvider);

    return (
      <div className="w-full">
        <AdminSubHeaderBar
          breadcrumbs={[
            {
              label: t("Registration requests", "طلبات التسجيل"),
              onClick: handleCloseReview,
            },
            { label: companyName || "" },
          ]}
        />

        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
          {/* Page Header */}
          <div className="space-y-1">
            <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426]">
              {companyName}
            </h1>
            <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
              {isClient
                ? t("Client registration", "تسجيل عميل")
                : t("Provider registration", "تسجيل مزود خدمة")}{" "}
              · {t("submitted", "أرسل في")} {submittedDate}
            </p>
          </div>

          {/* Account Approved Banner (Figma 1410:27008 / 1410:27315) */}
          {isApproved && (
            <div
              style={GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-white/95 rounded-[10px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] px-4 py-3 flex items-start gap-3"
            >
              <span className="w-5 h-5 rounded-full bg-[#e6f5ee] text-[#13734d] flex items-center justify-center shrink-0 mt-0.5">
                <IconCheck size={13} strokeWidth={3} />
              </span>
              <div className="space-y-0.5">
                <p className="text-[14px] font-bold leading-[22px] text-[#13734d]">
                  {t("Account approved", "تم اعتماد الحساب")}
                </p>
                <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                  {isClient
                    ? t(
                        `${companyName} can now view quotations and use protected features.`,
                        `يمكن لـ ${companyName} الآن عرض عروض الأسعار واستخدام الميزات المحمية.`
                      )
                    : t(
                        `${companyName} can now submit offers and participate in matched RFQs.`,
                        `يمكن لـ ${companyName} الآن تقديم العروض والمشاركة في طلبات الأسعار المطابقة.`
                      )}
                </p>
              </div>
            </div>
          )}

          {/* 2-Column Layout (Main flex + 420px side column on lg+) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              {/* Submitted registration card */}
              <div
                style={GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-white/95 rounded-[14px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-6 space-y-3"
              >
                <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                  {t("Submitted registration", "بيانات التسجيل المقدمة")}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                  <div>
                    <div className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                      {isClient
                        ? t("Client type", "نوع العميل")
                        : t("Category", "الفئة")}
                    </div>
                    <div className="text-[14px] font-bold leading-[22px] text-[#061426]">
                      {isClient
                        ? formatClientType(c?.clientType)
                        : formatClassification(p?.classification)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                      {t("Company", "الشركة")}
                    </div>
                    <div className="text-[14px] font-bold leading-[22px] text-[#061426]">
                      {companyName || "—"}
                    </div>
                  </div>

                  <div>
                    <div className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                      {t("Responsible contact", "المسؤول")}
                    </div>
                    <div className="text-[14px] font-bold leading-[22px] text-[#061426]">
                      {contactName || "—"}
                    </div>
                  </div>

                  {jobTitle && (
                    <div>
                      <div className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                        {t("Job title", "المسمى الوظيفي")}
                      </div>
                      <div className="text-[14px] font-bold leading-[22px] text-[#061426]">
                        {jobTitle}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                      {t("Business email", "البريد الإلكتروني للشركة")}
                    </div>
                    <div className="text-[14px] font-bold leading-[22px] text-[#061426] break-all">
                      {email || "—"}
                    </div>
                  </div>

                  {phone && (
                    <div>
                      <div className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                        {t("Phone", "رقم الهاتف")}
                      </div>
                      <div
                        className="text-[14px] font-bold leading-[22px] text-[#061426]"
                        dir="ltr"
                      >
                        {phone}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                      {t("Country", "الدولة")}
                    </div>
                    <div className="text-[14px] font-bold leading-[22px] text-[#061426]">
                      {countryLabel}
                    </div>
                  </div>

                  <div>
                    <div className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                      {t("Registration source", "مصدر التسجيل")}
                    </div>
                    <div className="text-[14px] font-bold leading-[22px] text-[#061426]">
                      {t("Self registration", "تسجيل ذاتي")}
                    </div>
                  </div>
                </div>
              </div>

              {/* Capabilities & coverage (Provider only — Figma 1410:26972) */}
              {!isClient && p && (
                <div
                  style={GLASS_CARD_STYLE}
                  className="backdrop-blur-[10px] border border-white/95 rounded-[14px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-6 space-y-3"
                >
                  <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                    {t("Capabilities & coverage", "الإمكانات والتغطية")}
                  </h2>

                  <div className="space-y-2">
                    <p className="text-[13px] font-semibold leading-[18px] text-[#182436]">
                      {t("Shipping Modes", "وسائل الشحن")}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(p.modes && p.modes.length > 0 ? p.modes : ["sea"]).map(
                        (m) => (
                          <span
                            key={m}
                            className="inline-flex items-center h-[30px] px-3 rounded-full bg-[#dbe9ff] border border-[#0062e6] text-[#0050c4] text-[13px] font-semibold"
                          >
                            {formatMode(m)}
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <p className="text-[13px] font-semibold leading-[18px] text-[#182436]">
                      {t("Countries Served", "الدول المخدومة")}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(p.countries || []).length === 0 ? (
                        <span className="text-[13px] text-[#4e5e75]">—</span>
                      ) : (
                        p.countries.map((ct) => (
                          <span
                            key={ct}
                            className="inline-flex items-center h-[30px] px-3 rounded-full bg-[#dbe9ff] border border-[#0062e6] text-[#0050c4] text-[13px] font-semibold"
                          >
                            {localizeCountry(ct)}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Real Uploaded Verification / Submitted Documents Card */}
              <VerificationDocumentsCard
                role={isClient ? "client" : "provider"}
                accountId={accountId}
                documents={activeReview.data.documents}
                verificationDocs={activeReview.data.verificationDocs}
                titleEn={
                  isClient ? "Submitted documents" : "Verification documents"
                }
                titleAr={
                  isClient ? "المستندات المقدمة" : "مستندات التحقق"
                }
                allowAdminUpload={!isClient}
                onDocumentUploaded={() =>
                  showToast(
                    t(
                      "Signed agreement uploaded.",
                      "تم رفع الاتفاقية الموقعة."
                    )
                  )
                }
              />
            </div>

            {/* Right Column: Registration decision card */}
            <div className="lg:col-span-4">
              <div
                style={GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-white/95 rounded-[14px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-6 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                    {t("Registration decision", "قرار التسجيل")}
                  </h2>
                  {renderStatusBadge(effectiveStatus)}
                </div>

                <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                  {isApproved
                    ? t(
                        `Approved ${approvedDate} by Admin`,
                        `تم الاعتماد في ${approvedDate} بواسطة الإدارة`
                      )
                    : isClient
                    ? t(
                        "Approve to unlock quotations and protected features.",
                        "اعتمد الحساب لإتاحة عروض الأسعار والميزات المحمية."
                      )
                    : t(
                        "Offers stay locked until the account is approved and the signed agreement is uploaded.",
                        "تبقى العروض مقفلة حتى اعتماد الحساب ورفع الاتفاقية الموقعة."
                      )}
                </p>

                <div className="flex flex-col gap-2 pt-1">
                  {isApproved ? (
                    canSuspend && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleSuspend()}
                        style={GLASS_BUTTON_STYLE}
                        className="w-full h-[40px] px-5 rounded-[8px] backdrop-blur-[10px] border-[1.5px] border-white/95 shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] hover:border-[#061529]/30 text-[#061426] text-[14px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {submitting
                          ? t("Suspending…", "جارٍ الإيقاف…")
                          : t("Suspend account", "إيقاف الحساب")}
                      </button>
                    )
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleApprove()}
                        className="w-full h-[40px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#df9018] disabled:opacity-60 text-[#061529] text-[14px] font-bold transition-colors cursor-pointer"
                      >
                        {submitting
                          ? t("Approving…", "جارٍ الاعتماد…")
                          : t("Approve", "اعتماد")}
                      </button>

                      {onRequestMoreInfo && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => setShowMoreInfoDialog(true)}
                          style={GLASS_BUTTON_STYLE}
                          className="w-full h-[40px] px-5 rounded-[8px] backdrop-blur-[10px] border-[1.5px] border-white/95 shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] hover:border-[#061529]/30 text-[#061426] text-[14px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {t("Request More Information", "طلب معلومات إضافية")}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setShowRejectDialog(true)}
                        style={GLASS_BUTTON_STYLE}
                        className="w-full h-[40px] px-5 rounded-[8px] backdrop-blur-[10px] border-[1.5px] border-white/95 shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] hover:border-[#b42318]/40 text-[#b42318] text-[14px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {t("Reject", "رفض")}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Request More Info Dialog (Portal) */}
        {showMoreInfoDialog &&
          onRequestMoreInfo &&
          createPortal(
            <div
              dir={isArabic ? "rtl" : "ltr"}
              className="fixed inset-0 z-[999] bg-[#06142a]/30 backdrop-blur-[5px] flex items-center justify-center p-4"
              onClick={() => setShowMoreInfoDialog(false)}
            >
              <div
                style={GLASS_DIALOG_STYLE}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[480px] backdrop-blur-[14px] border border-white/95 rounded-[18px] shadow-[0px_24px_48px_0px_rgba(3,13,31,0.28)] p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[16px] font-bold text-[#061426]">
                    {t("Request more information", "طلب معلومات إضافية")}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowMoreInfoDialog(false)}
                    className="w-8 h-8 rounded-full hover:bg-black/5 flex items-center justify-center cursor-pointer text-[#4e5e75]"
                  >
                    <IconClose className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={moreInfoMsg}
                  onChange={(e) => setMoreInfoMsg(e.target.value)}
                  placeholder={t(
                    "Specify which document or detail is needed...",
                    "حدد المستند أو البيانات المطلوبة..."
                  )}
                  className="w-full p-3 rounded-[8px] bg-white border border-[#d0d9e6] text-[13px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
                />
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowMoreInfoDialog(false)}
                    className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] cursor-pointer"
                  >
                    {t("Cancel", "إلغاء")}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      setSubmitting(true);
                      try {
                        await onRequestMoreInfo(
                          activeReview.kind,
                          activeReview.data.id,
                          moreInfoMsg
                        );
                        setShowMoreInfoDialog(false);
                        setMoreInfoMsg("");
                        showToast(
                          t(
                            "Information request sent.",
                            "تم إرسال طلب المعلومات الإضافية."
                          )
                        );
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="h-[40px] px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] disabled:opacity-60 text-white text-[14px] font-bold cursor-pointer"
                  >
                    {submitting
                      ? t("Sending…", "جارٍ الإرسال…")
                      : t("Send request", "إرسال الطلب")}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* Reject Confirmation Dialog (Portal — Figma 1410:27120 / 1410:27368) */}
        {showRejectDialog &&
          createPortal(
            <div
              dir={isArabic ? "rtl" : "ltr"}
              className="fixed inset-0 z-[999] bg-[#06142a]/30 backdrop-blur-[5px] flex items-center justify-center p-4"
              onClick={() => setShowRejectDialog(false)}
            >
              <div
                style={GLASS_DIALOG_STYLE}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[480px] backdrop-blur-[14px] border border-white/95 rounded-[18px] shadow-[0px_24px_48px_0px_rgba(3,13,31,0.28)] p-6 space-y-3.5"
              >
                <h3 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                  {t(
                    "Reject this registration?",
                    "رفض طلب التسجيل هذا؟"
                  )}
                </h3>
                <p className="text-[14px] font-medium leading-[22px] text-[#182436]">
                  {t(
                    `${companyName} will not be able to sign in. The applicant is notified that the registration was rejected.`,
                    `لن يتمكن ${companyName} من تسجيل الدخول. سيتم إشعار مقدم الطلب برفض التسجيل.`
                  )}
                </p>
                <div className="space-y-1">
                  <label className="block text-[12px] font-semibold text-[#4e5e75]">
                    {t("Reason for rejection", "سبب الرفض")} *
                  </label>
                  <textarea
                    rows={3}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder={t(
                      "Explain why this registration is being rejected...",
                      "اذكر سبب رفض طلب التسجيل..."
                    )}
                    className="w-full p-3 rounded-[8px] bg-white border border-[#d0d9e6] text-[13px] text-[#061426] focus:outline-none focus:border-[#b42318]"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowRejectDialog(false)}
                    className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] cursor-pointer"
                  >
                    {t("Cancel", "إلغاء")}
                  </button>
                  <button
                    type="button"
                    disabled={submitting || !rejectReason.trim()}
                    onClick={() => void handleConfirmReject()}
                    className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#b42318] hover:bg-[#fef2f2] disabled:opacity-50 text-[14px] font-bold text-[#b42318] cursor-pointer"
                  >
                    {submitting
                      ? t("Rejecting…", "جارٍ الرفض…")
                      : t("Reject registration", "رفض التسجيل")}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* Toast notification (Figma 1410:27060) */}
        {toastMessage &&
          createPortal(
            <div
              dir={isArabic ? "rtl" : "ltr"}
              className="fixed bottom-6 end-6 z-[1000] bg-[#061529] text-white rounded-[8px] px-4 py-3 shadow-[0px_8px_24px_rgba(6,21,41,0.22)] flex items-center gap-3"
            >
              <IconCheck size={18} className="text-[#4ade80] shrink-0" />
              <span className="text-[14px] font-medium leading-[22px]">
                {toastMessage}
              </span>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                aria-label={t("Dismiss", "إغلاق")}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                <IconClose size={16} />
              </button>
            </div>,
            document.body
          )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // REQUESTS LIST VIEW (Figma 1410:26814 / 1410:26873)
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="w-full">
      <AdminSubHeaderBar
        breadcrumbs={[
          {
            label: t("Admin", "الإدارة"),
            onClick: () => setSearchParams({ tab: "dashboard" }),
          },
          { label: t("Registration requests", "طلبات التسجيل") },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        <div className="space-y-1">
          <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426]">
            {t("Registration requests", "طلبات التسجيل")}
          </h1>
          <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
            {t(
              "Review self-registered accounts before they can use protected features.",
              "راجع الحسابات المسجلة ذاتياً قبل السماح لها باستخدام الميزات المحمية."
            )}
          </p>
        </div>

        {pendingClients.length === 0 && pendingProviders.length === 0 ? (
          <div
            style={GLASS_CARD_STYLE}
            className="backdrop-blur-[10px] border border-white/95 rounded-[14px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-14 text-center space-y-2"
          >
            <p className="text-[16px] font-bold text-[#061426]">
              {t("No pending registration requests", "لا توجد طلبات تسجيل معلقة")}
            </p>
            <p className="text-[13px] font-medium text-[#4e5e75]">
              {t(
                "All self-registered accounts have been reviewed.",
                "تمت مراجعة جميع الحسابات المسجلة."
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Client registration requests */}
            <div
              style={GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-white/95 rounded-[14px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-6 space-y-3"
            >
              <div className="space-y-0.5">
                <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                  {t("Client registration requests", "طلبات تسجيل العملاء")}
                </h2>
                <p className="text-[13px] font-medium text-[#182436]">
                  {pendingClients.length} {t("pending", "معلق")}
                </p>
              </div>

              {pendingClients.length === 0 ? (
                <p className="text-[13px] text-[#4e5e75] py-2">
                  {t("No pending client requests.", "لا توجد طلبات عملاء معلقة.")}
                </p>
              ) : (
                <div className="rounded-[14px] border border-[#d0d9e6] bg-white/50 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-start border-collapse">
                      <thead>
                        <tr className="border-b border-[#d0d9e6] text-[12px] font-semibold text-[#4e5e75] bg-[#f2f5fa]/80">
                          <th className="py-3 px-4 text-start">
                            {t("Company", "الشركة")}
                          </th>
                          <th className="py-3 px-4 text-start w-[220px]">
                            {t("Contact", "جهة الاتصال")}
                          </th>
                          <th className="py-3 px-4 text-start w-[150px]">
                            {t("Client type", "نوع العميل")}
                          </th>
                          <th className="py-3 px-4 text-start w-[140px]">
                            {t("Submitted on", "تاريخ التقديم")}
                          </th>
                          <th className="py-3 px-4 text-start w-[180px]">
                            {t("Status", "الحالة")}
                          </th>
                          <th className="py-3 px-4 text-end w-[160px]"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d0d9e6]">
                        {pendingClients.map((c) => (
                          <tr key={c.id} className="hover:bg-white/60 transition-colors">
                            <td className="py-3 px-4">
                              <div className="text-[14px] font-semibold text-[#061426]">
                                {c.company}
                              </div>
                              <div className="text-[12px] font-medium text-[#4e5e75]">
                                {formatClientType(c.clientType)} ·{" "}
                                {localizeCountry(c.country) || t("Egypt", "مصر")}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-[13px] font-semibold text-[#061426]">
                                {c.name || "—"}
                              </div>
                              <div className="text-[12px] font-medium text-[#4e5e75]">
                                {c.email}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-[13px] font-medium text-[#182436]">
                              {formatClientType(c.clientType)}
                            </td>
                            <td className="py-3 px-4 text-[13px] font-medium text-[#182436]">
                              {formatDate(c.createdAt)}
                            </td>
                            <td className="py-3 px-4">
                              {renderStatusBadge(c.status)}
                            </td>
                            <td className="py-2 px-4 text-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setJustApprovedInfo(null);
                                  setSelectedRef({
                                    kind: "client",
                                    id: c.id,
                                    fallback: c,
                                  });
                                }}
                                className="h-[38px] px-4 rounded-[8px] border-[1.5px] border-[#061529] bg-white hover:bg-[#f8fafc] text-[13px] font-bold text-[#061426] whitespace-nowrap cursor-pointer"
                              >
                                {t("Review profile", "مراجعة الملف")}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Provider registration requests */}
            <div
              style={GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-white/95 rounded-[14px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-6 space-y-3"
            >
              <div className="space-y-0.5">
                <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                  {t("Provider registration requests", "طلبات تسجيل مزودي الخدمة")}
                </h2>
                <p className="text-[13px] font-medium text-[#182436]">
                  {pendingProviders.length} {t("pending", "معلق")}
                </p>
              </div>

              {pendingProviders.length === 0 ? (
                <p className="text-[13px] text-[#4e5e75] py-2">
                  {t("No pending provider requests.", "لا توجد طلبات مزودين معلقة.")}
                </p>
              ) : (
                <div className="rounded-[14px] border border-[#d0d9e6] bg-white/50 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-start border-collapse">
                      <thead>
                        <tr className="border-b border-[#d0d9e6] text-[12px] font-semibold text-[#4e5e75] bg-[#f2f5fa]/80">
                          <th className="py-3 px-4 text-start">
                            {t("Company", "الشركة")}
                          </th>
                          <th className="py-3 px-4 text-start w-[220px]">
                            {t("Contact", "جهة الاتصال")}
                          </th>
                          <th className="py-3 px-4 text-start w-[150px]">
                            {t("Category", "الفئة")}
                          </th>
                          <th className="py-3 px-4 text-start w-[140px]">
                            {t("Submitted on", "تاريخ التقديم")}
                          </th>
                          <th className="py-3 px-4 text-start w-[180px]">
                            {t("Status", "الحالة")}
                          </th>
                          <th className="py-3 px-4 text-end w-[160px]"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d0d9e6]">
                        {pendingProviders.map((p) => (
                          <tr key={p.id} className="hover:bg-white/60 transition-colors">
                            <td className="py-3 px-4">
                              <div className="text-[14px] font-semibold text-[#061426]">
                                {p.company}
                              </div>
                              <div className="text-[12px] font-medium text-[#4e5e75]">
                                {t("Shipping Modes:", "وسائل الشحن:")}{" "}
                                {(p.modes || []).map(formatMode).join(", ") || "—"}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-[13px] font-semibold text-[#061426]">
                                {p.name || "—"}
                              </div>
                              <div className="text-[12px] font-medium text-[#4e5e75]">
                                {p.email}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-[13px] font-medium text-[#182436]">
                              {formatClassification(p.classification)}
                            </td>
                            <td className="py-3 px-4 text-[13px] font-medium text-[#182436]">
                              {formatDate(p.createdAt)}
                            </td>
                            <td className="py-3 px-4">
                              {renderStatusBadge(p.status)}
                            </td>
                            <td className="py-2 px-4 text-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setJustApprovedInfo(null);
                                  setSelectedRef({
                                    kind: "provider",
                                    id: p.id,
                                    fallback: p,
                                  });
                                }}
                                className="h-[38px] px-4 rounded-[8px] border-[1.5px] border-[#061529] bg-white hover:bg-[#f8fafc] text-[13px] font-bold text-[#061426] whitespace-nowrap cursor-pointer"
                              >
                                {t("Review profile", "مراجعة الملف")}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Toast on List view after reject */}
      {toastMessage &&
        createPortal(
          <div
            dir={isArabic ? "rtl" : "ltr"}
            className="fixed bottom-6 end-6 z-[1000] bg-[#061529] text-white rounded-[8px] px-4 py-3 shadow-[0px_8px_24px_rgba(6,21,41,0.22)] flex items-center gap-3"
          >
            <IconCheck size={18} className="text-[#4ade80] shrink-0" />
            <span className="text-[14px] font-medium leading-[22px]">
              {toastMessage}
            </span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label={t("Dismiss", "إغلاق")}
              className="text-white/70 hover:text-white cursor-pointer"
            >
              <IconClose size={16} />
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}
