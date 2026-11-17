import { withRoute } from "../../../lib/route";
import {
  CSP_REPORT_MAX_BYTES,
  CSP_REPORT_TYPES,
  cspReportKeys,
  cspViolations,
} from "../../../lib/csp-report";
import { readBounded } from "../../../lib/http";
import { getRepository } from "../../../lib/repository";

export const dynamic = "force-dynamic";

/** Every answer is an empty 204, so the route echoes nothing and tells a caller nothing. */
function noContent(): Response {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

/**
 * Receives CSP violation reports from browsers (src/security-headers.ts, report-uri and report-to).
 * The route is public, so a report of the wrong type, over the size cap or over the rate limit is
 * dropped. An accepted report is logged as directive, page path and blocked kind only. It needs no
 * session and stores nothing but the rate counters, which expire by TTL.
 */
async function handlePOST(request: Request): Promise<Response> {
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!(CSP_REPORT_TYPES as readonly string[]).includes(type)) return noContent();
  const repo = getRepository();
  const now = new Date();
  for (const counter of cspReportKeys(request, now)) {
    if (!(await repo.claimCounter(counter.key, counter.limit))) return noContent();
  }
  const body = await readBounded(request, CSP_REPORT_MAX_BYTES);
  if (!body.ok) return noContent();
  for (const v of cspViolations(body.value)) {
    console.warn(`csp violation: directive=${v.directive} path=${v.path} blocked=${v.blocked}`);
  }
  return noContent();
}

export const POST = withRoute(handlePOST);
