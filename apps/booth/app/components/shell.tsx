"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TOAST_EVENT } from "../../src/announce";
import { listIndex } from "../../src/focus-trap";
import { filterRoutes, isPaletteShortcut } from "../../src/palette";
import { ROUTES } from "../../src/routes";
import { loadSettings } from "../../src/settings";
import { browserStore } from "../../src/storage";
import { Dialog } from "./dialog";

export function applyDocumentSettings(theme: string, reducedMotion: boolean) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-motion", reducedMotion ? "reduced" : "full");
}

function CommandMenu({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement | null>(null);
  const results = filterRoutes(query);
  const active = Math.min(index, results.length - 1);

  function go(path: string) {
    onClose();
    router.push(path);
  }

  return (
    <Dialog title="Command menu" onClose={onClose} initialFocus={input} wide hideTitle>
      <label className="gn-label" htmlFor="gn-cmd-input">
        Go to a screen
      </label>
      <input
        id="gn-cmd-input"
        ref={input}
        className="gn-input"
        role="combobox"
        aria-expanded="true"
        aria-controls="gn-cmd-list"
        aria-activedescendant={results[active] ? `gn-cmd-${active}` : undefined}
        autoComplete="off"
        placeholder="Type a screen name, path or S-number"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setIndex(0);
        }}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
            e.preventDefault();
            setIndex(listIndex(e.key, active, results.length));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            go(results[active].path);
          }
        }}
      />
      <ul id="gn-cmd-list" role="listbox" aria-label="Screens" className="gn-cmd-list">
        {results.map((r, i) => (
          <li
            key={r.path}
            id={`gn-cmd-${i}`}
            role="option"
            aria-selected={i === active}
            className="gn-cmd-item"
            data-active={i === active}
            onMouseEnter={() => setIndex(i)}
            onClick={() => go(r.path)}
          >
            <span>
              <strong>{r.label}</strong>
              <span className="gn-hint"> {r.hint}</span>
            </span>
            <span className="gn-mono gn-cmd-meta">{r.path}</span>
          </li>
        ))}
      </ul>
      {results.length === 0 && (
        <p className="gn-hint" role="status">
          No screen matches &ldquo;{query}&rdquo;. Clear the search to see all {ROUTES.length}.
        </p>
      )}
      <p className="gn-hint">
        <span className="gn-kbd">Up</span> <span className="gn-kbd">Down</span> to move,{" "}
        <span className="gn-kbd">Enter</span> to open, <span className="gn-kbd">Esc</span> to close.
      </p>
    </Dialog>
  );
}

function ToastHost() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function onToast(e: Event) {
      setMessage((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(""), 5000);
    }
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      clearTimeout(timer);
    };
  }, []);
  if (!message) return null;
  return (
    <div className="gn-toast">
      <span>{message}</span>
      <button
        type="button"
        className="gn-button gn-button--ghost gn-button--sm"
        onClick={() => setMessage("")}
      >
        Dismiss
      </button>
    </div>
  );
}

function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    setOffline(!navigator.onLine);
    const off = () => setOffline(true);
    const on = () => setOffline(false);
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
  }, []);
  if (!offline) return null;
  return (
    <div className="gn-offline" role="status">
      <strong>You are offline.</strong> Work in this tab is kept. Nothing is queued. Reconnect, then
      repeat the action.
    </div>
  );
}

/** Header navigation, command menu, saved-settings boot and toasts. */
export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const s = loadSettings(browserStore());
    applyDocumentSettings(s.theme, s.reducedMotion);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (isPaletteShortcut(e)) {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const navRoutes = ROUTES.filter((r) => r.nav);
  const isCurrent = (path: string) =>
    path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);

  return (
    <>
      <header className="gn-header">
        <div className="gn-header-left">
          <a href="/" className="gn-brand-group">
            <span className="gn-brand">Ghost Narrator</span>
            <span className="gn-tag">Pre-alpha</span>
          </a>
          <nav
            id="gn-primary-nav"
            aria-label="Primary"
            className="gn-nav"
            data-open={menuOpen}
            onClick={() => setMenuOpen(false)}
          >
            {navRoutes.map((r) => (
              <a key={r.path} href={r.path} aria-current={isCurrent(r.path) ? "page" : undefined}>
                {r.label}
              </a>
            ))}
          </nav>
        </div>
        <div className="gn-header-right">
          <a href="/studio/listen" className="gn-button gn-button--ghost gn-button--sm gn-hide-sm">
            Listen
          </a>
          <button
            type="button"
            className="gn-button gn-button--ghost gn-button--sm"
            aria-haspopup="dialog"
            onClick={() => setPaletteOpen(true)}
          >
            <span>Go to</span>
            <span className="gn-kbd gn-hide-sm">Ctrl K</span>
          </button>
          <button
            type="button"
            className="gn-button gn-button--sm gn-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="gn-primary-nav"
            onClick={() => setMenuOpen((o) => !o)}
          >
            Menu
          </button>
        </div>
      </header>
      <OfflineBanner />
      {paletteOpen && <CommandMenu onClose={() => setPaletteOpen(false)} />}
      <ToastHost />
    </>
  );
}
