/**
 * @file src/features/auth/components/AuthRecoveryAndOutcomeModals.tsx
 * @description 100% Pixel-Matched Figma 4036:32809 Auth States (EN + AR):
 *              - Forgot password (4036:33626 / 4036:37884) + Invalid email (4036:34012 / 4036:38257)
 *              - Check your inbox (4036:34398 / 4036:38630)
 *              - Set a new password (4036:34780 / 4036:38999) + Weak password (4036:35171 / 4036:39377)
 *              - This link has expired (4036:35562 / 4036:39755)
 *              - Password updated (4036:35943 / 4036:40123)
 *              - Client account created (4036:36323 / 4036:40490)
 *              - Provider pending approval (4036:36705 / 4036:40859)
 */

import React from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AuthModalController } from "../hooks/useAuthModalController";
import {
  GlassAlertBanner,
  GlassButton,
  GlassCloseButton,
  GlassField,
  GlassModalSurface,
} from "./GlassPrimitives";

interface AuthRecoveryAndOutcomeModalsProps {
  controller: AuthModalController;
}

export function AuthRecoveryAndOutcomeModals({
  controller,
}: AuthRecoveryAndOutcomeModalsProps) {
  const { t } = useLanguage();
  const {
    view,
    recoveryEmail,
    resetForm,
    fieldErrors,
    infoMessage,
    isLoading,
    setRecoveryEmail,
    updateResetField,
    submitForgotPassword,
    resendRecoveryEmail,
    submitResetPassword,
    openSignIn,
    openForgotPassword,
    finishAndEnterWorkspace,
    closeModal,
  } = controller;

  const displayEmail = recoveryEmail.trim() || "omar@atlashomeware.com";

  return (
    <div
      className="w-full max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[96px] flex items-center justify-center lg:justify-start"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-[440px]">
        <GlassModalSurface className="p-[28px] sm:p-[32px]">
          {/* ── 1. FORGOT PASSWORD (+ INVALID EMAIL) ── */}
          {view === "forgot_password" && (
            <form
              onSubmit={submitForgotPassword}
              className="flex flex-col gap-[18px]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-[6px]">
                  <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                    {t("Reset your password", "إعادة تعيين كلمة المرور")}
                  </h2>
                  <p className="text-[13.5px] font-medium text-white/[0.72] leading-relaxed">
                    {t(
                      "Enter the email you use to sign in. We'll send you a link to set a new password.",
                      "أدخل البريد الإلكتروني الذي تستخدمه لتسجيل الدخول، وسنرسل لك رابطًا لتعيين كلمة مرور جديدة."
                    )}
                  </p>
                </div>
                <GlassCloseButton
                  onClick={closeModal}
                  ariaLabel={t("Close", "إغلاق")}
                />
              </div>

              <GlassField
                label={t("Email", "البريد الإلكتروني")}
                type="email"
                value={recoveryEmail}
                onChange={setRecoveryEmail}
                placeholder="omar@atlashomeware.com"
                error={fieldErrors.email}
                autoComplete="email"
                dir="ltr"
              />

              <GlassButton type="submit" variant="primary" loading={isLoading}>
                {t("Send reset link", "إرسال رابط إعادة التعيين")}
              </GlassButton>

              <button
                type="button"
                onClick={openSignIn}
                className="text-center text-[13px] font-semibold text-[#9cc2ff] hover:text-white transition-colors cursor-pointer"
              >
                {t("Back to sign in", "العودة لتسجيل الدخول")}
              </button>
            </form>
          )}

          {/* ── 2. CHECK YOUR INBOX ── */}
          {view === "check_inbox" && (
            <div className="flex flex-col gap-[18px]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-[8px]">
                  <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                    {t("Check your inbox", "تحقق من بريدك الوارد")}
                  </h2>
                  <p className="text-[13.5px] font-medium text-white/[0.78] leading-relaxed">
                    {t(
                      `If an account exists for ${displayEmail}, we've sent a link to reset your password.`,
                      `إذا كان هناك حساب مسجّل بالبريد ${displayEmail}، فقد أرسلنا إليه رابطًا لإعادة تعيين كلمة المرور.`
                    )}
                  </p>
                  <p className="text-[12.5px] font-medium text-white/[0.62] leading-relaxed">
                    {t(
                      "Didn't receive it? Check your spam folder, or send the email again.",
                      "لم تصلك الرسالة؟ تحقق من مجلد الرسائل غير المرغوب فيها، أو أعد الإرسال."
                    )}
                  </p>
                </div>
                <GlassCloseButton
                  onClick={closeModal}
                  ariaLabel={t("Close", "إغلاق")}
                />
              </div>

              {infoMessage && (
                <div className="rounded-[10px] bg-[#1fa37a]/20 border border-[#34d399]/50 px-3.5 py-2 text-[12px] font-medium text-[#a7f3d0]">
                  {infoMessage}
                </div>
              )}

              {/* Light Frosted Secondary Button (exact match to Figma 4036:34398) */}
              <button
                type="button"
                onClick={resendRecoveryEmail}
                disabled={isLoading}
                className="h-[46px] w-full rounded-[12px] bg-white/[0.92] hover:bg-white text-[#061426] font-bold text-[14px] shadow-sm transition-all cursor-pointer active:scale-[0.98] disabled:opacity-60"
              >
                {t("Resend email", "إعادة إرسال البريد")}
              </button>

              <button
                type="button"
                onClick={openSignIn}
                className="text-center text-[13px] font-semibold text-[#9cc2ff] hover:text-white transition-colors cursor-pointer"
              >
                {t("Back to sign in", "العودة لتسجيل الدخول")}
              </button>
            </div>
          )}

          {/* ── 3. SET A NEW PASSWORD (+ WEAK PASSWORD ERROR) ── */}
          {view === "reset_password" && (
            <form
              onSubmit={submitResetPassword}
              className="flex flex-col gap-[18px]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-[6px]">
                  <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                    {t("Set a new password", "تعيين كلمة مرور جديدة")}
                  </h2>
                  <p className="text-[13.5px] font-medium text-white/[0.72] leading-relaxed">
                    {t(
                      "Choose a password you don't use for other accounts.",
                      "اختر كلمة مرور لا تستخدمها في حسابات أخرى."
                    )}
                  </p>
                </div>
                <GlassCloseButton
                  onClick={closeModal}
                  ariaLabel={t("Close", "إغلاق")}
                />
              </div>

              <GlassField
                label={t("New password", "كلمة المرور الجديدة")}
                type="password"
                value={resetForm.newPassword}
                onChange={(v) => updateResetField("newPassword", v)}
                placeholder="••••••••••"
                helper={t("Minimum 8 characters.", "8 أحرف على الأقل.")}
                error={fieldErrors.newPassword}
                autoComplete="new-password"
              />

              <GlassField
                label={t("Confirm Password", "تأكيد كلمة المرور")}
                type="password"
                value={resetForm.confirmPassword}
                onChange={(v) => updateResetField("confirmPassword", v)}
                placeholder="••••••••••"
                error={fieldErrors.confirmPassword}
                autoComplete="new-password"
              />

              <GlassButton type="submit" variant="primary" loading={isLoading}>
                {t("Save new password", "حفظ كلمة المرور الجديدة")}
              </GlassButton>

              <button
                type="button"
                onClick={openSignIn}
                className="text-center text-[13px] font-semibold text-[#9cc2ff] hover:text-white transition-colors cursor-pointer"
              >
                {t("Back to sign in", "العودة لتسجيل الدخول")}
              </button>
            </form>
          )}

          {/* ── 4. THIS LINK HAS EXPIRED ── */}
          {view === "link_expired" && (
            <div className="flex flex-col gap-[18px]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-[6px]">
                  <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                    {t("This link has expired", "انتهت صلاحية هذا الرابط")}
                  </h2>
                  <p className="text-[13.5px] font-medium text-white/[0.74] leading-relaxed">
                    {t(
                      "Reset links work once and for a limited time. Request a new link to continue.",
                      "يعمل رابط إعادة التعيين مرة واحدة ولمدة محدودة. اطلب رابطًا جديدًا للمتابعة."
                    )}
                  </p>
                </div>
                <GlassCloseButton
                  onClick={closeModal}
                  ariaLabel={t("Close", "إغلاق")}
                />
              </div>

              <GlassButton variant="primary" onClick={openForgotPassword}>
                {t("Send a new link", "إرسال رابط جديد")}
              </GlassButton>

              <button
                type="button"
                onClick={openSignIn}
                className="text-center text-[13px] font-semibold text-[#9cc2ff] hover:text-white transition-colors cursor-pointer"
              >
                {t("Back to sign in", "العودة لتسجيل الدخول")}
              </button>
            </div>
          )}

          {/* ── 5. PASSWORD UPDATED ── */}
          {view === "password_updated" && (
            <div className="flex flex-col gap-[18px]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-[6px]">
                  <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                    {t("Password updated", "تم تحديث كلمة المرور")}
                  </h2>
                  <p className="text-[13.5px] font-medium text-white/[0.74] leading-relaxed">
                    {t(
                      "You can now sign in with your new password.",
                      "يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة."
                    )}
                  </p>
                </div>
                <GlassCloseButton
                  onClick={closeModal}
                  ariaLabel={t("Close", "إغلاق")}
                />
              </div>

              <GlassButton variant="primary" onClick={openSignIn}>
                {t("Back to sign in", "العودة لتسجيل الدخول")}
              </GlassButton>
            </div>
          )}

          {/* ── 6. CLIENT ACCOUNT CREATED ── */}
          {view === "client_created" && (
            <div className="flex flex-col gap-[18px]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-[6px]">
                  <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                    {t(
                      "Your account was created successfully",
                      "تم إنشاء حسابك بنجاح"
                    )}
                  </h2>
                  <p className="text-[13.5px] font-medium text-white/[0.74] leading-relaxed">
                    {t(
                      "Your registration was saved successfully.",
                      "تم حفظ تسجيلك بنجاح."
                    )}
                  </p>
                </div>
                <GlassCloseButton
                  onClick={closeModal}
                  ariaLabel={t("Close", "إغلاق")}
                />
              </div>

              <div className="flex flex-col gap-[12px]">
                <GlassButton
                  variant="primary"
                  onClick={finishAndEnterWorkspace}
                >
                  {t("Enter the application", "دخول المنصة")}
                </GlassButton>
                <GlassButton variant="clear" onClick={openSignIn}>
                  {t("Sign in instead", "تسجيل الدخول بدلًا من ذلك")}
                </GlassButton>
              </div>
            </div>
          )}

          {/* ── 7. PROVIDER PENDING APPROVAL ── */}
          {view === "provider_pending" && (
            <div className="flex flex-col gap-[18px]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-[6px]">
                  <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                    {t("We received your registration", "تم استلام طلب التسجيل")}
                  </h2>
                  <p className="text-[13.5px] font-medium text-white/[0.74] leading-relaxed">
                    {t(
                      "We will review the company information. Admin approval remains required.",
                      "سنقوم بمراجعة بيانات الشركة. ما زالت موافقة الإدارة مطلوبة."
                    )}
                  </p>
                </div>
                <GlassCloseButton
                  onClick={closeModal}
                  ariaLabel={t("Close", "إغلاق")}
                />
              </div>

              <GlassAlertBanner
                tone="warning"
                title={t("Offers are locked for now", "تقديم العروض متوقف حاليًا")}
                description={t(
                  "Offers remain locked until the agreement and Admin approval are complete. You can upload the signed agreement from your profile.",
                  "يظل تقديم العروض متوقفًا حتى اكتمال الاتفاقية واعتماد الإدارة. يمكنك رفع الاتفاقية الموقعة من ملفك."
                )}
              />

              <div className="flex flex-col gap-[12px]">
                <GlassButton
                  variant="primary"
                  onClick={finishAndEnterWorkspace}
                >
                  {t("Enter the application", "دخول المنصة")}
                </GlassButton>
                <GlassButton variant="clear" onClick={openSignIn}>
                  {t("Sign in instead", "تسجيل الدخول بدلًا من ذلك")}
                </GlassButton>
              </div>
            </div>
          )}
        </GlassModalSurface>
      </div>
    </div>
  );
}
