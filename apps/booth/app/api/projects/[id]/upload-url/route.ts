import { withRoute } from "../../../../../lib/route";
import { PROJECT_ID_PATTERN, requestUpload } from "../../../../../lib/projects";
import { UPLOAD_URL_MAX_BYTES, uploadUrlSchema } from "../../../../../lib/project-schemas";
import { errorResponse, failureResponse, parseBody } from "../../../../../lib/http";
import { openRoute, refuseOverWriteLimit, requireDescriber } from "../../../../../lib/api";

export const dynamic = "force-dynamic";

/**
 * A presigned PUT for the source video. The link expires after 300 seconds and is signed for one
 * key, one content type (video/mp4 or video/webm) and one size (REQ-SEC-006, REQ-ING-003).
 */
async function handlePOST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, storage, now, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  if (!PROJECT_ID_PATTERN.test(id)) {
    return finish(errorResponse("E_NOT_FOUND", "Project not found.", correlationId));
  }
  const body = await parseBody(uploadUrlSchema, request, UPLOAD_URL_MAX_BYTES);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  // Validate before claiming a slot so a malformed body does not burn the caller's quota (BUG-010).
  const limited = await refuseOverWriteLimit(repo, session, now, correlationId);
  if (limited) return finish(limited);
  const signed = await requestUpload({ repo, storage }, session, id, body.value);
  if (!signed.ok) return finish(failureResponse(signed, correlationId));
  return finish(Response.json(signed.value, { headers: { "Cache-Control": "no-store" } }));
}

export const POST = withRoute(handlePOST);
