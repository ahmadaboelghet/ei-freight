/**
 * @file src/hooks/useBodyScrollLock.ts
 * @description Reference-counted body scroll lock + Escape key handler for modals/drawers.
 *              Prevents mobile background scroll bleed and safely supports nested dialogs.
 */

import { useEffect } from "react";

let activeLockCount = 0;
let savedOverflow = "";
let savedOverscroll = "";

export function useBodyScrollLock(locked: boolean, onEscape?: () => void): void {
  useEffect(() => {
    if (!locked) return;

    if (activeLockCount === 0) {
      savedOverflow = document.body.style.overflow;
      savedOverscroll = document.documentElement.style.overscrollBehavior;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overscrollBehavior = "none";
      document.body.classList.add("spider-modal-open");
    }
    activeLockCount += 1;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onEscape) {
        onEscape();
      }
    };
    if (onEscape) {
      window.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      if (onEscape) {
        window.removeEventListener("keydown", handleKeyDown);
      }
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        document.body.style.overflow = savedOverflow;
        document.documentElement.style.overscrollBehavior = savedOverscroll;
        document.body.classList.remove("spider-modal-open");
      }
    };
  }, [locked, onEscape]);
}
