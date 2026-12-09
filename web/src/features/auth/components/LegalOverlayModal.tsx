/**
 * @file src/features/auth/components/LegalOverlayModal.tsx
 * @description Exact Figma 1216:2910 (Terms of Service) & 1216:2976 (Privacy Policy)
 *              dark frosted-glass policy overlay modal (560px).
 */

import React from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { LegalModalType } from "../domain/auth.types";
import {
  GlassButton,
  GlassCloseButton,
  GlassModalSurface,
} from "./GlassPrimitives";

interface LegalOverlayModalProps {
  type: LegalModalType;
  onClose: () => void;
}

export function LegalOverlayModal({ type, onClose }: LegalOverlayModalProps) {
  const { t } = useLanguage();
  if (!type) return null;

  const isTerms = type === "terms";

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[rgba(4,12,28,0.68)] backdrop-blur-[8px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px]"
        onClick={(e) => e.stopPropagation()}
      >
        <GlassModalSurface className="p-[28px]">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.14]">
            <div>
              <h2 className="text-[22px] font-extrabold text-white leading-tight">
                {isTerms
                  ? t("Terms of Service", "شروط الخدمة")
                  : t("Privacy Policy", "سياسة الخصوصية")}
              </h2>
              <p className="text-[12px] font-medium text-white/[0.62] mt-1">
                {t("Last updated: December 2026", "آخر تحديث: ديسمبر 2026")}
              </p>
            </div>
            <GlassCloseButton
              onClick={onClose}
              ariaLabel={t("Close", "إغلاق")}
            />
          </div>

          <div className="my-5 max-h-[340px] overflow-y-auto pe-2 space-y-4 text-[13.5px] leading-[1.68] text-white/[0.80] font-medium">
            {isTerms ? (
              <>
                <p>
                  {t(
                    "Welcome to Spider. By creating an account or submitting freight quotation requests (RFQs) on the Spider platform, you agree to these Terms of Service.",
                    "مرحباً بك في منصة Spider. بإنشائك لحساب أو إرسال طلبات عروض أسعار الشحن عبر المنصة، فإنك توافق على شروط الخدمة هذه."
                  )}
                </p>
                <p>
                  {t(
                    "1. Platform Role: Spider connects verified shippers (personal, logistics freelancers, and businesses) with approved freight service providers. Our operations team reviews quotations before presenting them for comparison.",
                    "1. دور المنصة: تربط Spider بين أصحاب الشحنات (الأفراد، الوسطاء اللوجستيين، والشركات) ومقدمي خدمات الشحن المعتمدين، مع مراجعة العروض من قبل فريق العمليات قبل عرضها للمقارنة."
                  )}
                </p>
                <p>
                  {t(
                    "2. Account Verification: Service providers must submit valid commercial registration, tax documentation, relevant licenses, and a signed platform agreement before quoting opens.",
                    "2. توثيق الحسابات: يلتزم مقدمو الخدمات برفع السجل التجاري والبطاقة الضريبية والتراخيص المطلوبة والاتفاقية الموقعة قبل تفعيل إمكانية تقديم عروض الأسعار."
                  )}
                </p>
                <p>
                  {t(
                    "3. Currency Integrity: All quotations remain strictly in their quoted currency. Spider does not forcibly convert or merge multi-currency offers.",
                    "3. شفافية العملات: يحتفظ كل عرض سعر بعملته الأصلية دون تحويل قسري أو دمج غير دقيق بين العملات."
                  )}
                </p>
              </>
            ) : (
              <>
                <p>
                  {t(
                    "Spider protects your commercial and contact details. Your identity and contact information are shielded during the quotation process to prevent unsolicited calls and spam.",
                    "تحمي منصة Spider بياناتك التجارية وبيانات التواصل الخاصة بك، وتُحجب تفاصيل الاتصال المباشر أثناء مرحلة التسعير لمنع المكالمات العشوائية."
                  )}
                </p>
                <p>
                  {t(
                    "1. Data Collected: We collect only the company, contact, shipping preference, and KYC verification documents required to match shipments and verify provider eligibility.",
                    "1. البيانات المجموعة: نجمع فقط بيانات الشركة والتواصل وتفضيلات الشحن ومستندات التوثيق اللازمة لمطابقة الشحنات والتحقق من أهلية مقدمي الخدمة."
                  )}
                </p>
                <p>
                  {t(
                    "2. Document Security: Uploaded registration files, tax cards, agreements, and MSDS documents are stored securely and accessed strictly by authorized operations reviewers.",
                    "2. أمان المستندات: تُحفظ السجلات التجارية والاتفاقيات ومستندات الشحن بأمان تام ويقتصر الاطلاع عليها على فريق المراجعة المخوّل."
                  )}
                </p>
              </>
            )}
          </div>

          <div className="pt-3 border-t border-white/[0.14] flex justify-end">
            <div className="w-[120px]">
              <GlassButton variant="primary" onClick={onClose}>
                {t("Close", "إغلاق")}
              </GlassButton>
            </div>
          </div>
        </GlassModalSurface>
      </div>
    </div>
  );
}
