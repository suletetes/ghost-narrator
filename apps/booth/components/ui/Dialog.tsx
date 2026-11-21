"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { FOCUSABLE_SELECTOR, trapTarget } from "../../src/focus-trap";

export interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Element to focus first. Defaults to the first focusable element in the dialog. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Hide the visible title but keep it for assistive technology. */
  hideTitle?: boolean;
  /** Wider panel for list-style dialogs such as the command menu. */
  wide?: boolean;
}

/**
 * Modal dialog (REQ-A11Y-014). Focus moves in on open, Tab stays inside the panel, Escape and a
 * backdrop click close it, page scroll is locked while it is open, and focus returns to the
 * element that opened it.
 */
export function Dialog({ title, onClose, children, initialFocus, hideTitle, wide }: DialogProps) {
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

    // The panel is a sibling of the rest of the page, so hiding the panel alone would leave the
    // background reachable by Tab and readable by screen readers. Take the siblings out of the
    // accessibility tree and the focus order until the dialog closes.
    const backdrop = node.parentElement;
    const host = backdrop?.parentElement ?? null;
    const siblings = host
      ? Array.from(host.children).filter(
          (child): child is HTMLElement => child !== backdrop && child instanceof HTMLElement,
        )
      : [];
    const previous = siblings.map((el) => ({
      el,
      inert: el.getAttribute("inert"),
      ariaHidden: el.getAttribute("aria-hidden"),
    }));
    for (const { el } of previous) {
      el.setAttribute("inert", "");
      el.setAttribute("aria-hidden", "true");
    }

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
      for (const { el, inert, ariaHidden } of previous) {
        if (inert === null) el.removeAttribute("inert");
        else el.setAttribute("inert", inert);
        if (ariaHidden === null) el.removeAttribute("aria-hidden");
        else el.setAttribute("aria-hidden", ariaHidden);
      }
      if (opener && document.contains(opener)) opener.focus();
    };
    // Runs once per open. initialFocus is a stable ref and onClose is read through closeRef.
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
