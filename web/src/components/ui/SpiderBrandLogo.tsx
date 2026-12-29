/**
 * @file src/components/ui/SpiderBrandLogo.tsx
 * @description Official Spider brand logo using the canonical SVG assets in
 *              `public/spider-landing/spider/`. Always renders with `dir="ltr"`
 *              so the horizontal wordmark never mirrors in Arabic RTL layouts.
 */

import React from "react";

const SPIDER_LOGO_BASE = `${import.meta.env.BASE_URL}spider-landing/spider/`;
const HORIZONTAL_RATIO = 546 / 132;

export interface SpiderBrandLogoProps {
  /** Use `"reverse"` on dark navy surfaces and `"color"` on light surfaces. */
  variant?: "reverse" | "color";
  /** Rendered height in pixels (width is derived from the exact SVG aspect ratio). */
  height?: number;
  /** Switch to the square icon mark at `max-width: 360px` to match `LandingPage.tsx`. */
  responsiveIcon?: boolean;
  /** Render only the square Spider icon mark instead of the horizontal wordmark. */
  iconOnly?: boolean;
  className?: string;
}

export function SpiderBrandLogo({
  variant = "reverse",
  height = 28,
  responsiveIcon = false,
  iconOnly = false,
  className = "",
}: SpiderBrandLogoProps) {
  const horizontalSrc = `${SPIDER_LOGO_BASE}spider-horizontal-${variant}.svg`;
  const iconSrc = `${SPIDER_LOGO_BASE}spider-icon-${variant}.svg`;

  if (iconOnly) {
    return (
      <img
        src={iconSrc}
        alt="Spider"
        width={height}
        height={height}
        dir="ltr"
        style={{ height, width: height }}
        className={`shrink-0 object-contain select-none ${className}`.trim()}
      />
    );
  }

  const width = Math.round(height * HORIZONTAL_RATIO);

  if (responsiveIcon) {
    return (
      <picture dir="ltr" className={`inline-flex items-center shrink-0 ${className}`.trim()}>
        <source media="(max-width: 360px)" srcSet={iconSrc} />
        <img
          src={horizontalSrc}
          alt="Spider"
          width={width}
          height={height}
          style={{ height }}
          className="w-auto max-w-none shrink-0 object-contain select-none"
        />
      </picture>
    );
  }

  return (
    <img
      src={horizontalSrc}
      alt="Spider"
      width={width}
      height={height}
      dir="ltr"
      style={{ height, width }}
      className={`shrink-0 object-contain select-none ${className}`.trim()}
    />
  );
}
