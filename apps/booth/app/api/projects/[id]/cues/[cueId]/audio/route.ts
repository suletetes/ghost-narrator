import { withRoute } from "../../../../../../../lib/route";
import { cueAudioUrl } from "../../../../../../../lib/export";
import { openRoute } from "../../../../../../../lib/api";
import { errorResponse, failureResponse, requireEmptyBody } from "../../../../../../../lib/http";
import { CUE_ID_PATTERN } from "../../../../../../../lib/cue-ids";
import { PROJECT_ID_PATTERN } from "../../../../../../../lib/projects";

export const dynamic = "force-dynamic";

/** A link to the cue's audio for its current measurement. Never renders, never makes a paid call. */
async function handleGET(
  request: Request,
  { params }: { params: Promise<{ id: string; cueId: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id, cueId } = await params;
  const { correlationId, session, repo, storage, finish } = ctx.value;
  const empty = await requireEmptyBody(request);
  if (!empty.ok) return finish(failureResponse(empty, correlationId));
  if (!PROJECT_ID_PATTERN.test(id) || !CUE_ID_PATTERN.test(cueId)) {
    return finish(errorResponse("E_NOT_FOUND", "Cue not found.", correlationId));
  }
  const result = await cueAudioUrl({ repo, storage }, session, id, cueId);
  if (!result.ok) return finish(failureResponse(result, correlationId));
  return finish(Response.json(result.value, { headers: { "Cache-Control": "no-store" } }));
}

export const GET = withRoute(handleGET);
