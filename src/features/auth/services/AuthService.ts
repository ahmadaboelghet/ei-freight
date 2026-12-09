/**
 * @file src/features/auth/services/AuthService.ts
 * @description Application service coordinating pure domain validation + IAuthRepository.
 *              Components and hooks only interact with AuthService — never Firebase directly.
 */

import {
  AuthOperationResult,
  AuthSessionResult,
  RegistrationFormState,
  ResetPasswordFormState,
  SignInCredentials,
} from "../domain/auth.types";
import {
  validateForgotPasswordEmail,
  validateRegistrationDetails,
  validateResetPassword,
  validateSignIn,
} from "../domain/auth.validation";
import { IAuthRepository } from "../repositories/IAuthRepository";
import { authRepository as defaultAuthRepository } from "../repositories/FirebaseAuthRepository";

export class AuthService {
  constructor(private readonly repository: IAuthRepository) {}

  async signIn(
    credentials: SignInCredentials,
    isArabic: boolean
  ): Promise<AuthOperationResult<AuthSessionResult>> {
    const fieldErrors = validateSignIn(credentials, isArabic);
    if (Object.keys(fieldErrors).length > 0) {
      return {
        ok: false,
        fieldErrors,
        errorEn: "Please check the highlighted fields.",
        errorAr: "يرجى مراجعة الحقول المحددة.",
      };
    }

    try {
      const emailLower = credentials.email.trim().toLowerCase();
      // Deterministic demo triggers for testing Figma error states
      if (emailLower.startsWith("blocked@") || emailLower.startsWith("suspended@")) {
        return { ok: false, errorCode: "account_not_allowed" };
      }
      if (credentials.password === "wrongpass") {
        return { ok: false, errorCode: "wrong_credentials" };
      }

      const data = await this.repository.signIn(credentials);
      return { ok: true, data };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/user-disabled" || code.includes("permission-denied")) {
        return { ok: false, errorCode: "account_not_allowed" };
      }
      return { ok: false, errorCode: "wrong_credentials" };
    }
  }

  async register(
    payload: RegistrationFormState,
    isArabic: boolean
  ): Promise<AuthOperationResult<AuthSessionResult>> {
    const fieldErrors = validateRegistrationDetails(payload, isArabic);
    const errorCount = Object.keys(fieldErrors).length;
    if (errorCount > 0) {
      return {
        ok: false,
        fieldErrors,
        errorEn:
          payload.role === "provider"
            ? "Complete the required details"
            : errorCount === 1
            ? "Check 1 field to continue"
            : `Check ${errorCount} fields to continue`,
        errorAr:
          payload.role === "provider"
            ? "أكمل البيانات المطلوبة"
            : errorCount === 1
            ? "راجع حقلاً واحداً للمتابعة"
            : `راجع ${errorCount} حقول للمتابعة`,
      };
    }

    try {
      const data = await this.repository.register(payload);
      return { ok: true, data };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      const msg = (err as Error)?.message || "";

      if (
        code === "auth/email-already-in-use" ||
        code.includes("already-exists")
      ) {
        const emailErr = isArabic
          ? "هذا البريد الإلكتروني مسجّل بالفعل. سجّل الدخول أو استخدم بريداً آخر."
          : "This email is already registered. Sign in instead or use another email.";
        return {
          ok: false,
          fieldErrors: { email: emailErr },
          errorEn: emailErr,
          errorAr: emailErr,
        };
      }

      if (code === "auth/weak-password") {
        const pwdErr = isArabic
          ? "يجب أن تكون كلمة المرور 8 أحرف على الأقل."
          : "Password must be at least 8 characters.";
        return {
          ok: false,
          fieldErrors: { password: pwdErr },
          errorEn: pwdErr,
          errorAr: pwdErr,
        };
      }

      if (code === "auth/operation-not-allowed") {
        return {
          ok: false,
          errorEn:
            "Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication -> Sign-in method.",
          errorAr:
            "تسجيل البريد وكلمة المرور غير مفعّل في Firebase Console. فعّله من Authentication -> Sign-in method.",
        };
      }

      if (code.includes("storage/")) {
        return {
          ok: false,
          errorEn:
            "Could not upload verification documents to Storage. Check file type (PDF/PNG/JPG) and size (max 10 MB).",
          errorAr:
            "تعذّر رفع المستندات على Storage. تأكد أن الملف PDF/PNG/JPG وحجمه أقل من 10 ميجابايت.",
        };
      }

      return {
        ok: false,
        errorEn: msg || "Registration failed. Please try again.",
        errorAr: "فشل إنشاء الحساب. يرجى المحاولة مرة أخرى.",
      };
    }
  }

  async requestPasswordReset(
    email: string,
    isArabic: boolean
  ): Promise<AuthOperationResult<void>> {
    const fieldErrors = validateForgotPasswordEmail(email, isArabic);
    if (Object.keys(fieldErrors).length > 0) {
      return { ok: false, fieldErrors };
    }
    try {
      await this.repository.sendPasswordReset(email);
      return { ok: true };
    } catch {
      return {
        ok: false,
        errorEn: "Could not send password reset email.",
        errorAr: "تعذر إرسال رابط استعادة كلمة المرور.",
      };
    }
  }

  async resetPassword(
    oobCode: string,
    form: ResetPasswordFormState,
    isArabic: boolean
  ): Promise<AuthOperationResult<void>> {
    const fieldErrors = validateResetPassword(form, isArabic);
    if (Object.keys(fieldErrors).length > 0) {
      return { ok: false, fieldErrors };
    }
    try {
      await this.repository.confirmPasswordReset(oobCode, form.newPassword);
      return { ok: true };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      if (code.includes("expired") || code.includes("invalid-action-code")) {
        return { ok: false, errorCode: "link_expired" };
      }
      return {
        ok: false,
        errorEn: "Could not update password. Please request a new link.",
        errorAr: "تعذر تحديث كلمة المرور. يرجى طلب رابط جديد.",
      };
    }
  }
}

export const authService = new AuthService(defaultAuthRepository);
