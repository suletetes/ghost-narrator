/*
 * Behavior for the Stitch reference screens. These screens are a static design
 * reference, so this file only wires the controls a reviewer expects to work:
 * theme switch, screen-to-screen buttons, dismiss, filters and dialogs.
 * Nothing here talks to a server and no state is saved except the theme choice.
 */
(function () {
  "use strict";
  var root = document.documentElement;
  var KEY = "gn-theme";

  function applyTheme(theme) {
    if (theme === "light" || theme === "dark") {
      root.setAttribute("data-theme", theme);
    } else {
      root.removeAttribute("data-theme");
    }
    var effective =
      theme || (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    document
      .querySelectorAll('[role="group"][aria-label="Theme switch"] button')
      .forEach(function (b) {
        var label = b.textContent.trim().toLowerCase();
        var on = label === effective;
        b.setAttribute("aria-pressed", String(on));
        b.classList.toggle("bg-raised", on);
        b.classList.toggle("text-on-surface", on);
        b.classList.toggle("text-tertiary", !on);
      });
  }

  var saved;
  try {
    saved = window.localStorage.getItem(KEY);
  } catch {
    saved = null;
  }
  applyTheme(saved);

  document.addEventListener("click", function (event) {
    var target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    var themeButton = target.closest('[role="group"][aria-label="Theme switch"] button');
    if (themeButton) {
      var theme = themeButton.textContent.trim().toLowerCase();
      try {
        window.localStorage.setItem(KEY, theme);
      } catch {
        /* storage can be blocked, the choice then lasts for this page only */
      }
      applyTheme(theme);
      return;
    }

    var go = target.closest("[data-go]");
    if (go) {
      window.location.href = go.getAttribute("data-go");
      return;
    }

    var dismiss = target.closest("[data-dismiss]");
    if (dismiss) {
      var panel = document.getElementById(dismiss.getAttribute("data-dismiss"));
      if (panel) panel.hidden = true;
      return;
    }

    var openDialog = target.closest("[data-open]");
    if (openDialog) {
      var dlg = document.getElementById(openDialog.getAttribute("data-open"));
      if (dlg) {
        dlg.hidden = false;
        dlg.classList.remove("hidden");
        var focusable = dlg.querySelector("button, input, select, textarea, a[href]");
        if (focusable) focusable.focus();
      }
      return;
    }

    var segment = target.closest("[data-segment] button[aria-pressed]");
    if (segment) {
      var group = segment.closest("[data-segment]");
      group.querySelectorAll("button[aria-pressed]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === segment));
        b.classList.toggle("border-accent", b === segment);
        b.classList.toggle("text-accent-text", b === segment);
        b.classList.toggle("border-hairline", b !== segment);
        b.classList.toggle("text-secondary", b !== segment);
      });
      var scope = document.querySelector(group.getAttribute("data-segment"));
      var filter = segment.getAttribute("data-filter");
      if (scope && filter) {
        scope.querySelectorAll("[data-status]").forEach(function (row) {
          row.hidden = !(
            filter === "all" || row.getAttribute("data-status").split(" ").indexOf(filter) !== -1
          );
        });
      }
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    var open = document.querySelector("[data-escape-to]");
    if (
      open &&
      !event.defaultPrevented &&
      !document.querySelector('[role="dialog"]:not([hidden]):not(.hidden)')
    ) {
      window.location.href = open.getAttribute("data-escape-to");
    }
  });
})();
