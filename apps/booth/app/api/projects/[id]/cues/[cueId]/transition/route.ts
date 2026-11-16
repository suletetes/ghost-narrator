import { withRoute } from "../../../../../../../lib/route";
import { applyTransition } from "../../../../../../../lib/transition";
import { openRoute, requireDescriber } from "../../../../../../../lib/api";
import { errorResponse, failureResponse, parseBody } from "../../../../../../../lib/http";
import { PROJECT_ID_PATTERN, storedSchedule } from "../../../../../../../lib/projects";
import { dailyCapFrom } from "../../../../../../../lib/gate";
import { measurerFromEnv, voiceIdsFrom } from "../../../../../../../lib/cue-measure";
import { CUE_ID_PATTERN } from "../../../../../../../lib/cue-ids";
import { transitionSchema } from "../../../../../../../lib/project-schemas";

export const dynamic = "force-dynamic";
// This route may wait on a synchronous worker call. 300 s is the Vercel Hobby maximum; the call
// itself stops at WORKER_CALL_TIMEOUT_MS (lib/worker.ts), so a coded error comes back first.
export const maxDuration = 300;

type Params = { params: Promise<{ id: string; cueId: string }> };

async function handlePOST(request: Request, { params }: Params): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id, cueId } = await params;
  const { correlationId, session, repo, now, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  if (!PROJECT_ID_PATTERN.test(id) || !CUE_ID_PATTERN.test(cueId)) {
    return finish(errorResponse("E_NOT_FOUND", "Cue not found.", correlationId));
  }
  const body = await parseBody(transitionSchema, request, 4 * 1024);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  const result = await applyTransition(
    {
      repo,
      measurer: measurerFromEnv(),
      voiceIds: voiceIdsFrom(process.env.POLLY_VOICE_IDS),
      cap: dailyCapFrom(process.env.DAILY_GENERATION_CAP),
      now,
      newId: () => globalThis.crypto.randomUUID(),
    },
    session,
    id,
    { cueId, ...body.value },
  );
  if (!result.ok) {
    const response = failureResponse(result, correlationId);
    if (result.error.code === "E_RATE_LIMITED") response.headers.set("Retry-After", "60");
    return finish(response);
  }
  const schedule = await storedSchedule(repo, id);
  return finish(
    Response.json({ ...result.value, schedule }, { headers: { "Cache-Control": "no-store" } }),
  );
}

export const POST = withRoute(handlePOST);
