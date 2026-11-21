import { withRoute } from "../../../../../../lib/route";
import { cancelRun } from "../../../../../../lib/analysis";
import { openRoute, refuseOverWriteLimit, requireDescriber } from "../../../../../../lib/api";
import { errorResponse, failureResponse, requireEmptyBody } from "../../../../../../lib/http";
import { PROJECT_ID_PATTERN } from "../../../../../../lib/projects";

export const dynamic = "force-dynamic";

/** Asks the active run to stop. The Worker checks the request between shots and cards. No body. */
async function handlePOST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, now, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  // Validate before claiming a slot so an invalid request does not burn the caller's quota (BUG-010).
  const empty = await requireEmptyBody(request);
  if (!empty.ok) return finish(failureResponse(empty, correlationId));
  if (!PROJECT_ID_PATTERN.test(id)) {
    return finish(errorResponse("E_NOT_FOUND", "Project not found.", correlationId));
  }
  const limited = await refuseOverWriteLimit(repo, session, now, correlationId);
  if (limited) return finish(limited);
  const cancelled = await cancelRun({ repo, now }, session, id);
  if (!cancelled.ok) return finish(failureResponse(cancelled, correlationId));
  return finish(
    Response.json(
      { run: cancelled.value.run },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    ),
  );
}

export const POST = withRoute(handlePOST);
