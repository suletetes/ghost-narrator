import { withRoute } from "../../../../../lib/route";
import { editSpeech } from "../../../../../lib/schedule";
import { openRoute, requireDescriber } from "../../../../../lib/api";
import {
  errorResponse,
  failureResponse,
  newCorrelationId,
  parseBody,
} from "../../../../../lib/http";
import { speechSchema } from "../../../../../lib/project-schemas";
import { PROJECT_ID_PATTERN } from "../../../../../lib/projects";

export const dynamic = "force-dynamic";

/** Replaces the speech map. Each change is recorded as a correction (REQ-SPC-005, REQ-AUD-006). */
async function handlePATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, now, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  if (!PROJECT_ID_PATTERN.test(id)) {
    return finish(errorResponse("E_NOT_FOUND", "Project not found.", correlationId));
  }
  const body = await parseBody(speechSchema, request, 16 * 1024);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  const result = await editSpeech(
    { repo, now, newId: () => newCorrelationId() },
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

export const PATCH = withRoute(handlePATCH);
