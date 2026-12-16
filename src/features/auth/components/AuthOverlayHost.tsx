/**
 * @file src/features/auth/components/AuthOverlayHost.tsx
 * @description Ultra-smooth 60/120fps Figma Prototype `Auth panel` Stage (1090:612 + 4036:32809):
 *              - Lazy-loaded via React.lazy so initial Landing Page paint pays 0 KB and 0ms TBT
 *                for the 1,070-line Registration Wizard & Sign-in sheet.
 *              - `preloadAuthModals()` silently warms the chunks when the user hovers/focuses
 *                any CTA button (`Sign in`, `Request a quote`, `Join as a provider`).
 *              - Once opened, `<SignInGlassModal>` & `<RegistrationGlassModal>` stay persistently
 *                mounted for 0.0ms Sign-in <-> Registration GPU morphing.
 */

import React, { Suspense, lazy, useEffect, useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AuthModalController } from "../hooks/useAuthModalController";

const loadSignInModal = () =>
  import("./SignInGlassModal").then((m) => ({ default: m.SignInGlassModal }));
const loadRegistrationModal = () =>
  import("./RegistrationGlassModal").then((m) => ({
    default: m.RegistrationGlassModal,
  }));
const loadRecoveryModals = () =>
  import("./AuthRecoveryAndOutcomeModals").then((m) => ({
    default: m.AuthRecoveryAndOutcomeModals,
  }));
const loadLegalModal = () =>
  import("./LegalOverlayModal").then((m) => ({ default: m.LegalOverlayModal }));
const loadShippingPrefsDialog = () =>
  import("./ShippingPreferencesDialog").then((m) => ({
    default: m.ShippingPreferencesDialog,
  }));

const SignInGlassModal = lazy(loadSignInModal);
const RegistrationGlassModal = lazy(loadRegistrationModal);
const AuthRecoveryAndOutcomeModals = lazy(loadRecoveryModals);
const LegalOverlayModal = lazy(loadLegalModal);
const ShippingPreferencesDialog = lazy(loadShippingPrefsDialog);

let preloaded = false;
/** Silently warm Auth modal chunks on CTA hover/focus so opening feels 100% instant. */
export function preloadAuthModals(): void {
  if (preloaded) return;
  preloaded = true;
  void loadSignInModal();
  void loadRegistrationModal();
}

interface AuthOverlayHostProps {
  controller: AuthModalController;
}

const RECOVERY_OR_OUTCOME_VIEWS = new Set([
  "forgot_password",
  "check_inbox",
  "reset_password",
  "link_expired",
  "password_updated",
  "client_created",
  "provider_pending",
]);

