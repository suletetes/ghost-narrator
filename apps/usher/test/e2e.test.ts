import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { main } from "../src/cli.ts";

// REQ-USH-001, REQ-USH-004, REQ-USH-009. AC-USH-6, AC-USH-8, AC-USH-12.

const FIXTURES = fileURLToPath(new URL("./fixtures", import.meta.url));
const ROOT = fileURLToPath(new URL("../../..", import.meta.url));

function hashDirectory(dir: string): Record<string, string> {
  const hashes: Record<string, string> = {};
  for (const name of readdirSync(dir).sort()) {
    hashes[name] = createHash("sha256")
      .update(readFileSync(`${dir}/${name}`))
      .digest("hex");
  }
  return hashes;
}

function runJson(paths: string[]): {
  code: number;
  findings: { file: string; rule: string; severity: string; line: number; column: number }[];
} {
  let stdout = "";
  const code = main(["lint", ...paths, "--json"], ROOT, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: () => {},
  });
  return { code, findings: JSON.parse(stdout) };
}

describe("usher lint on the fixtures (UC-T05)", () => {
  it("reports each expected finding and exits 1 because of the failing videos", () => {
    const { code, findings } = runJson([FIXTURES]);
    expect(code).toBe(1);

    const summary = findings
      .map((f) => `${f.file.split("/").pop()}:${f.severity}:${f.rule}`)
      .sort();
    expect(summary).toEqual(
      [
        "Player.tsx:error:video-description-track",
        "Player.tsx:info:video-description-track",
        "alt.html:note:video-description-track",
        "broken.tsx:info:parse-error",
        "fail.html:error:video-description-track",
        "fail.html:error:video-description-track",
      ].sort(),
    );
  });

  it("gives no finding for a video with a track or a suppression comment", () => {
    const { findings } = runJson([FIXTURES]);
    const names = findings.map((f) => f.file.split("/").pop());
    expect(names).not.toContain("pass.html");
    expect(names).not.toContain("suppressed.html");
  });

  it("exits 0 when only passing and suppressed fixtures are linted", () => {
    const { code, findings } = runJson([
      "apps/usher/test/fixtures/pass.html",
      "apps/usher/test/fixtures/suppressed.html",
    ]);
    expect(code).toBe(0);
    expect(findings).toEqual([]);
  });
});

describe("the lint never writes to a scanned file (AC-USH-8)", () => {
  it("leaves every fixture byte-for-byte unchanged after a run", () => {
    const before = hashDirectory(FIXTURES);
    runJson([FIXTURES]);
    const after = hashDirectory(FIXTURES);
    expect(Object.keys(before).length).toBeGreaterThan(0);
    expect(after).toEqual(before);
  });
});
