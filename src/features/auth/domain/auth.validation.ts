/**
 * @file src/features/auth/domain/auth.validation.ts
 * @description Pure domain validation rules for Sign-in and all 8 Registration tracks
 *              (Personal, Logistics Freelancer, Business, and 5 Service Provider categories).
 */

import {
  RegistrationFormState,
  ResetPasswordFormState,
  SignInCredentials,
  ValidationErrors,
} from "./auth.types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateForgotPasswordEmail(
  email: string,
  isArabic: boolean
): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!email.trim() || !EMAIL_RE.test(email.trim())) {
    errors.email = isArabic
      ? "أدخل بريدًا إلكترونيًا صحيحًا، مثل name@company.com."
      : "Enter a valid email address, for example name@company.com.";
  }
  return errors;
}

export function validateResetPassword(
  form: ResetPasswordFormState,
  isArabic: boolean
): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!form.newPassword || form.newPassword.length < 8) {
    errors.newPassword = isArabic
      ? "يجب ألا تقل كلمة المرور عن 8 أحرف."
      : "Password must be at least 8 characters.";
  }
  if (form.newPassword !== form.confirmPassword) {
    errors.confirmPassword = isArabic
      ? "كلمتا المرور غير متطابقتين."
      : "Passwords do not match.";
  }
  return errors;
}

export function validateSignIn(
  creds: SignInCredentials,
  isArabic: boolean
): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!creds.email.trim()) {
    errors.email = isArabic
      ? "البريد الإلكتروني مطلوب."
      : "Email address is required.";
  } else if (!EMAIL_RE.test(creds.email.trim())) {
    errors.email = isArabic
      ? "يرجى إدخال بريد إلكتروني صحيح."
      : "Enter a valid email address.";
  }

  if (!creds.password) {
    errors.password = isArabic ? "كلمة المرور مطلوبة." : "Password is required.";
  } else if (creds.password.length < 6) {
    errors.password = isArabic
      ? "كلمة المرور يجب أن تكون 6 أحرف على الأقل."
      : "Password must be at least 6 characters.";
  }

  return errors;
}

export function validateRegistrationDetails(
  form: RegistrationFormState,
  isArabic: boolean
): ValidationErrors {
  const errors: ValidationErrors = {};

  const isCompany =
    form.role === "provider" ||
    (form.role === "client" && form.clientType === "business");

  if (isCompany && !form.companyName.trim()) {
    errors.companyName = isArabic
      ? "اسم الشركة مطلوب."
      : "Company name is required.";
  }

  if (!form.firstName.trim()) {
    errors.firstName = isArabic
      ? "الاسم الأول مطلوب."
      : "First name is required.";
  }

  if (!form.lastName.trim()) {
    errors.lastName = isArabic
      ? "الاسم الأخير مطلوب."
      : "Last name is required.";
  }

  if (form.role === "provider" && !form.jobTitle.trim()) {
    errors.jobTitle = isArabic
      ? "المسمى الوظيفي مطلوب."
      : "Job title is required.";
  }

  if (!form.country.trim()) {
    errors.country = isArabic ? "اختر الدولة." : "Select a country.";
  }

  if (!form.email.trim() || !EMAIL_RE.test(form.email.trim())) {
    errors.email = isArabic
      ? "أدخل بريدًا إلكترونيًا صحيحًا، مثل name@company.com."
      : "Enter a valid email address, for example name@company.com.";
  }

  // Phone must contain digits beyond just the calling code prefix (e.g. "+20")
  const phoneDigits = form.phone.replace(/\D/g, "");
  if (!form.phone.trim() || phoneDigits.length < 7) {
    errors.phone = isArabic
      ? "أدخل رقم هاتف صحيحًا."
      : "Enter a valid phone number.";
  }

  if (!form.password || form.password.length < 8) {
    errors.password = isArabic
      ? "يجب أن تكون كلمة المرور 8 أحرف على الأقل."
      : "Password must be at least 8 characters.";
  }

  if (!form.confirmPassword || form.password !== form.confirmPassword) {
    errors.confirmPassword = isArabic
      ? "يجب تطابق كلمة المرور وتأكيدها."
      : "Password and confirmation must match.";
  }

  // Provider-specific mandatory operational & verification document rules (Figma 1212:2534 & 4044:111947)
  if (form.role === "provider") {
    if (form.operationScopes.length === 0) {
      errors.operationScopes = isArabic
        ? "اختر نوع عملية واحدًا على الأقل."
        : "Select at least one operation type.";
    }
    if (form.shippingModes.length === 0) {
      errors.shippingModes = isArabic
        ? "اختر وسيلة شحن واحدة على الأقل."
        : "Select at least one shipping mode.";
    }
    if (
      !form.documents.commercial_registration ||
      !form.documents.tax_card ||
      !form.documents.relevant_license ||
      !form.documents.signed_agreement
    ) {
      errors.documents = isArabic
        ? "ارفع جميع المستندات المطلوبة والاتفاقية الموقعة لإرسال الطلب للمراجعة."
        : "Upload all required documents to submit for review.";
    }
  }

  if (!form.acceptedTerms) {
    errors.acceptedTerms = isArabic
      ? "يجب الموافقة على شروط الخدمة وسياسة الخصوصية."
      : "You must agree to the Terms of Service and Privacy Policy.";
  }

  return errors;
}
