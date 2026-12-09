/**
 * @file src/pages/landing/LandingPage.tsx
 * @description Master Spider Public Home Landing Page (EN + AR)
 *              Faithfully implements Figma node 2050:115894 (SPIDER — Final Developer Handoff V1.0)
 *              including the Motion & Interaction Spec (hero slow-zoom, staggered entrance,
 *              15% scroll-reveal, button & card hover micro-interactions, and prefers-reduced-motion).
 */

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { SpiderHeroAndHeader } from "./spider/SpiderHeroAndHeader";
import { SpiderWhatWeProvide } from "./spider/SpiderWhatWeProvide";
import { SpiderWhyAndHow } from "./spider/SpiderWhyAndHow";
import { SpiderProvidersModesFaqFooter } from "./spider/SpiderProvidersModesFaqFooter";
import { useAuthModalController } from "../../features/auth/hooks/useAuthModalController";
import { AuthOverlayHost } from "../../features/auth/components/AuthOverlayHost";
import { AuthModalView } from "../../features/auth/domain/auth.types";

const SECTION_IDS = [
  "what-we-provide",
  "why-platform",
  "how-it-works",
  "for-providers",
  "freight-modes",
  "faq",
];

interface LandingPageProps {
  initialAuthView?: AuthModalView;
}

export function LandingPage({ initialAuthView = "closed" }: LandingPageProps) {
  const { lang, isArabic } = useLanguage();
  const [activeSection, setActiveSection] = useState<string>("");
  const authModal = useAuthModalController(initialAuthView);

  // Scroll-triggered reveals (15% threshold, play once, per Figma Motion spec)
  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>(".spider-reveal");
    if (!elements.length) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      elements.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [lang]);

  // Active section tracking for sticky header nav
  useEffect(() => {
    const sections = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      Boolean
    ) as HTMLElement[];
    if (!sections.length || typeof IntersectionObserver === "undefined") return;

    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: "-30% 0px -55% 0px" }
    );

    sections.forEach((sec) => navObserver.observe(sec));
    return () => navObserver.disconnect();
  }, []);

  const handleNavigateSection = useCallback((id: string) => {
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveSection(id);
    }
  }, []);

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

      <main>
        <div className="spider-cv-section">
          <SpiderWhatWeProvide />
        </div>
        <div className="spider-cv-section">
          <SpiderWhyAndHow
            onOpenSignIn={authModal.openSignIn}
            isModalOpen={authModal.view !== "closed"}
          />
        </div>
        <div className="spider-cv-section">
          <SpiderProvidersModesFaqFooter
            onOpenSignIn={authModal.openSignIn}
            onOpenRegister={authModal.openRegister}
          />
        </div>
      </main>

      {/* Integrated Dark Frosted-Glass Auth Modals over Landing (Figma 1090:612) */}
      <AuthOverlayHost controller={authModal} />
    </div>
  );
}

export default LandingPage;
