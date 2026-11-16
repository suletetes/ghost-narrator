import { withRoute } from "../../../../../../../lib/route";
import { flagCue } from "../../../../../../../lib/flags";
import { openRoute } from "../../../../../../../lib/api";
import { errorResponse, failureResponse, parseBody } from "../../../../../../../lib/http";
import { CUE_ID_PATTERN } from "../../../../../../../lib/cue-ids";
import { flagSchema } from "../../../../../../../lib/project-schemas";
import { PROJECT_ID_PATTERN } from "../../../../../../../lib/projects";

export const dynamic = "force-dynamic";

/** Flags a cue for review. Writes one audit record and never changes the cue status. */
async function handlePOST(
  request: Request,
  { params }: { params: Promise<{ id: string; cueId: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id, cueId } = await params;
  const { correlationId, session, repo, now, finish } = ctx.value;
  if (!PROJECT_ID_PATTERN.test(id) || !CUE_ID_PATTERN.test(cueId)) {
    return finish(errorResponse("E_NOT_FOUND", "Cue not found.", correlationId));
  }
  const body = await parseBody(flagSchema, request, 1024);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  const result = await flagCue({ repo, now }, session, id, cueId, body.value.idempotencyKey);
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
