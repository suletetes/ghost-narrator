import { withRoute } from "../../../../../../../lib/route";
import { dailyCapFrom } from "../../../../../../../lib/gate";
import { openRoute, refuseOverWriteLimit, requireDescriber } from "../../../../../../../lib/api";
import { errorResponse, failureResponse, requireEmptyBody } from "../../../../../../../lib/http";
import { CUE_ID_PATTERN } from "../../../../../../../lib/cue-ids";
import { PROJECT_ID_PATTERN } from "../../../../../../../lib/projects";
import { shortenCue } from "../../../../../../../lib/shorten";
import { unconfiguredWorker, workerFromEnv } from "../../../../../../../lib/worker";

export const dynamic = "force-dynamic";
// This route may wait on a synchronous worker call. 300 s is the Vercel Hobby maximum; the call
// itself stops at WORKER_CALL_TIMEOUT_MS (lib/worker.ts), so a coded error comes back first.
export const maxDuration = 300;

type Params = { params: Promise<{ id: string; cueId: string }> };

/**
 * Asks for a shorter version of an unplaced approved cue (action A12). Returns 201 with the new
 * draft. The Worker call is synchronous, because the draft is shown in the same review.
 */
async function handlePOST(request: Request, { params }: Params): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id, cueId } = await params;
  const { correlationId, session, repo, now, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  // Validate before claiming a slot so an invalid request does not burn the caller's quota (BUG-010).
  if (!PROJECT_ID_PATTERN.test(id) || !CUE_ID_PATTERN.test(cueId)) {
    return finish(errorResponse("E_NOT_FOUND", "Cue not found.", correlationId));
  }
  const empty = await requireEmptyBody(request);
  if (!empty.ok) return finish(failureResponse(empty, correlationId));
  const limited = await refuseOverWriteLimit(repo, session, now, correlationId);
  if (limited) return finish(limited);
  const result = await shortenCue(
    {
      repo,
      worker: workerFromEnv() ?? unconfiguredWorker(),
      now,
      cap: dailyCapFrom(process.env.DAILY_GENERATION_CAP),
    },
    session,
    id,
    cueId,
    request.headers.get("x-idempotency-key") ?? undefined,
  );
  if (!result.ok) {
    const response = failureResponse(result, correlationId);
    if (result.error.code === "E_RATE_LIMITED") response.headers.set("Retry-After", "60");
    return finish(response);
  }
  return finish(
    Response.json(result.value, { status: 201, headers: { "Cache-Control": "no-store" } }),
  );
}

export const POST = withRoute(handlePOST);
