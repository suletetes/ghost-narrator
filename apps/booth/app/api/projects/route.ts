import { withRoute } from "../../../lib/route";
import { createProject, listProjects, PROJECT_PAGE_MAX, newProjectId } from "../../../lib/projects";
import { CREATE_PROJECT_MAX_BYTES, createProjectSchema } from "../../../lib/project-schemas";
import { fail, openRoute, refuseOverWriteLimit, requireDescriber } from "../../../lib/api";
import { failureResponse, parseBody } from "../../../lib/http";

export const dynamic = "force-dynamic";

/** Project library for this session: its own projects, plus published and demo projects. */
async function handleGET(request: Request): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { correlationId, session, repo, finish } = ctx.value;
  const url = new URL(request.url);
  const limitParam = url.searchParams.get("limit");
  const limit = limitParam === null ? undefined : Number(limitParam);
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > PROJECT_PAGE_MAX)) {
    return finish(
      fail(
        { error: { code: "E_VALIDATION", message: `limit must be 1 to ${PROJECT_PAGE_MAX}.` } },
        correlationId,
      ),
    );
  }
  const cursor = url.searchParams.get("cursor") ?? undefined;
  const page = await listProjects({ repo }, session, { cursor, limit });
  if (!page.ok) return finish(fail(page, correlationId));
  return finish(Response.json(page.value, { headers: { "Cache-Control": "no-store" } }));
}

/** Create a project. Every body needs the describer session, so a visitor gets E_AUTH_INVITE (N-12). */
async function handlePOST(request: Request): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { correlationId, session, repo, storage, now, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  // Validate before claiming a slot so a malformed body does not burn the caller's quota (BUG-010).
  const body = await parseBody(createProjectSchema, request, CREATE_PROJECT_MAX_BYTES);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  const limited = await refuseOverWriteLimit(repo, session, now, correlationId);
  if (limited) return finish(limited);
  const created = await createProject(
    { repo, storage, now, newId: newProjectId },
    session,
    body.value,
  );
  if (!created.ok) return finish(failureResponse(created, correlationId));
  return finish(
    Response.json(
      { project: created.value },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    ),
  );
}

export const GET = withRoute(handleGET);
export const POST = withRoute(handlePOST);
