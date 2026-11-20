import { withRoute } from "../../../../../lib/route";
import { exportProject, exportRequestKeys } from "../../../../../lib/export";
import { mixerFromEnv } from "../../../../../lib/export";
import { openRoute, refuseOverCounters, refuseOverWriteLimit } from "../../../../../lib/api";
import { dailyCapFrom } from "../../../../../lib/gate";
import { failureResponse, errorResponse, parseBody } from "../../../../../lib/http";
import { exportSchema } from "../../../../../lib/project-schemas";
import { PROJECT_ID_PATTERN } from "../../../../../lib/projects";

export const dynamic = "force-dynamic";
// This route may wait on a synchronous worker call. 300 s is the Vercel Hobby maximum; the call
// itself stops at WORKER_CALL_TIMEOUT_MS (lib/worker.ts), so a coded error comes back first.
export const maxDuration = 300;

/** Builds the WebVTT and sidecar, with an optional audio mix. A visitor may export without the mix. */
async function handlePOST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, storage, now, finish } = ctx.value;
  if (!PROJECT_ID_PATTERN.test(id)) {
    return finish(errorResponse("E_NOT_FOUND", "Project not found.", correlationId));
  }
  const body = await parseBody(exportSchema, request, 1024);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  // Validate first so a malformed body does not burn a slot (BUG-010). A caller can drop the cookie
  // and become a new session on every POST, so bound anonymous storage writes by address and in total
  // as the invite and CSP report routes do (F14). Describers are also counted, generously.
  const limited = await refuseOverWriteLimit(repo, session, now, correlationId);
  if (limited) return finish(limited);
  const overCounter = await refuseOverCounters(
    repo,
    exportRequestKeys(request, now),
    correlationId,
  );
  if (overCounter) return finish(overCounter);
  const result = await exportProject(
    {
      repo,
      storage,
      mixer: mixerFromEnv(),
      cap: dailyCapFrom(process.env.DAILY_GENERATION_CAP),
      now,
    },
    session,
    id,
    body.value,
  );
  if (!result.ok) {
    const response = failureResponse(result, correlationId);
    if (result.error.code === "E_RATE_LIMITED") response.headers.set("Retry-After", "60");
    return finish(response);
  }
  return finish(Response.json(result.value, { headers: { "Cache-Control": "no-store" } }));
}

export const POST = withRoute(handlePOST);
