import { withRoute } from "../../../../../lib/route";
import { auditFormat, readAudit } from "../../../../../lib/audit";
import { openRoute } from "../../../../../lib/api";
import { errorResponse, failureResponse, requireEmptyBody } from "../../../../../lib/http";
import { PROJECT_ID_PATTERN } from "../../../../../lib/projects";

export const dynamic = "force-dynamic";

/** The audit read. `format=json` is the redacted download (REQ-AUD-004). */
async function handleGET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, finish } = ctx.value;
  const empty = await requireEmptyBody(request);
  if (!empty.ok) return finish(failureResponse(empty, correlationId));
  if (!PROJECT_ID_PATTERN.test(id)) {
    return finish(errorResponse("E_NOT_FOUND", "Project not found.", correlationId));
  }
  const format = auditFormat(new URL(request.url).searchParams.get("format"));
  if (!format.ok) return finish(failureResponse(format, correlationId));
  const read = await readAudit({ repo }, session, id, format.value);
  if (!read.ok) return finish(failureResponse(read, correlationId));
  return finish(Response.json(read.value, { headers: { "Cache-Control": "no-store" } }));
}

export const GET = withRoute(handleGET);
