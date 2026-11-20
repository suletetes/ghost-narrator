import { withRoute } from "../../../../lib/route";
import {
  PROJECT_ID_PATTERN,
  deleteProject,
  readProject,
  storedSchedule,
} from "../../../../lib/projects";
import { openRoute, refuseOverWriteLimit, requireDescriber } from "../../../../lib/api";
import { patchProject } from "../../../../lib/project-settings";
import { dailyCapFrom } from "../../../../lib/gate";
import { measurerFromEnv, voiceIdsFrom } from "../../../../lib/cue-measure";
import { patchProjectSchema } from "../../../../lib/project-schemas";
import { parseBody } from "../../../../lib/http";
import { errorResponse, failureResponse, requireEmptyBody } from "../../../../lib/http";

export const dynamic = "force-dynamic";
// This route may wait on a synchronous worker call. 300 s is the Vercel Hobby maximum; the call
// itself stops at WORKER_CALL_TIMEOUT_MS (lib/worker.ts), so a coded error comes back first.
export const maxDuration = 300;

type Params = { params: Promise<{ id: string }> };

/** A malformed id is reported as not found, the same answer as a project that does not exist. */
function notFound(correlationId: string): Response {
  return errorResponse("E_NOT_FOUND", "Project not found.", correlationId);
}

/** One project and its cues, for the owner or for a published or demo project. */
async function handleGET(request: Request, { params }: Params): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, storage, now, finish } = ctx.value;
  const empty = await requireEmptyBody(request);
  if (!empty.ok) return finish(failureResponse(empty, correlationId));
  if (!PROJECT_ID_PATTERN.test(id)) return finish(notFound(correlationId));
  const read = await readProject({ repo, storage, now }, session, id);
  if (!read.ok) return finish(failureResponse(read, correlationId));
  return finish(
    Response.json(
      { ...read.value, voices: voiceIdsFrom(process.env.POLLY_VOICE_IDS) },
      { headers: { "Cache-Control": "no-store" } },
    ),
  );
}

/** Delete an owned project and its media, cues and decisions. No body. */
async function handleDELETE(request: Request, { params }: Params): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, storage, now, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  const empty = await requireEmptyBody(request);
  if (!empty.ok) return finish(failureResponse(empty, correlationId));
  if (!PROJECT_ID_PATTERN.test(id)) return finish(notFound(correlationId));
  // Validate before claiming a slot so an invalid request does not burn the caller's quota (BUG-010).
  const limited = await refuseOverWriteLimit(repo, session, now, correlationId);
  if (limited) return finish(limited);
  const removed = await deleteProject({ repo, storage, now }, session, id);
  if (!removed.ok) return finish(failureResponse(removed, correlationId));
  return finish(new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } }));
}

/** Voice, speaking rate and cast. A voice or rate change re-measures every cue first (REQ-STU-012). */
async function handlePATCH(request: Request, { params }: Params): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, now, finish } = ctx.value;
  const refused = requireDescriber(session, correlationId);
  if (refused) return finish(refused);
  if (!PROJECT_ID_PATTERN.test(id)) {
    return finish(errorResponse("E_NOT_FOUND", "Project not found.", correlationId));
  }
  const body = await parseBody(patchProjectSchema, request, 4 * 1024);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  const updated = await patchProject(
    {
      repo,
      measurer: measurerFromEnv(),
      voiceIds: voiceIdsFrom(process.env.POLLY_VOICE_IDS),
      cap: dailyCapFrom(process.env.DAILY_GENERATION_CAP),
      now,
    },
    session,
    id,
    body.value,
  );
  if (!updated.ok) {
    const response = failureResponse(updated, correlationId);
    if (updated.error.code === "E_RATE_LIMITED") response.headers.set("Retry-After", "60");
    return finish(response);
  }
  const schedule = await storedSchedule(repo, id);
  return finish(
    Response.json({ ...updated.value, schedule }, { headers: { "Cache-Control": "no-store" } }),
  );
}

export const GET = withRoute(handleGET);
export const DELETE = withRoute(handleDELETE);
export const PATCH = withRoute(handlePATCH);