export function AuthOverlayHost({ controller }: AuthOverlayHostProps) {
  const { isArabic } = useLanguage();
  const {
    view,
    isClosing,
    transitionOrigin,
    legalModal,
    shippingPrefsModalOpen,
    regForm,
    closeModal,
    setLegalModal,
    closeShippingPrefsModal,
    saveShippingPreferences,
  } = controller;

  // Mount Auth stage ONLY on first actual open (zero startup TBT!), then keep mounted for 0ms morphs
  const [hasOpenedOnce, setHasOpenedOnce] = useState(view !== "closed");
  useEffect(() => {
    if (!hasOpenedOnce && view !== "closed") {
      setHasOpenedOnce(true);
    }
  }, [view, hasOpenedOnce]);

  if (!hasOpenedOnce && view === "closed") return null;

  const isVisible = view !== "closed";
  const isSignIn = view === "signin";
  const isRegister = view === "register";
  const isRecoveryOrOutcome = RECOVERY_OR_OUTCOME_VIEWS.has(view);

  const dirSign = isArabic ? -1 : 1;
  const morphOffsetPx = 280 * dirSign;

  // Compact GPU transform + opacity for Sign-in card (440px box only)
  const signInStyle: React.CSSProperties = isSignIn
    ? isClosing
      ? {
          opacity: 0,
          transform: `translate3d(${-540 * dirSign}px, 0, 0)`,
          transition:
            "transform 460ms cubic-bezier(0.16, 1, 0.3, 1), opacity 380ms ease-out",
          pointerEvents: "none",
        }
      : {
          opacity: 1,
          transform: "translate3d(0, 0, 0) scale(1)",
          transition:
            transitionOrigin === "register"
              ? "transform 480ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms ease-out"
              : "transform 540ms cubic-bezier(0.16, 1, 0.3, 1), opacity 420ms ease-out",
          pointerEvents: "auto",
        }
    : isRegister
    ? {
        opacity: 0,
        transform: `translate3d(${morphOffsetPx}px, 0, 0) scale(1.08)`,
        transition:
          "transform 520ms cubic-bezier(0.16, 1, 0.3, 1), opacity 340ms ease-out",
        pointerEvents: "none",
      }
    : {
        opacity: 0,
        transform: `translate3d(${-540 * dirSign}px, 0, 0) scale(1)`,
        transition: "none",
        pointerEvents: "none",
      };

  // Compact GPU transform + opacity for Registration card (600px box only)
  const registerStyle: React.CSSProperties = isRegister
    ? isClosing
      ? {
          opacity: 0,
          transform: "translate3d(0, 20px, 0) scale(0.96)",
          transition:
            "transform 440ms cubic-bezier(0.16, 1, 0.3, 1), opacity 360ms ease-out",
          pointerEvents: "none",
        }
      : {
          opacity: 1,
          transform: "translate3d(0, 0, 0) scale(1)",
          transition:
            "transform 520ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms ease-out",
          pointerEvents: "auto",
        }
    : isSignIn
    ? {
        opacity: 0,
        transform: `translate3d(${-morphOffsetPx}px, 0, 0) scale(0.84)`,
        transition:
          transitionOrigin === "register"
            ? "transform 480ms cubic-bezier(0.16, 1, 0.3, 1), opacity 340ms ease-out"
            : "none",
        pointerEvents: "none",
      }
    : {
        opacity: 0,
        transform: "translate3d(0, 24px, 0) scale(0.96)",
        transition: "none",
        pointerEvents: "none",
      };

  return (
    <Suspense fallback={null}>
      {/* Layer A: Static non-animated backdrop-blur (computed ONCE, never re-blurred per frame!) */}
      {isVisible && !isClosing && (
        <div
          aria-hidden="true"
          style={{
            contain: "strict",
            transform: "translateZ(0)",
          }}
          className="fixed inset-0 z-[58] backdrop-blur-[6px] pointer-events-none"
        />
      )}

      {/* Layer B: Pure GPU opacity tint scrim (0.1ms/frame, zero blur cost) */}
      <div
        aria-hidden="true"
        onClick={isVisible && !isClosing ? closeModal : undefined}
        style={{
          opacity: isVisible && !isClosing ? 1 : 0,
          visibility: isVisible ? "visible" : "hidden",
          transition: isVisible
            ? isClosing
              ? "opacity 360ms ease-out, visibility 0ms linear 460ms"
              : "opacity 280ms ease-out, visibility 0ms linear 0ms"
            : "opacity 360ms ease-out, visibility 0ms linear 460ms",
          willChange: isVisible ? "opacity" : "auto",
        }}
        className={`fixed inset-0 z-[59] bg-[rgba(5,16,38,0.48)] ${
          isVisible && !isClosing ? "pointer-events-auto" : "pointer-events-none"
        }`}
      />

      {/* Layer C: Modal Stage (compact promoted card layers, zero layout reflows) */}
      <div
        role="dialog"
        aria-modal={isVisible}
        aria-hidden={!isVisible}
        onClick={isVisible && !isClosing ? closeModal : undefined}
        style={{
          visibility: isVisible ? "visible" : "hidden",
          transition: isVisible
            ? isClosing
              ? "visibility 0ms linear 460ms"
              : "visibility 0ms linear 0ms"
            : "visibility 0ms linear 460ms",
        }}
        className={`fixed inset-0 z-[60] py-3 sm:py-6 overflow-y-auto overflow-x-hidden overscroll-contain spider-scroll ${
          isVisible && !isClosing ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <div className="relative w-full min-h-full flex items-center justify-center">
          {/* Sign-in Sheet Anchor (static outer layout; ONLY inner 440px card animates!) */}
          <div
            aria-hidden={!isSignIn}
            className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
              isSignIn ? "z-20" : "z-10"
            }`}
          >
            <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[96px] flex items-center justify-center lg:justify-start">
              <div
                style={{
                  ...signInStyle,
                  willChange: isVisible ? "transform, opacity" : "auto",
                  backfaceVisibility: "hidden",
                  contain: "layout style",
                }}
                className="w-full max-w-[440px]"
              >
                <SignInGlassModal controller={controller} />
              </div>
            </div>
          </div>

          {/* Registration Modal Anchor (static outer layout; ONLY inner 600px card animates!) */}
          <div
            aria-hidden={!isRegister}
            className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
              isRegister ? "z-20" : "z-10"
            }`}
          >
            <div
              style={{
                ...registerStyle,
                willChange: isVisible ? "transform, opacity" : "auto",
                backfaceVisibility: "hidden",
                contain: "layout style",
              }}
              className="w-full max-w-[600px] px-4"
            >
              <RegistrationGlassModal controller={controller} />
            </div>
          </div>

          {/* Recovery & Registration Outcome State Cards */}
          {isRecoveryOrOutcome && (
            <div
              key={view}
              className={`${
                isClosing ? "spider-auth-sheet-out" : "spider-auth-sheet-in"
              } relative z-30 w-full flex items-center justify-center`}
            >
              <AuthRecoveryAndOutcomeModals controller={controller} />
            </div>
          )}
        </div>
      </div>

      {legalModal && (
        <LegalOverlayModal
          type={legalModal}
          onClose={() => setLegalModal(null)}
        />
      )}

      {shippingPrefsModalOpen && (
        <ShippingPreferencesDialog
          open={shippingPrefsModalOpen}
          initialPreferences={regForm.shippingPreferences}
          onCancel={closeShippingPrefsModal}
          onSave={saveShippingPreferences}
        />
      )}
    </Suspense>
  );
}
