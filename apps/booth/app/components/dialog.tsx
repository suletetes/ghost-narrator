"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { FOCUSABLE_SELECTOR, trapTarget } from "../../src/focus-trap";

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Element to focus first. Defaults to the first focusable element in the dialog. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Wider panel for list-style dialogs such as the command menu. */
  wide?: boolean;
  /** Hide the visible title but keep it for assistive technology. */
  hideTitle?: boolean;
}

/**
 * Modal dialog. Moves focus in on open, keeps Tab inside, closes on Escape or a backdrop
 * click, locks page scroll, and returns focus to the element that opened it.
 */
export function Dialog({ title, onClose, children, initialFocus, wide, hideTitle }: DialogProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const found = panel.current;
    if (!found) return;
    const node: HTMLElement = found;
    const items = () => Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    (initialFocus?.current ?? items()[0] ?? node).focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const list = items();
      const target = trapTarget(
        list.length,
        list.indexOf(document.activeElement as HTMLElement),
        e.shiftKey,
      );
      if (target === null) return;
      e.preventDefault();
      (list[target] ?? node).focus();
    }
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      if (opener && document.contains(opener)) opener.focus();
    };
    // Focus handling runs once per open. initialFocus is a stable ref.
  }, []);

  return (
    <div
      className="gn-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        className="gn-dialog"
        style={wide ? { maxWidth: "640px" } : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <h2
          id={titleId}
          className={hideTitle ? "gn-visually-hidden" : "gn-headline"}
          style={hideTitle ? undefined : { margin: "0 0 var(--gn-space-3)" }}
        >
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
