import React from "react";
import { RfqRecord } from "../../../types/domain";

export const OPS_GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(162.88deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

export type OpsBadgeTone = "neutral" | "info" | "warning" | "success" | "danger";

const TONE_CLASSES: Record<
  OpsBadgeTone,
  { bg: string; marker: string; text: string }
> = {
  neutral: {
    bg: "bg-[#e8edf4]",
    marker: "bg-[#46566a]",
    text: "text-[#46566a]",
  },
  info: {
    bg: "bg-[#e8f1ff]",
    marker: "bg-[#1d4f91]",
    text: "text-[#1d4f91]",
  },
  warning: {
    bg: "bg-[#fff4dc]",
    marker: "bg-[#9a5b00]",
    text: "text-[#9a5b00]",
  },
  success: {
    bg: "bg-[#e6f5ee]",
    marker: "bg-[#13734d]",
    text: "text-[#13734d]",
  },
  danger: {
    bg: "bg-[#fdeceb]",
    marker: "bg-[#b42318]",
    text: "text-[#b42318]",
  },
};

export function OpsStatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: OpsBadgeTone;
}) {
  const cls = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full shrink-0 ${cls.bg}`}
    >
      <span className={`w-1.5 h-1.5 shrink-0 ${cls.marker}`} />
      <span
        className={`text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase whitespace-nowrap ${cls.text}`}
      >
        {label}
      </span>
    </span>
  );
}

export function OpsBanner({
  title,
  message,
  tone = "info",
}: {
  title: string;
  message: string;
  tone?: "info" | "warning";
}) {
  const isWarning = tone === "warning";
  return (
    <div
      className={`flex items-start gap-3 px-4 py-3 rounded-[8px] w-full ${
        isWarning ? "bg-[#fff4dc]" : "bg-[#e8f1ff]"
      }`}
    >
      <span
        className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
          isWarning
            ? "bg-[#9a5b00]/15 text-[#9a5b00]"
            : "bg-[#1d4f91]/15 text-[#1d4f91]"
        }`}
      >
        {isWarning ? "!" : "i"}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={`text-[14px] font-bold leading-[22px] ${
            isWarning ? "text-[#9a5b00]" : "text-[#1d4f91]"
          }`}
        >
          {title}
        </p>
        <p className="text-[13px] font-medium leading-[18px] text-[#182436] mt-0.5">
          {message}
        </p>
      </div>
    </div>
  );
}

export function getOpsRfqStatusMeta(
  rfq: RfqRecord,
  t: (en: string, ar: string) => string
): { label: string; tone: OpsBadgeTone } {
  const st = rfq.status;
  if (st === "admin_review") {
    return { label: t("Admin review", "مراجعة الإدارة"), tone: "info" };
  }
  if (st === "submitted") {
    return { label: t("Submitted", "مُقدّم"), tone: "info" };
  }
  if (st === "clarification_required") {
    return {
      label: t("Client clarification", "استيضاح من العميل"),
      tone: "warning",
    };
  }
  if (st === "draft") {
    return { label: t("Client draft", "مسودة العميل"), tone: "neutral" };
  }
  if (st === "matching_exception") {
    return { label: t("Manual sourcing", "توفير يدوي"), tone: "danger" };
  }
  if (st === "matching" || st === "dispatched" || st === "collecting_quotes") {
    return { label: t("Awaiting quotes", "بانتظار العروض"), tone: "neutral" };
  }
  if (st === "quotes_received") {
    return { label: t("Quotes received", "تم استلام العروض"), tone: "warning" };
  }
  if (st === "commercial_review") {
    return { label: t("Commercial review", "مراجعة تجارية"), tone: "info" };
  }
  if (st === "offers_sent") {
    return { label: t("Offers sent", "تم إرسال العروض"), tone: "success" };
  }
  if (st === "selected" || st === "awarded") {
    return { label: t("Approved", "معتمد"), tone: "success" };
  }
  if (st === "in_progress") {
    return { label: t("In execution", "قيد التنفيذ"), tone: "success" };
  }
  if (st === "completed") {
    return { label: t("Completed", "مكتمل"), tone: "success" };
  }
  if (st === "cancelled" || st === "expired" || st === "client_declined_all") {
    return { label: t("Closed", "مغلق"), tone: "neutral" };
  }
  return { label: rfq.stage, tone: "neutral" };
}

export function isStaffCreatedRfq(rfq: RfqRecord): boolean {
  const anyRfq = rfq as RfqRecord & {
    createdByRole?: string;
    createdByStaff?: boolean;
    externalClient?: { companyName?: string };
  };
  return Boolean(
    anyRfq.createdByStaff ||
      anyRfq.createdByRole === "staff" ||
      anyRfq.createdByRole === "operations" ||
      anyRfq.externalClient ||
      rfq.id.startsWith("REQ-A-")
  );
}

export function getCreatedByLabel(
  rfq: RfqRecord,
  t: (en: string, ar: string) => string
): string {
  const anyRfq = rfq as RfqRecord & {
    createdByRole?: string;
    createdByStaff?: boolean;
    externalClient?: { companyName?: string };
  };
  if (anyRfq.externalClient || rfq.client?.startsWith("ext-")) {
    return t("Operations · external", "العمليات · عميل خارجي");
  }
  if (isStaffCreatedRfq(rfq)) {
    return t("Operations · assisted", "العمليات · بمساعدة");
  }
  return t("Client", "العميل");
}

export function isExternalClientRfq(rfq: RfqRecord): boolean {
  const anyRfq = rfq as RfqRecord & { externalClient?: unknown };
  return Boolean(anyRfq.externalClient || rfq.client?.startsWith("ext-"));
}

export function formatShortDate(
  iso: string | undefined,
  lang: "en" | "ar"
): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
