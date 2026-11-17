import { withRoute } from "../../../../../lib/route";
import { readStages } from "../../../../../lib/analysis";
import { openRoute } from "../../../../../lib/api";
import { errorResponse, failureResponse, requireEmptyBody } from "../../../../../lib/http";
import { PROJECT_ID_PATTERN } from "../../../../../lib/projects";

export const dynamic = "force-dynamic";

/** Stage records for polling. The browser asks every 2 seconds while a run is active. No body. */
async function handleGET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, now, finish } = ctx.value;
  const empty = await requireEmptyBody(request);
  if (!empty.ok) return finish(failureResponse(empty, correlationId));
  if (!PROJECT_ID_PATTERN.test(id)) {
    return finish(errorResponse("E_NOT_FOUND", "Project not found.", correlationId));
  }
  const read = await readStages({ repo, now }, session, id);
  if (!read.ok) return finish(failureResponse(read, correlationId));
  return finish(Response.json(read.value, { headers: { "Cache-Control": "no-store" } }));
}

export const GET = withRoute(handleGET);
