/**
 * @file src/features/auth/components/SignInGlassModal.tsx
 * @description 100% Pixel-Matched Figma Sign-In Glass Card (1092:1229 / 1096:1834):
 *              - 440px dark Clear Glass card over blurred Landing Page
 *              - Positioned cleanly over the Hero start column on desktop (centered on mobile)
 *              - Exact Welcome back heading, Email + Password fields, Remember me + Forgot password?,
 *                Primary blue Sign in button, "Don't have an account?" divider, Clear Create account button.
 */

import React from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AuthModalController } from "../hooks/useAuthModalController";
import {
  GlassAlertBanner,
  GlassButton,
  GlassCheckbox,
  GlassCloseButton,
  GlassField,
  GlassModalSurface,
} from "./GlassPrimitives";

interface SignInGlassModalProps {
  controller: AuthModalController;
}

export function SignInGlassModal({ controller }: SignInGlassModalProps) {
  const { t } = useLanguage();
  const {
    signInCreds,
    signInErrorCode,
    fieldErrors,
    globalError,
    infoMessage,
    isLoading,
    updateSignInField,
    submitSignIn,
    openForgotPassword,
    openRegister,
    closeModal,
  } = controller;

  return (
    <div onClick={(e) => e.stopPropagation()} className="w-full">
      <GlassModalSurface className="p-[28px] sm:p-[32px]">
          <form onSubmit={submitSignIn} className="flex flex-col gap-[18px]">
            {/* Top Row: Heading + Close Button */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-[6px]">
                <h2 className="text-[28px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                  {t("Welcome back", "مرحباً بعودتك")}
                </h2>
                <p className="text-[14px] font-medium text-white/[0.72] leading-snug">
                  {t(
                    "Sign in to manage your freight requests and quotations.",
                    "سجّل الدخول لإدارة طلبات الشحن وعروض الأسعار الخاصة بك."
                  )}
                </p>
              </div>
              <GlassCloseButton
                onClick={closeModal}
                ariaLabel={t("Close", "إغلاق")}
              />
            </div>

            {/* Exact Figma Sign-In Error Banners (4036:32810 Wrong Credentials / 4036:33218 Account Not Allowed) */}
            {signInErrorCode === "wrong_credentials" && (
              <GlassAlertBanner
                tone="error"
                title={t(
                  "Incorrect email or password.",
                  "البريد الإلكتروني أو كلمة المرور غير صحيحة."
                )}
                description={t(
                  "Check your details and try again, or reset your password.",
                  "تحقق من بياناتك وحاول مرة أخرى، أو أعد تعيين كلمة المرور."
                )}
              />
            )}
            {signInErrorCode === "account_not_allowed" && (
              <GlassAlertBanner
                tone="error"
                title={t(
                  "This account is not allowed to access the workspace.",
                  "غير مسموح لهذا الحساب بالدخول إلى مساحة العمل."
                )}
                description={t(
                  "Contact our team if you think this is a mistake.",
                  "تواصل مع فريقنا إذا كنت تعتقد أن هذا خطأ."
                )}
              />
            )}
            {globalError && !signInErrorCode && (
              <GlassAlertBanner
                tone="error"
                title={globalError}
                description={t(
                  "Check your details and try again.",
                  "تحقق من بياناتك وحاول مرة أخرى."
                )}
              />
            )}
            {infoMessage && (
              <div className="rounded-[10px] bg-[#1fa37a]/20 border border-[#34d399]/50 px-3.5 py-2.5 text-[12.5px] font-medium text-[#a7f3d0]">
                {infoMessage}
              </div>
            )}

            {/* Email Field */}
            <GlassField
              label={t("Email", "البريد الإلكتروني")}
              type="email"
              value={signInCreds.email}
              onChange={(val) => updateSignInField("email", val)}
              placeholder="omar@atlashomeware.com"
              error={fieldErrors.email}
              autoComplete="email"
              dir="ltr"
            />

            {/* Password Field */}
            <GlassField
              label={t("Password", "كلمة المرور")}
              type="password"
              value={signInCreds.password}
              onChange={(val) => updateSignInField("password", val)}
              placeholder="••••••••••"
              error={fieldErrors.password}
              autoComplete="current-password"
            />

            {/* Options Row: Remember me + Forgot password? */}
            <div className="flex items-center justify-between gap-2">
              <GlassCheckbox
                checked={signInCreds.rememberMe}
                onChange={(v) => updateSignInField("rememberMe", v)}
                label={t("Remember me", "تذكرني")}
              />
              <button
                type="button"
                onClick={openForgotPassword}
                className="text-[13px] font-semibold text-[#9cc2ff] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {t("Forgot password?", "نسيت كلمة المرور؟")}
              </button>
            </div>

            {/* Primary Sign In Button */}
            <GlassButton type="submit" variant="primary" loading={isLoading}>
              {isLoading
                ? t("Signing in...", "جاري تسجيل الدخول...")
                : t("Sign in", "تسجيل الدخول")}
            </GlassButton>

            {/* Divider */}
            <div className="flex items-center gap-[12px]">
              <div className="flex-1 h-px bg-white/[0.18]" />
              <span className="text-[13px] font-medium text-white/[0.70] whitespace-nowrap">
                {t("Don't have an account?", "ليس لديك حساب؟")}
              </span>
              <div className="flex-1 h-px bg-white/[0.18]" />
            </div>

            {/* Secondary Clear Glass Create Account Button */}
            <GlassButton
              type="button"
              variant="clear"
              onClick={() => openRegister()}
            >
              {t("Create account", "إنشاء حساب جديد")}
            </GlassButton>
          </form>
        </GlassModalSurface>
    </div>
  );
}
