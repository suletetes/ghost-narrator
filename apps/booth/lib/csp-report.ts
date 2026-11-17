import { clientAddress } from "./invite";

/**
 * CSP violation reports (audit follow-up). Browsers send them to a public route, so the content is
 * untrusted. Only three fields are kept, each reduced to a short safe form: the directive, the path
 * of the page, and the kind of thing that was blocked. Nothing is stored. The summary is logged so
 * the owner can see in the Vercel logs which styles or scripts real browsers refuse.
 */

/** Largest report body read, in bytes. A real report is well under 2 KB. */
export const CSP_REPORT_MAX_BYTES = 8 * 1024;

/** Reports accepted per client address per minute, and from all clients per minute. */
export const CSP_REPORTS_PER_ADDRESS_MINUTE = 20;
export const CSP_REPORTS_PER_MINUTE = 300;

/** Content types browsers send: report-uri uses the first, report-to the second. */
export const CSP_REPORT_TYPES = ["application/csp-report", "application/reports+json"] as const;

export interface CspViolationSummary {
  directive: string;
  path: string;
  blocked: "inline" | "eval" | "external" | "unknown";
}

const DIRECTIVE = /^[a-z-]{1,40}$/;

function directiveOf(value: unknown): string {
  return typeof value === "string" && DIRECTIVE.test(value) ? value : "unknown";
}

/** The page path only: no query, no fragment, no host, at most 200 safe characters. */
function pathOf(value: unknown): string {
  if (typeof value !== "string") return "unknown";
  try {
    const path = new URL(value).pathname;
    return path.slice(0, 200).replace(/[^A-Za-z0-9/._~%-]/g, "_");
  } catch {
    return "unknown";
  }
}

/** What was blocked, without its URL, so no third-party address or token reaches the log. */
function blockedOf(value: unknown): CspViolationSummary["blocked"] {
  if (value === "inline") return "inline";
  if (value === "eval") return "eval";
  if (typeof value === "string" && /^https?:/.test(value)) return "external";
  return "unknown";
}

function summaryOf(body: Record<string, unknown>): CspViolationSummary {
  return {
    directive: directiveOf(body["effective-directive"] ?? body.effectiveDirective),
    path: pathOf(body["document-uri"] ?? body.documentURL),
    blocked: blockedOf(body["blocked-uri"] ?? body.blockedURL),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Reads both report formats: `{"csp-report": {...}}` from report-uri, and a list of
 * `{type: "csp-violation", body: {...}}` from report-to. Anything else gives no summaries. At most
 * ten summaries per request.
 */
export function cspViolations(text: string): CspViolationSummary[] {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return [];
  }
  if (isRecord(json) && isRecord(json["csp-report"])) return [summaryOf(json["csp-report"])];
  if (!Array.isArray(json)) return [];
  return json
    .filter((r): r is Record<string, unknown> => isRecord(r) && r.type === "csp-violation")
    .filter((r) => isRecord(r.body))
    .slice(0, 10)
    .map((r) => summaryOf(r.body as Record<string, unknown>));
}

/** The counters one report takes, checked in order. */
export function cspReportKeys(request: Request, now: Date): Array<{ key: string; limit: number }> {
  const minute = now.toISOString().slice(0, 16);
  return [
    {
      key: `CSPREPORT#addr#${clientAddress(request)}#${minute}`,
      limit: CSP_REPORTS_PER_ADDRESS_MINUTE,
    },
    { key: `CSPREPORT#all#${minute}`, limit: CSP_REPORTS_PER_MINUTE },
  ];
}
