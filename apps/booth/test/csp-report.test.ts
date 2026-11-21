// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRepository } from "../lib/repository/memory";
import {
  CSP_REPORT_MAX_BYTES,
  CSP_REPORTS_PER_ADDRESS_MINUTE,
  cspViolations,
} from "../lib/csp-report";

const repoHolder = vi.hoisted(() => ({ repo: null as unknown }));
vi.mock("../lib/repository", () => ({ getRepository: () => repoHolder.repo }));

import { POST as report } from "../app/api/csp-report/route";

// CSP violation reports: the route is public, so it keeps three reduced fields and drops the rest.

const LEGACY = JSON.stringify({
  "csp-report": {
    "document-uri": "https://booth.example.test/app/abc?token=secret#x",
    "effective-directive": "style-src-elem",
    "blocked-uri": "inline",
    "script-sample": "body{background:url(https://evil.test/?c=)}",
  },
});

const MODERN = JSON.stringify([
  {
    type: "csp-violation",
    body: {
      documentURL: "https://booth.example.test/about",
      effectiveDirective: "script-src-elem",
      blockedURL: "https://evil.test/x.js?session=abc",
      sample: "alert(1)",
    },
  },
  { type: "deprecation", body: { id: "x" } },
]);

function post(body: string, type = "application/csp-report", address = "203.0.113.5") {
  return report(
    new Request("http://localhost/api/csp-report", {
      method: "POST",
      headers: { "content-type": type, "x-vercel-forwarded-for": address },
      body,
    }),
  );
}

// The address bucket in these tests comes from x-vercel-forwarded-for, trusted only on Vercel.
beforeEach(() => vi.stubEnv("VERCEL", "1"));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("cspViolations", () => {
  it("reads the report-uri format and keeps only directive, path and blocked kind", () => {
    expect(cspViolations(LEGACY)).toEqual([
      { directive: "style-src-elem", path: "/app/abc", blocked: "inline" },
    ]);
  });

  it("reads the report-to format, skips other report types, and hides blocked URLs", () => {
    expect(cspViolations(MODERN)).toEqual([
      { directive: "script-src-elem", path: "/about", blocked: "external" },
    ]);
  });

  it("gives no summary for text that is not a report, and replaces odd fields", () => {
    expect(cspViolations("not json")).toEqual([]);
    expect(cspViolations("{}")).toEqual([]);
    expect(
      cspViolations(
        JSON.stringify({
          "csp-report": { "effective-directive": "x; drop table", "document-uri": "nope" },
        }),
      ),
    ).toEqual([{ directive: "unknown", path: "unknown", blocked: "unknown" }]);
  });
});

describe("POST /api/csp-report", () => {
  it("logs the reduced summary, never the sample, query or blocked URL, and answers 204", async () => {
    repoHolder.repo = new MemoryRepository();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const res = await post(LEGACY);
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(warn).toHaveBeenCalledWith(
      "csp violation: directive=style-src-elem path=/app/abc blocked=inline",
    );
    const logged = warn.mock.calls.flat().join(" ");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("evil.test");

    warn.mockClear();
    await post(MODERN, "application/reports+json");
    expect(warn.mock.calls.flat().join(" ")).not.toContain("session=abc");
  });

  it("drops a report of another content type or over the size cap", async () => {
    repoHolder.repo = new MemoryRepository();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect((await post(LEGACY, "text/plain")).status).toBe(204);
    const big = JSON.stringify({ "csp-report": { pad: "a".repeat(CSP_REPORT_MAX_BYTES) } });
    expect((await post(big)).status).toBe(204);
    expect(warn).not.toHaveBeenCalled();
  });

  it("stops logging an address after the per-minute limit, and still answers 204", async () => {
    repoHolder.repo = new MemoryRepository();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    for (let i = 0; i < CSP_REPORTS_PER_ADDRESS_MINUTE + 5; i++) {
      expect((await post(LEGACY)).status).toBe(204);
    }
    expect(warn).toHaveBeenCalledTimes(CSP_REPORTS_PER_ADDRESS_MINUTE);
    await post(LEGACY, "application/csp-report", "198.51.100.9");
    expect(warn).toHaveBeenCalledTimes(CSP_REPORTS_PER_ADDRESS_MINUTE + 1);
  });
});
