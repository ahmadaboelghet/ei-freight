/**
 * @file src/features/auth/hooks/useAuthModalController.ts
 * @description Clean state-machine hook driving the integrated Glass Auth Overlays.
 *              Delegates all business logic & persistence to `authService` (Repository Pattern).
 */

import { useState, useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../contexts/AuthContext";
import { useLanguage } from "../../../contexts/LanguageContext";
import {
  AuthModalView,
  AuthSessionResult,
  ClientAccountType,
  ClientShippingPreferences,
  LegalModalType,
  OperationScope,
  ProviderCapability,
  ProviderCategory,
  RegistrationFormState,
  RegistrationRole,
  ResetPasswordFormState,
  ShippingMode,
  SignInCredentials,
  SignInErrorCode,
  UploadedDocumentMeta,
  ValidationErrors,
} from "../domain/auth.types";
import { authService } from "../services/AuthService";
import {
  applyCallingCodePrefix,
  findCountryByEnName,
} from "../domain/countries";

const INITIAL_SIGNIN: SignInCredentials = {
  email: "",
  password: "",
  rememberMe: false,
};

const INITIAL_REG: RegistrationFormState = {
  role: "client",
  clientType: "personal",
  providerCategory: "freight_forwarder",
  firstName: "",
  lastName: "",
  fullName: "",
  jobTitle: "",
  companyName: "",
  industry: "",
  country: "",
  city: "",
  email: "",
  phone: "",
  whatsapp: "",
  password: "",
  confirmPassword: "",
  operationScopes: [],
  shippingModes: ["sea"],
  capabilities: ["FCL", "LCL"],
  networkCountries: ["China", "United Arab Emirates"],
  shippingPreferences: {
    direction: null,
    preferredModes: [],
    importOriginCountries: [],
    exportDestinationCountries: [],
  },
  documents: {},
  acceptedTerms: false,
};

export function useAuthModalController(initialView: AuthModalView = "closed") {
  const { isArabic } = useLanguage();
  const { loginAsDemo, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [view, setView] = useState<AuthModalView>(initialView);
  const [isClosing, setIsClosing] = useState(false);
  const [transitionOrigin, setTransitionOrigin] = useState<
    "landing" | "signin" | "register"
  >("landing");
  const closeTimerRef = useRef<number | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);
  const [shippingPrefsModalOpen, setShippingPrefsModalOpen] = useState(false);
  const [openedRegisterFromSignIn, setOpenedRegisterFromSignIn] = useState(false);
  const [registeredSession, setRegisteredSession] =
    useState<AuthSessionResult | null>(null);

  const cancelCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsClosing(false);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Sync modal view whenever route-driven initialView changes (e.g. /login -> /reset-password)
  useEffect(() => {
    cancelCloseTimer();
    setView(initialView);
  }, [initialView, cancelCloseTimer]);

  const [signInCreds, setSignInCreds] =
    useState<SignInCredentials>(INITIAL_SIGNIN);
  const [regForm, setRegForm] = useState<RegistrationFormState>(INITIAL_REG);
  const [recoveryEmail, setRecoveryEmailState] = useState("");
  const [resetForm, setResetForm] = useState<ResetPasswordFormState>({
    newPassword: "",
    confirmPassword: "",
  });

  const [signInErrorCode, setSignInErrorCode] = useState<SignInErrorCode>(null);
  const [fieldErrors, setFieldErrors] = useState<ValidationErrors>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const clearFeedback = useCallback(() => {
    setSignInErrorCode(null);
    setFieldErrors({});
    setGlobalError(null);
    setInfoMessage(null);
  }, []);

  const closeModal = useCallback(() => {
    clearFeedback();
    setLegalModal(null);
    setShippingPrefsModalOpen(false);
    if (view === "closed") return;
    setIsClosing(true);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setIsClosing(false);
      setTransitionOrigin("landing");
      setView("closed");
      closeTimerRef.current = null;
    }, 460);
  }, [clearFeedback, view]);

  // Close on Escape key, lock body scroll & pause background animations while modal is open
  useEffect(() => {
    if (view === "closed") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("spider-modal-open");

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (shippingPrefsModalOpen) setShippingPrefsModalOpen(false);
        else if (legalModal) setLegalModal(null);
        else closeModal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove("spider-modal-open");
      window.removeEventListener("keydown", onKey);
    };
  }, [view, legalModal, shippingPrefsModalOpen, closeModal]);

  const openSignIn = useCallback(() => {
    cancelCloseTimer();
    clearFeedback();
    setTransitionOrigin(view === "register" ? "register" : "landing");
    setOpenedRegisterFromSignIn(false);
    setView("signin");
  }, [cancelCloseTimer, clearFeedback, view]);

  const openForgotPassword = useCallback(() => {
    clearFeedback();
    if (signInCreds.email.trim()) {
      setRecoveryEmailState(signInCreds.email.trim());
    }
    setView("forgot_password");
  }, [clearFeedback, signInCreds.email]);

  const setRecoveryEmail = useCallback((val: string) => {
    setRecoveryEmailState(val);
    setFieldErrors((prev) => {
      if (!prev.email) return prev;
      const copy = { ...prev };
      delete copy.email;
      return copy;
    });
  }, []);

  const updateResetField = useCallback(
    <K extends keyof ResetPasswordFormState>(
      key: K,
      value: ResetPasswordFormState[K]
    ) => {
      setResetForm((prev) => ({ ...prev, [key]: value }));
      setFieldErrors((prev) => {
        if (!prev[key]) return prev;
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    },
    []
  );

  const openRegister = useCallback(
    (presetRole?: RegistrationRole) => {
      cancelCloseTimer();
      clearFeedback();
      const fromSignIn = view === "signin";
      setTransitionOrigin(fromSignIn ? "signin" : "landing");
      setOpenedRegisterFromSignIn(fromSignIn);
      setRegForm((prev) => ({
        ...prev,
        role: presetRole ?? "client",
        clientType: prev.clientType ?? "personal",
        providerCategory: prev.providerCategory ?? "freight_forwarder",
      }));
      // Exact Figma prototype flow: both "Create account" (from Sign-in) and
      // "Join as a provider" (from Landing) always start at Step 1 (Role selection)
      // with Client or Service Provider pre-selected respectively (1092:1565 / 1092:1901).
      setStep(1);
      setView("register");
    },
    [cancelCloseTimer, clearFeedback, view]
  );

  // Exact Figma 1090:612 reaction: Close (×) on Registration morphs back to Sign-in (400ms EASE_OUT)
  const closeRegistrationToSignIn = useCallback(() => {
    cancelCloseTimer();
    clearFeedback();
    setTransitionOrigin("register");
    setOpenedRegisterFromSignIn(false);
    setView("signin");
  }, [cancelCloseTimer, clearFeedback]);

  const openShippingPrefsModal = useCallback(() => {
    setShippingPrefsModalOpen(true);
  }, []);

  const closeShippingPrefsModal = useCallback(() => {
    setShippingPrefsModalOpen(false);
  }, []);

  const saveShippingPreferences = useCallback(
    (prefs: ClientShippingPreferences) => {
      setRegForm((prev) => ({
        ...prev,
        shippingPreferences: {
          direction: prefs.direction,
          preferredModes: [...prefs.preferredModes],
          importOriginCountries:
            prefs.direction === "import" || prefs.direction === "both"
              ? [...prefs.importOriginCountries]
              : [],
          exportDestinationCountries:
            prefs.direction === "export" || prefs.direction === "both"
              ? [...prefs.exportDestinationCountries]
              : [],
        },
      }));
      setShippingPrefsModalOpen(false);
    },
    []
  );

  const updateSignInField = useCallback(
    <K extends keyof SignInCredentials>(
      key: K,
      value: SignInCredentials[K]
    ) => {
      setSignInCreds((prev) => ({ ...prev, [key]: value }));
      setFieldErrors((prev) => {
        if (!prev[key]) return prev;
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      setGlobalError(null);
      setInfoMessage(null);
    },
    []
  );

  const updateRegField = useCallback(
    <K extends keyof RegistrationFormState>(
      key: K,
      value: RegistrationFormState[K]
    ) => {
      setRegForm((prev) => ({ ...prev, [key]: value }));
      setFieldErrors((prev) => {
        if (!prev[key]) return prev;
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      setGlobalError(null);
    },
    []
  );

  const selectCountry = useCallback((countryEn: string) => {
    const matched = findCountryByEnName(countryEn);
    setRegForm((prev) => ({
      ...prev,
      country: countryEn,
      phone: matched
        ? applyCallingCodePrefix(prev.phone, matched.dialCode, true)
        : prev.phone,
      whatsapp: matched
        ? applyCallingCodePrefix(prev.whatsapp, matched.dialCode, false)
        : prev.whatsapp,
    }));
    setFieldErrors((prev) => {
      if (!prev.country) return prev;
      const copy = { ...prev };
      delete copy.country;
      return copy;
    });
    setGlobalError(null);
  }, []);

  const setRole = useCallback((role: RegistrationRole) => {
    setRegForm((prev) => ({ ...prev, role }));
  }, []);

  const setClientType = useCallback((clientType: ClientAccountType | null) => {
    setRegForm((prev) => ({ ...prev, clientType }));
    setFieldErrors((prev) => {
      if (!prev.stepSelection) return prev;
      const copy = { ...prev };
      delete copy.stepSelection;
      return copy;
    });
  }, []);

  const setProviderCategory = useCallback(
    (providerCategory: ProviderCategory | null) => {
      setRegForm((prev) => ({ ...prev, providerCategory }));
      setFieldErrors((prev) => {
        if (!prev.stepSelection) return prev;
        const copy = { ...prev };
        delete copy.stepSelection;
        return copy;
      });
    },
    []
  );

  const toggleOperationScope = useCallback((scope: OperationScope) => {
    setRegForm((prev) => {
      const exists = prev.operationScopes.includes(scope);
      return {
        ...prev,
        operationScopes: exists
          ? prev.operationScopes.filter((s) => s !== scope)
          : [...prev.operationScopes, scope],
      };
    });
  }, []);

  const toggleShippingMode = useCallback((mode: ShippingMode) => {
    setRegForm((prev) => {
      const exists = prev.shippingModes.includes(mode);
      return {
        ...prev,
        shippingModes: exists
          ? prev.shippingModes.filter((m) => m !== mode)
          : [...prev.shippingModes, mode],
      };
    });
  }, []);

  const toggleCapability = useCallback((cap: ProviderCapability) => {
    setRegForm((prev) => {
      const exists = prev.capabilities.includes(cap);
      return {
        ...prev,
        capabilities: exists
          ? prev.capabilities.filter((c) => c !== cap)
          : [...prev.capabilities, cap],
      };
    });
  }, []);

  const toggleNetworkCountry = useCallback((country: string) => {
    setRegForm((prev) => {
      const exists = prev.networkCountries.includes(country);
      return {
        ...prev,
        networkCountries: exists
          ? prev.networkCountries.filter((c) => c !== country)
          : [...prev.networkCountries, country],
      };
    });
  }, []);

  const attachDocument = useCallback(
    (key: UploadedDocumentMeta["key"], file: File) => {
      const meta: UploadedDocumentMeta = {
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        key,
        fileName: file.name,
        fileSizeBytes: file.size,
        contentType: file.type || "application/octet-stream",
        file,
        uploadedAtIso: new Date().toISOString(),
      };
      setRegForm((prev) => ({
        ...prev,
        documents: { ...prev.documents, [key]: meta },
      }));
      setFieldErrors((prev) => {
        if (!prev.documents) return prev;
        const copy = { ...prev };
        delete copy.documents;
        return copy;
      });
    },
    []
  );

  const removeDocument = useCallback((key: UploadedDocumentMeta["key"]) => {
    setRegForm((prev) => {
      const next = { ...prev.documents };
      delete next[key];
      return { ...prev, documents: next };
    });
  }, []);

  const goBack = useCallback(() => {
    clearFeedback();
    if (step > 1) {
      setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
    } else {
      setTransitionOrigin("register");
      setView("signin");
    }
  }, [step, clearFeedback]);

  const goNext = useCallback(() => {
    clearFeedback();
    if (step === 2) {
      if (regForm.role === "client" && !regForm.clientType) {
        setFieldErrors({
          stepSelection: isArabic
            ? "اختر نوع الحساب للمتابعة."
            : "Choose an account type to continue.",
        });
        return;
      }
      if (regForm.role === "provider" && !regForm.providerCategory) {
        setFieldErrors({
          stepSelection: isArabic
            ? "اختر فئة مقدم الخدمة للمتابعة."
            : "Choose a provider category to continue.",
        });
        return;
      }
    }
    if (step < 3) {
      setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
    }
  }, [step, regForm.role, regForm.clientType, regForm.providerCategory, isArabic, clearFeedback]);

  const submitSignIn = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      clearFeedback();
      setIsLoading(true);
      const res = await authService.signIn(signInCreds, isArabic);
      setIsLoading(false);

      if (!res.ok) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        if (
          res.errorCode === "wrong_credentials" ||
          res.errorCode === "account_not_allowed"
        ) {
          setSignInErrorCode(res.errorCode);
        } else {
          setGlobalError(isArabic ? res.errorAr || null : res.errorEn || null);
        }
        return;
      }

      if (res.data) {
        if (!res.data.isDemoFallback) {
          const synced = await refreshProfile();
          if (!synced) {
            loginAsDemo({
              uid: res.data.uid,
              email: res.data.email,
              displayName: res.data.displayName,
              role: res.data.role,
              status: "approved",
              companyName: res.data.companyName,
            });
          }
        } else {
          loginAsDemo({
            uid: res.data.uid,
            email: res.data.email,
            displayName: res.data.displayName,
            role: res.data.role,
            status: "approved",
            companyName:
              res.data.companyName ||
              (res.data.role === "provider"
                ? "BlueWave Logistics"
                : "Atlas Homeware"),
          });
        }
        cancelCloseTimer();
        setView("closed");
        navigate("/dashboard");
      }
    },
    [
      signInCreds,
      isArabic,
      clearFeedback,
      loginAsDemo,
      refreshProfile,
      cancelCloseTimer,
      navigate,
    ]
  );

  const submitForgotPassword = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      clearFeedback();
      setIsLoading(true);
      const res = await authService.requestPasswordReset(
        recoveryEmail,
        isArabic
      );
      setIsLoading(false);
      if (!res.ok) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        else
          setGlobalError(isArabic ? res.errorAr || null : res.errorEn || null);
        return;
      }
      setView("check_inbox");
    },
    [recoveryEmail, isArabic, clearFeedback]
  );

  const resendRecoveryEmail = useCallback(async () => {
    setIsLoading(true);
    await authService.requestPasswordReset(
      recoveryEmail || "omar@atlashomeware.com",
      isArabic
    );
    setIsLoading(false);
    setInfoMessage(
      isArabic
        ? "تمت إعادة إرسال رابط إعادة التعيين بنجاح."
        : "Reset email sent again."
    );
  }, [recoveryEmail, isArabic]);

  const submitResetPassword = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      clearFeedback();
      setIsLoading(true);
      const oobCode =
        new URLSearchParams(window.location.search).get("oobCode") || "valid";
      const res = await authService.resetPassword(oobCode, resetForm, isArabic);
      setIsLoading(false);

      if (!res.ok) {
        if (res.errorCode === "link_expired") {
          setView("link_expired");
          return;
        }
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        else
          setGlobalError(isArabic ? res.errorAr || null : res.errorEn || null);
        return;
      }
      setView("password_updated");
    },
    [resetForm, isArabic, clearFeedback]
  );

  const submitRegistration = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      clearFeedback();
      setIsLoading(true);
      const res = await authService.register(regForm, isArabic);
      setIsLoading(false);

      if (!res.ok) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        setGlobalError(isArabic ? res.errorAr || null : res.errorEn || null);
        return;
      }

      if (res.data) {
        setRegisteredSession(res.data);
      }

      setView(
        regForm.role === "provider" ? "provider_pending" : "client_created"
      );
    },
    [regForm, isArabic, clearFeedback]
  );

  const finishAndEnterWorkspace = useCallback(async () => {
    if (registeredSession && !registeredSession.isDemoFallback) {
      const synced = await refreshProfile();
      if (!synced) {
        loginAsDemo({
          uid: registeredSession.uid,
          email: registeredSession.email,
          displayName: registeredSession.displayName,
          role: registeredSession.role,
          status: "approved",
          companyName: registeredSession.companyName,
        });
      }
    } else {
      loginAsDemo({
        uid: registeredSession?.uid || `user-${Date.now()}`,
        email: regForm.email.trim().toLowerCase() || "omar@atlashomeware.com",
        displayName:
          `${regForm.firstName} ${regForm.lastName}`.trim() ||
          regForm.fullName.trim() ||
          "Omar Hassan",
        role: regForm.role,
        status: "approved",
        companyName:
          regForm.companyName.trim() ||
          (regForm.role === "provider" ? "BlueWave Logistics" : "Atlas Homeware"),
      });
    }
    cancelCloseTimer();
    setView("closed");
    navigate("/dashboard");
  }, [
    registeredSession,
    regForm,
    refreshProfile,
    loginAsDemo,
    cancelCloseTimer,
    navigate,
  ]);

  return {
    view,
    isClosing,
    transitionOrigin,
    step,
    legalModal,
    shippingPrefsModalOpen,
    openedRegisterFromSignIn,
    signInCreds,
    regForm,
    recoveryEmail,
    resetForm,
    signInErrorCode,
    fieldErrors,
    globalError,
    infoMessage,
    isLoading,
    openSignIn,
    openForgotPassword,
    openRegister,
    closeModal,
    closeRegistrationToSignIn,
    setLegalModal,
    openShippingPrefsModal,
    closeShippingPrefsModal,
    saveShippingPreferences,
    setRecoveryEmail,
    updateResetField,
    updateSignInField,
    updateRegField,
    selectCountry,
    setRole,
    setClientType,
    setProviderCategory,
    toggleOperationScope,
    toggleShippingMode,
    toggleCapability,
    toggleNetworkCountry,
    attachDocument,
    removeDocument,
    goBack,
    goNext,
    submitSignIn,
    submitForgotPassword,
    resendRecoveryEmail,
    submitResetPassword,
    submitRegistration,
    finishAndEnterWorkspace,
  };
}

export type AuthModalController = ReturnType<typeof useAuthModalController>;
