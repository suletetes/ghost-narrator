import { withRoute } from "../../../../../lib/route";
import { runSchedule } from "../../../../../lib/schedule";
import { openRoute, requireDescriber } from "../../../../../lib/api";
import { errorResponse, failureResponse, parseBody } from "../../../../../lib/http";
import { scheduleSchema } from "../../../../../lib/project-schemas";
import { PROJECT_ID_PATTERN } from "../../../../../lib/projects";

export const dynamic = "force-dynamic";

/** Runs the scheduler on the server. The result is the one that is saved (REQ-STU-003). */
async function handlePOST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  if (!PROJECT_ID_PATTERN.test(id)) {
    return finish(errorResponse("E_NOT_FOUND", "Project not found.", correlationId));
  }
  const body = await parseBody(scheduleSchema, request, 1024);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  const result = await runSchedule({ repo }, session, id);
  if (!result.ok) return finish(failureResponse(result, correlationId));
  return finish(
    Response.json({ schedule: result.value }, { headers: { "Cache-Control": "no-store" } }),
  );
}

export const POST = withRoute(handlePOST);
