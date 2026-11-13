import { PROJECT_ID_PATTERN, deleteProject, readProject } from "../../../../lib/projects";
import { openRoute, requireDescriber } from "../../../../lib/api";
import { errorResponse, failureResponse, requireEmptyBody } from "../../../../lib/http";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** A malformed id is reported as not found, the same answer as a project that does not exist. */
function notFound(correlationId: string): Response {
  return errorResponse("E_NOT_FOUND", "Project not found.", correlationId);
}

/** One project and its cues, for the owner or for a published or demo project. */
export async function GET(request: Request, { params }: Params): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, finish } = ctx.value;
  const empty = await requireEmptyBody(request);
  if (!empty.ok) return finish(failureResponse(empty, correlationId));
  if (!PROJECT_ID_PATTERN.test(id)) return finish(notFound(correlationId));
  const read = await readProject({ repo }, session, id);
  if (!read.ok) return finish(failureResponse(read, correlationId));
  return finish(Response.json(read.value, { headers: { "Cache-Control": "no-store" } }));
}

/** Delete an owned project and its media, cues and decisions. No body. */
export async function DELETE(request: Request, { params }: Params): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, storage, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  const empty = await requireEmptyBody(request);
  if (!empty.ok) return finish(failureResponse(empty, correlationId));
  if (!PROJECT_ID_PATTERN.test(id)) return finish(notFound(correlationId));
  const removed = await deleteProject({ repo, storage }, session, id);
  if (!removed.ok) return finish(failureResponse(removed, correlationId));
  return finish(new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } }));
}
