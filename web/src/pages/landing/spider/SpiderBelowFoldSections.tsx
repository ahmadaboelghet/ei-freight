/**
 * @file src/pages/landing/spider/SpiderBelowFoldSections.tsx
 * @description Lazy-loaded bundle for all below-the-fold Landing sections
 *              (What We Provide, Why the Platform, How It Works, For Providers,
 *              Freight Modes, FAQ, Closing CTA, and Footer).
 *              Keeps initial Hero first paint ultra-light (<90 DOM nodes, 0ms TBT)
 *              while seamlessly mounting on first scroll, interaction, or nav click.
 */

import React, { useEffect } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { RegistrationRole } from "../../../features/auth/domain/auth.types";
import { SpiderWhatWeProvide } from "./SpiderWhatWeProvide";
import { SpiderWhyAndHow } from "./SpiderWhyAndHow";
import { SpiderProvidersModesFaqFooter } from "./SpiderProvidersModesFaqFooter";

const SECTION_IDS = [
  "what-we-provide",
  "why-platform",
  "how-it-works",
  "for-providers",
  "freight-modes",
  "faq",
];

interface SpiderBelowFoldSectionsProps {
  onOpenSignIn: () => void;
  onOpenRegister: (presetRole?: RegistrationRole) => void;
  isModalOpen: boolean;
  onActiveSectionChange: (id: string) => void;
  onReady?: () => void;
}

export function SpiderBelowFoldSections({
  onOpenSignIn,
  onOpenRegister,
  isModalOpen,
  onActiveSectionChange,
  onReady,
}: SpiderBelowFoldSectionsProps) {
  const { lang } = useLanguage();

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  // Scroll-triggered reveals (15% threshold, play once, per Figma Motion spec)
  // Observes both cards (.spider-reveal) and two-stage section headings (.spider-heading-reveal)
  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>(
      ".spider-reveal, .spider-heading-reveal"
    );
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
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );

    const vh = window.innerHeight || document.documentElement.clientHeight;
    elements.forEach((el) => {
      const rect = el.getBoundingClientRect();
      // Immediately reveal anything already above or inside the viewport so nothing stays hidden
      if (rect.top < vh * 0.96 && rect.bottom > 0) {
        el.classList.add("is-visible");
      } else if (rect.bottom <= 0) {
        el.classList.add("is-visible");
      } else {
        observer.observe(el);
      }
    });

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
            onActiveSectionChange(entry.target.id);
          }
        });
      },
      { rootMargin: "-30% 0px -55% 0px" }
    );

    sections.forEach((sec) => navObserver.observe(sec));
    return () => navObserver.disconnect();
  }, [onActiveSectionChange]);

  return (
    <>
      <div className="spider-cv-section">
        <SpiderWhatWeProvide />
      </div>
      <div className="spider-cv-section">
        <SpiderWhyAndHow
          onOpenSignIn={onOpenSignIn}
          isModalOpen={isModalOpen}
        />
      </div>
      <div className="spider-cv-section">
        <SpiderProvidersModesFaqFooter
          onOpenSignIn={onOpenSignIn}
          onOpenRegister={onOpenRegister}
        />
      </div>
    </>
  );
}

export default SpiderBelowFoldSections;
