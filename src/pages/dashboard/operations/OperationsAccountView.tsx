import React from "react";
import { useAuth } from "../../../contexts/AuthContext";
import { useLanguage } from "../../../contexts/LanguageContext";
import { OPS_GLASS_CARD_STYLE, OpsStatusBadge } from "./operationsShared";

export function OperationsAccountView() {
  const { user } = useAuth();
  const { t } = useLanguage();

  const permissions = [
    {
      label: t("Create and manage client RFQs", "إنشاء وإدارة طلبات العملاء"),
      badge: t("Allowed", "مسموح"),
      tone: "success" as const,
    },
    {
      label: t(
        "View pipeline, clients and providers",
        "عرض مسار الطلبات والعملاء ومزودي الخدمة"
      ),
      badge: t("Read-only", "للقراءة فقط"),
      tone: "success" as const,
    },
    {
      label: t(
        "Execution transitions, allowance overrides, geographic limits",
        "تغييرات مراحل التنفيذ وتجاوز الحد الشهري والحدود الجغرافية"
      ),
      badge: t("Admin only", "للإدارة فقط"),
      tone: "neutral" as const,
    },
    {
      label: t(
        "Demo reset and registration approvals",
        "إعادة تعيين العرض واعتماد طلبات التسجيل"
      ),
      badge: t("Restricted", "مقيّد"),
      tone: "danger" as const,
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Page Header (Figma 413:1436) */}
      <div className="space-y-1">
        <h1 className="text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426]">
          {t("Operations profile", "ملف العمليات")}
        </h1>
        <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
          {t(
            "Authorized staff profile for client-assisted RFQ workflows.",
            "ملف موظف معتمد لإنشاء ومتابعة طلبات الشحن نيابة عن العملاء."
          )}
        </p>
      </div>

      {/* Internal Account Card (Figma 413:1507) */}
      <div
        style={OPS_GLASS_CARD_STYLE}
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-4"
      >
        <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
          {t("Internal account", "الحساب الداخلي")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-0.5">
            <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
              {t("Name", "الاسم")}
            </p>
            <p className="text-[14px] font-bold leading-[22px] text-[#061426]">
              {user?.displayName || t("Operations Desk", "مكتب العمليات")}
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
              {t("Business email", "البريد الإلكتروني للعمل")}
            </p>
            <p
              dir="ltr"
              className="text-[14px] font-bold leading-[22px] text-[#061426] text-start"
            >
              {user?.email || "operations@spider.local"}
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
              {t("Role", "الدور")}
            </p>
            <p className="text-[14px] font-bold leading-[22px] text-[#061426]">
              {t("Operations", "العمليات")}
            </p>
          </div>
        </div>
      </div>

      {/* Permissions Card (Figma 413:1522) */}
      <div
        style={OPS_GLASS_CARD_STYLE}
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
      >
        <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
          {t("Permissions", "الصلاحيات")}
        </h2>

        <div className="overflow-x-auto rounded-[14px] border border-[#fffffff2] bg-white/65">
          <table className="w-full min-w-[540px] border-collapse text-start">
            <thead>
              <tr className="bg-[#f2f5fa] border-b border-[#d0d9e6] text-[12px] font-semibold leading-[16px] text-[#182436]">
                <th className="py-3 px-4 text-start">
                  {t("Permission", "الصلاحية")}
                </th>
                <th className="py-3 px-4 text-start w-[200px]">
                  {t("Access", "مستوى الوصول")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d0d9e6]">
              {permissions.map((perm) => (
                <tr key={perm.label}>
                  <td className="py-3 px-4 text-[14px] font-medium leading-[22px] text-[#061426]">
                    {perm.label}
                  </td>
                  <td className="py-3 px-4">
                    <OpsStatusBadge label={perm.badge} tone={perm.tone} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
