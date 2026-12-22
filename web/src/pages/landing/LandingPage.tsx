/**
 * @file src/pages/landing/LandingPage.tsx
 * @description Master Spider Public Home Landing Page (EN + AR)
 *              Faithfully implements Figma node 2050:115894 (SPIDER — Final Developer Handoff V1.0).
 *              Above-the-fold Hero renders immediately on Frame 1; below-the-fold sections
 *              hydrate seamlessly via React.lazy on first scroll, pointer/keyboard interaction,
 *              or navbar jump for 95-100 Lighthouse Performance on Desktop & Mobile.
 */

import React, { Suspense, lazy, useEffect, useState, useCallback, useRef } from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { SpiderHeroAndHeader } from "./spider/SpiderHeroAndHeader";
import { useAuthModalController } from "../../features/auth/hooks/useAuthModalController";
import { AuthOverlayHost } from "../../features/auth/components/AuthOverlayHost";
import { AuthModalView } from "../../features/auth/domain/auth.types";

const loadBelowFold = () => import("./spider/SpiderBelowFoldSections");
const SpiderBelowFoldSections = lazy(loadBelowFold);

interface LandingPageProps {
  initialAuthView?: AuthModalView;
}

export function LandingPage({ initialAuthView = "closed" }: LandingPageProps) {
  const { lang, isArabic } = useLanguage();
  const [activeSection, setActiveSection] = useState<string>("");
  const [mountBelowFold, setMountBelowFold] = useState(false);
  const pendingScrollIdRef = useRef<string | null>(null);
  const authModal = useAuthModalController(initialAuthView);

  // Mount below-the-fold sections after first paint (or immediately on scroll/touch/wheel/key)
  useEffect(() => {
    if (mountBelowFold) return;

    const triggerMount = () => {
      setMountBelowFold(true);
    };

    const warmChunk = () => {
      void loadBelowFold();
    };

    // Hydrate below-fold quietly right after initial paint so fast scrolling never hits a blank box
    const rafTimer = window.setTimeout(() => {
      window.requestAnimationFrame(triggerMount);
    }, 150);

    window.addEventListener("scroll", triggerMount, { once: true, passive: true });
    window.addEventListener("wheel", triggerMount, { once: true, passive: true });
    window.addEventListener("touchstart", triggerMount, { once: true, passive: true });
    window.addEventListener("keydown", triggerMount, { once: true, passive: true });
    window.addEventListener("pointermove", warmChunk, { once: true, passive: true });

    return () => {
      window.clearTimeout(rafTimer);
      window.removeEventListener("scroll", triggerMount);
      window.removeEventListener("wheel", triggerMount);
      window.removeEventListener("touchstart", triggerMount);
      window.removeEventListener("keydown", triggerMount);
      window.removeEventListener("pointermove", warmChunk);
    };
  }, [mountBelowFold]);

  const handleBelowFoldReady = useCallback(() => {
    const id = pendingScrollIdRef.current;
    if (!id) return;
    pendingScrollIdRef.current = null;
    window.requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        setActiveSection(id);
      }
    });
  }, []);

  const handleNavigateSection = useCallback(
    (id: string) => {
      if (!mountBelowFold) {
        pendingScrollIdRef.current = id;
        setMountBelowFold(true);
        return;
      }
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        setActiveSection(id);
      }
    },
    [mountBelowFold]
  );

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      data-lang={lang}
      className="spider-landing min-h-screen w-full bg-white text-[#061426] selection:bg-[#0062e6] selection:text-white"
    >
      <SpiderHeroAndHeader
        activeSection={activeSection}
        onNavigateSection={handleNavigateSection}
        onOpenSignIn={authModal.openSignIn}
        onOpenRegister={authModal.openRegister}
      />

      <main className="w-full">
        {mountBelowFold ? (
          <Suspense
            fallback={<div className="min-h-[1200px] w-full bg-[#0a2550]" />}
          >
            <SpiderBelowFoldSections
              onOpenSignIn={authModal.openSignIn}
              onOpenRegister={authModal.openRegister}
              isModalOpen={authModal.view !== "closed"}
              onActiveSectionChange={setActiveSection}
              onReady={handleBelowFoldReady}
            />
          </Suspense>
        ) : (
          /* Lightweight height reservation so browser scrollbar stays visible and wheel/scroll triggers immediately */
          <div className="min-h-[600px] w-full bg-gradient-to-b from-[#0a2550] to-[#061429]" />
        )}
      </main>

      {/* Integrated Dark Frosted-Glass Auth Modals over Landing (Figma 1090:612) */}
      <AuthOverlayHost controller={authModal} />
    </div>
  );
}

export default LandingPage;
