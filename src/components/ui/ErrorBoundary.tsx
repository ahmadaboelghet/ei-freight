/**
 * @file src/components/ui/ErrorBoundary.tsx
 * @description Production-grade React ErrorBoundary handling lazy-chunk network errors
 *              and unexpected runtime crashes with one-click recovery (EN + AR).
 */

import React, { Component, ErrorInfo, ReactNode } from "react";
import { captureSentryException } from "../../config/sentry";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Unexpected application error",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
    void captureSentryException(error, { componentStack: info.componentStack });
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const isAr =
      typeof document !== "undefined" && document.documentElement.dir === "rtl";

    return (
      <div
        dir={isAr ? "rtl" : "ltr"}
        className="min-h-[100dvh] w-full flex items-center justify-center p-5 bg-[#061529] text-white"
      >
        <div className="w-full max-w-[440px] rounded-[20px] bg-white/10 border border-white/20 p-6 sm:p-7 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#f1a037]/20 border border-[#f1a037]/50 flex items-center justify-center text-[#f1a037] text-xl font-black">
            !
          </div>
          <h2 className="text-[19px] font-bold">
            {isAr ? "حدث خطأ غير متوقع" : "Something went wrong"}
          </h2>
          <p className="text-[13px] text-[#c9d6e8] leading-relaxed">
            {isAr
              ? "تعذّر تحميل هذه الصفحة (قد يكون هناك تحديث جديد للمنصة أو انقطاع مؤقت في الاتصال)."
              : "This view could not be loaded (a fresh deployment or brief network drop may have occurred)."}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="w-full h-[42px] rounded-[10px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[14px] font-bold transition-colors cursor-pointer"
          >
            {isAr ? "إعادة تحميل الصفحة" : "Reload application"}
          </button>
        </div>
      </div>
    );
  }
}
