import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const prompt = readFileSync("ghost-narrator-ui/STITCH_PROMPT.md", "utf8");
const tokens = readFileSync("ghost-narrator-ui/tokens.css", "utf8");
const uiMd = readFileSync("ghost-narrator-ui/ui.md", "utf8");

const EM_DASH = "\u2014";
const EN_DASH = "\u2013";
const EMOJI = /\p{Extended_Pictographic}/u;
const HEX = /#[0-9a-fA-F]{6}\b/g;

/** Fenced code blocks in document order, with the heading that precedes each. */
function fencedBlocks(text: string): { heading: string; body: string }[] {
  const out: { heading: string; body: string }[] = [];
  let heading = "";
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (/^#{2,4} /.test(line)) heading = line.replace(/^#+ /, "");
    if (line.startsWith("```")) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? "").startsWith("```")) {
        body.push(lines[i] ?? "");
        i++;
      }
      out.push({ heading, body: body.join("\n") });
    }
  }
  return out;
}

const blocks = fencedBlocks(prompt);
const screens = blocks.filter((b) => /^S\d{2} /.test(b.heading));
const master = blocks.find(
  (b) => b.heading === "2. Master prompt" || b.heading === "Master prompt",
);

function tokenSection(css: string, selector: string): Map<string, string> {
  const start = css.indexOf(selector);
  expect(start).toBeGreaterThan(-1);
  const end = css.indexOf("}", start);
  const map = new Map<string, string>();
  for (const m of css.slice(start, end).matchAll(/(--gn-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    map.set(m[1] as string, (m[2] as string).toLowerCase());
  }
  return map;
}

const dark = tokenSection(tokens, ':root[data-theme="dark"]');
const light = tokenSection(tokens, ':root[data-theme="light"]');
const cssHexes = new Set([...tokens.matchAll(HEX)].map((m) => m[0].toLowerCase()));

describe("STITCH_PROMPT.md structure", () => {
  it("has one master prompt block", () => {
    expect(master).toBeDefined();
    expect(master?.body.length).toBeGreaterThan(2000);
  });

  it("has exactly 15 screen prompts S01 to S15 in order", () => {
    const ids = screens.map((s) => s.heading.slice(0, 3));
    expect(ids).toEqual(Array.from({ length: 15 }, (_, i) => `S${String(i + 1).padStart(2, "0")}`));
  });

  it("maps every screen to a route and component in the mapping table", () => {
    const table = prompt.slice(prompt.indexOf("## 6. Mapping"));
    for (let i = 1; i <= 15; i++) {
      expect(table).toContain(`| S${String(i).padStart(2, "0")} |`);
    }
    expect(table).toContain("Planned");
  });
});

describe("prompt text rules", () => {
  it("has no em dash, en dash or emoji in any fenced block", () => {
    for (const b of blocks) {
      expect(b.body.includes(EM_DASH), b.heading).toBe(false);
      expect(b.body.includes(EN_DASH), b.heading).toBe(false);
      expect(EMOJI.test(b.body), b.heading).toBe(false);
    }
  });

  it("has no em dash, en dash or emoji anywhere in the file", () => {
    expect(prompt.includes(EM_DASH)).toBe(false);
    expect(prompt.includes(EN_DASH)).toBe(false);
    expect(EMOJI.test(prompt)).toBe(false);
  });

  it("tells Stitch to avoid dashes and emoji in the master prompt", () => {
    expect(master?.body).toMatch(/Em dashes and en dashes/);
    expect(master?.body).toMatch(/No emoji/);
  });

  it("states the no-dash and no-emoji rule in every screen prompt", () => {
    for (const s of screens) {
      expect(s.body, s.heading).toMatch(/No em dashes, no en dashes, no emoji/);
    }
  });
});

describe("tokens in the prompts match tokens.css", () => {
  it("uses only hex values that exist in tokens.css", () => {
    const unknown = [...prompt.matchAll(HEX)]
      .map((m) => m[0].toLowerCase())
      .filter((h) => !cssHexes.has(h));
    expect(unknown).toEqual([]);
  });

  it("repeats the dark accent, light accent and font names in every screen prompt", () => {
    const accent = dark.get("--gn-accent");
    const lightAccent = light.get("--gn-accent");
    expect(accent).toBe("#e0a458");
    for (const s of screens) {
      const body = s.body.toLowerCase();
      expect(body, s.heading).toContain(accent);
      expect(body, s.heading).toContain(lightAccent);
      expect(s.body, s.heading).toContain("IBM Plex Sans");
      expect(s.body, s.heading).toContain("IBM Plex Mono");
    }
    expect(master?.body).toContain("Newsreader");
    expect(master?.body).toContain("IBM Plex Sans");
    expect(master?.body).toContain("IBM Plex Mono");
  });

  it("master color table agrees with the dark and light blocks", () => {
    const expected: [string, string][] = [
      ["Page background", "--gn-surface-0"],
      ["Panel", "--gn-surface-2"],
      ["Raised surface", "--gn-surface-3"],
      ["Dialog and menu surface", "--gn-surface-4"],
      ["Hairline border", "--gn-border"],
      ["Strong border (inputs, boundaries)", "--gn-border-strong"],
      ["Primary text", "--gn-text-primary"],
      ["Secondary text", "--gn-text-secondary"],
      ["Tertiary text", "--gn-text-tertiary"],
      ["Accent (primary button, focus ring, playhead)", "--gn-accent"],
      ["Text on accent", "--gn-on-accent"],
      ["Approved and fits", "--gn-success"],
      ["Rejected, error, unplaced", "--gn-danger"],
      ["Information and speech lane", "--gn-info"],
    ];
    // Panel in the prompt is surface-2 in dark and surface-2 in light.
    const rows = new Map<string, [string, string]>();
    for (const line of (master?.body ?? "").split("\n")) {
      const cells = line.split("|").map((c) => c.trim());
      if (cells.length >= 4 && /^#[0-9a-f]{6}$/i.test(cells[2] ?? "")) {
        rows.set(cells[1] as string, [
          (cells[2] as string).toLowerCase(),
          (cells[3] as string).toLowerCase(),
        ]);
      }
    }
    for (const [label, token] of expected) {
      const row = rows.get(label);
      expect(row, label).toBeDefined();
      expect(row?.[0], `${label} dark`).toBe(dark.get(token));
      expect(row?.[1], `${label} light`).toBe(light.get(token));
    }
  });

  it("status tints in the master prompt match tokens.css", () => {
    const tints: [string, string][] = [
      ["approved", "--gn-success-bg"],
      ["rejected", "--gn-danger-bg"],
      ["info", "--gn-info-bg"],
      ["extended", "--gn-extended-bg"],
    ];
    for (const [word, token] of tints) {
      const m = new RegExp(`${word} (#[0-9a-f]{6}) \\(light (#[0-9a-f]{6})\\)`, "i").exec(
        master?.body ?? "",
      );
      expect(m, word).not.toBeNull();
      expect((m?.[1] ?? "").toLowerCase()).toBe(dark.get(token));
      expect((m?.[2] ?? "").toLowerCase()).toBe(light.get(token));
    }
  });
});

describe("keyboard map matches ui.md section 16", () => {
  const start = uiMd.indexOf("## 16. Keyboard map");
  const end = uiMd.indexOf("## 17.");
  const section = uiMd.slice(start, end);
  const rows = section
    .split("\n")
    .filter((l) => l.startsWith("|") && !l.startsWith("|---") && !l.startsWith("| Key |"))
    .map((l) => l.split("|").map((c) => c.trim().replaceAll("`", "")))
    .map((c) => ({ key: c[1] as string, action: c[3] as string }));

  it("finds the rows in ui.md", () => {
    expect(rows.length).toBeGreaterThanOrEqual(19);
  });

  it("lists every key and action in S05", () => {
    const s05 = screens.find((s) => s.heading.startsWith("S05"));
    expect(s05).toBeDefined();
    const body = (s05?.body ?? "").replaceAll("`", "");
    for (const r of rows) {
      expect(body, `${r.key} | ${r.action}`).toContain(`| ${r.key} | ${r.action} |`);
    }
  });

  it("does not list a key in S05 that ui.md lacks", () => {
    const s05 = screens.find((s) => s.heading.startsWith("S05"));
    const mapStart = (s05?.body ?? "").indexOf("| Key | Action |");
    const table = (s05?.body ?? "")
      .slice(mapStart)
      .split("\n")
      .filter((l) => l.startsWith("|") && !l.startsWith("|---") && !l.startsWith("| Key |"))
      .map((l) => l.split("|").map((c) => c.trim()));
    const known = new Set(rows.map((r) => r.key));
    for (const c of table) expect(known.has(c[1] as string), c[1]).toBe(true);
  });
});
