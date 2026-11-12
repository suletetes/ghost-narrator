import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without types
import * as contrast from "./check-contrast.mjs";

const css = readFileSync("ghost-narrator-ui/tokens.css", "utf8");

describe("contrast math", () => {
  it("returns 21 for black on white and 1 for identical colors", () => {
    expect(contrast.contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast.contrastRatio("#777777", "#777777")).toBeCloseTo(1, 5);
  });

  it("matches a known WCAG value for #767676 on white (4.54)", () => {
    expect(contrast.contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });

  it("is symmetric", () => {
    expect(contrast.contrastRatio("#e0a458", "#121110")).toBeCloseTo(
      contrast.contrastRatio("#121110", "#e0a458"),
      10,
    );
  });

  it("truncates instead of rounding up", () => {
    expect(contrast.fmt(4.49)).toBe("4.4");
    expect(contrast.fmt(4.5)).toBe("4.5");
  });

  it("rejects colors that are not opaque 6-digit hex", () => {
    expect(() => contrast.hexToRgb("rgb(1 2 3 / 0.5)")).toThrow();
    expect(() => contrast.hexToRgb("#fff")).toThrow();
  });
});

describe("tokens.css contrast", () => {
  const result = contrast.run(css);

  it("has no structural problems", () => {
    expect(result.problems).toEqual([]);
  });

  it("passes every declared pair in both themes", () => {
    const failing = result.failures.map(
      (r: { fg: string; bg: string; dark: number; light: number; min: number }) =>
        `${r.fg} on ${r.bg}: dark ${contrast.fmt(r.dark)}, light ${contrast.fmt(r.light)}, need ${r.min}`,
    );
    expect(failing).toEqual([]);
  });

  it("checks text at 4.5 and boundaries, focus and graphics at 3", () => {
    for (const r of result.rows) {
      if (r.kind === "text") expect(r.min).toBe(4.5);
      else expect(r.min).toBe(3);
    }
  });

  it("covers the focus ring on every surface", () => {
    const bgs = result.rows
      .filter((r: { fg: string }) => r.fg === "focus-color")
      .map((r: { bg: string }) => r.bg);
    expect(bgs).toEqual(["surface-0", "surface-1", "surface-2", "surface-3", "surface-4"]);
  });

  it("checks meaning colors, accent text and the strong border on surfaces 3 and 4", () => {
    const has = (fg: string, bg: string) =>
      result.rows.some((r: { fg: string; bg: string }) => r.fg === fg && r.bg === bg);
    for (const fg of ["success", "danger", "info", "extended", "accent-text"]) {
      expect(has(fg, "surface-3"), `${fg} on surface-3`).toBe(true);
      expect(has(fg, "surface-4"), `${fg} on surface-4`).toBe(true);
    }
    expect(has("border-strong", "surface-4")).toBe(true);
  });

  it("keeps the light block and the prefers-color-scheme block identical", () => {
    expect(result.themes.raw.lightMedia).toEqual(result.themes.raw.light);
  });

  it("declares the light theme for every color the dark theme declares", () => {
    const hex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
    const colorKeys = Object.keys(result.themes.raw.dark).filter((k) =>
      hex(result.themes.raw.dark[k]),
    );
    for (const k of colorKeys) expect(result.themes.raw.light, k).toHaveProperty(k);
  });
});

describe("contrast gate catches regressions", () => {
  it("fails when the secondary text is darkened onto the page", () => {
    const bad = css.replace("--gn-text-secondary: #b5ad9d;", "--gn-text-secondary: #4a463f;");
    expect(contrast.run(bad).failures.length).toBeGreaterThan(0);
  });

  it("fails when the focus ring is made too faint in the light theme", () => {
    const bad = css.replaceAll("--gn-focus-color: #7d5209;", "--gn-focus-color: #e8dcc0;");
    const fg = contrast.run(bad).failures.map((r: { fg: string }) => r.fg);
    expect(fg).toContain("focus-color");
  });

  it("reports a color token that is in no pair", () => {
    const bad = css.replace(
      "--gn-lane-pause: #e0a458;\n\n  color-scheme: dark;",
      "--gn-lane-pause: #e0a458;\n  --gn-new-color: #123456;\n\n  color-scheme: dark;",
    );
    expect(contrast.run(bad).problems.join("\n")).toContain("--gn-new-color");
  });

  it("reports drift between the light block and the media block", () => {
    const first = css.indexOf("--gn-surface-0: #fbf8f1;");
    const second = css.indexOf("--gn-surface-0: #fbf8f1;", first + 1);
    const bad = css.slice(0, second) + "--gn-surface-0: #fcf9f2;" + css.slice(second + 24);
    expect(contrast.run(bad).problems.join("\n")).toContain("surface-0");
  });
});

describe("tokens.css rules", () => {
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, "");

  it("uses no shadows, gradients, blur or glow", () => {
    expect(noComments).not.toMatch(
      /box-shadow|text-shadow|drop-shadow|gradient|backdrop-filter|blur\(/,
    );
  });

  it("caps radius at 6px", () => {
    const radii = [...noComments.matchAll(/--gn-radius-[a-z]+:\s*(\d+)px/g)].map((m) =>
      Number(m[1]),
    );
    expect(radii.length).toBeGreaterThan(0);
    expect(Math.max(...radii)).toBeLessThanOrEqual(6);
  });

  it("keeps spacing on the 4px grid", () => {
    const spaces = [...noComments.matchAll(/--gn-space-\d+:\s*([\d.]+)rem/g)].map(
      (m) => Number(m[1]) * 16,
    );
    expect(spaces.length).toBeGreaterThan(0);
    for (const px of spaces) expect(px % 4, `${px}px`).toBe(0);
  });

  it("zeroes every duration token under prefers-reduced-motion", () => {
    const durations = [...noComments.matchAll(/--gn-duration-([a-z]+):/g)].map((m) => m[1]);
    const media = noComments.slice(noComments.indexOf("@media (prefers-reduced-motion: reduce)"));
    const block = media.slice(0, media.indexOf("*,"));
    for (const d of new Set(durations)) {
      expect(block, `--gn-duration-${d}`).toMatch(new RegExp(`--gn-duration-${d}:\\s*0ms`));
    }
  });

  it("orders the z-index scale strictly ascending", () => {
    const z = [...noComments.matchAll(/--gn-z-([a-z]+):\s*(\d+)/g)].map((m) => Number(m[2]));
    expect(z.length).toBeGreaterThanOrEqual(8);
    for (let i = 1; i < z.length; i++) expect(z[i]).toBeGreaterThan(z[i - 1] as number);
  });

  it("defines focus ring tokens and a forced-colors fallback", () => {
    expect(noComments).toMatch(/--gn-focus-width/);
    expect(noComments).toMatch(/--gn-focus-offset/);
    expect(noComments).toMatch(/--gn-focus-color/);
    expect(noComments).toMatch(/forced-colors: active/);
  });

  it("places the forced-colors focus rule after the base focus rule (GAP-047)", () => {
    const base = noComments.indexOf(":focus-visible {\n  outline: var(--gn-focus-width)");
    const forced = noComments.indexOf("@media (forced-colors: active)");
    expect(base).toBeGreaterThan(-1);
    expect(forced).toBeGreaterThan(base);
  });

  it("uses the three font families of the identity", () => {
    expect(noComments).toMatch(/--gn-font-display:\s*"Newsreader"/);
    expect(noComments).toMatch(/--gn-font-sans:\s*"IBM Plex Sans"/);
    expect(noComments).toMatch(/--gn-font-mono:\s*"IBM Plex Mono"/);
  });
});

describe("DESIGN.md", () => {
  const design = readFileSync("ghost-narrator-ui/DESIGN.md", "utf8");

  it("embeds exactly the table the script generates", () => {
    const m = design.match(/<!-- contrast:start -->\n([\s\S]*?)\n<!-- contrast:end -->/);
    expect(m, "contrast markers").not.toBeNull();
    const expected = contrast.toMarkdown(contrast.run(css).rows);
    expect((m as RegExpMatchArray)[1]).toBe(expected);
  });

  it("lists every color token value of both themes", () => {
    const { raw } = contrast.run(css).themes;
    for (const theme of ["dark", "light"] as const) {
      for (const [name, value] of Object.entries(raw[theme] as Record<string, string>)) {
        if (!/^#[0-9a-f]{6}$/i.test(value)) continue;
        expect(design, `--gn-${name} ${theme} ${value}`).toContain(value);
      }
    }
  });

  it("no longer describes the retired identity", () => {
    expect(design).not.toMatch(/lime|Inter\b|JetBrains|Gothic/);
  });
});
