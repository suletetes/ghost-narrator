import { withRoute } from "../../../../../lib/route";
import { dailyCapFrom } from "../../../../../lib/gate";
import { launcherFromEnv, startRun } from "../../../../../lib/analysis";
import { openRoute, refuseOverWriteLimit, requireDescriber } from "../../../../../lib/api";
import { errorResponse, failureResponse, parseBody } from "../../../../../lib/http";
import { ANALYZE_MAX_BYTES, analyzeSchema } from "../../../../../lib/project-schemas";
import { PROJECT_ID_PATTERN } from "../../../../../lib/projects";

export const dynamic = "force-dynamic";

/** Starts the analysis run, or retries it. Returns 202 at once; the Worker runs in the background. */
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
  const body = await parseBody(analyzeSchema, request, ANALYZE_MAX_BYTES);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  // Validate before claiming a slot so a malformed body does not burn the caller's quota (BUG-010).
  const limited = await refuseOverWriteLimit(repo, session, now, correlationId);
  if (limited) return finish(limited);
  const started = await startRun(
    {
      repo,
      launcher: launcherFromEnv(),
      now,
      cap: dailyCapFrom(process.env.DAILY_GENERATION_CAP),
      sourceExists: (key) => storage.exists(key),
    },
    session,
    id,
    body.value,
  );
  if (!started.ok) return finish(failureResponse(started, correlationId));
  return finish(
    Response.json(
      { run: started.value.run },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    ),
  );
}

export const POST = withRoute(handlePOST);
