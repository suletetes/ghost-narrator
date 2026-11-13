import { exportProject } from "../../../../../lib/export";
import { unavailableMixer } from "../../../../../lib/export";
import { openRoute } from "../../../../../lib/api";
import { dailyCapFrom } from "../../../../../lib/gate";
import { failureResponse, errorResponse, parseBody } from "../../../../../lib/http";
import { exportSchema } from "../../../../../lib/project-schemas";
import { PROJECT_ID_PATTERN } from "../../../../../lib/projects";

export const dynamic = "force-dynamic";

/** Builds the WebVTT and sidecar, with an optional audio mix. A visitor may export without the mix. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  const { id } = await params;
  const { correlationId, session, repo, storage, now, finish } = ctx.value;
  if (!PROJECT_ID_PATTERN.test(id)) {
    return finish(errorResponse("E_NOT_FOUND", "Project not found.", correlationId));
  }
  const body = await parseBody(exportSchema, request, 1024);
  if (!body.ok) return finish(failureResponse(body, correlationId));
  const result = await exportProject(
    {
      repo,
      storage,
      mixer: unavailableMixer(),
      cap: dailyCapFrom(process.env.DAILY_GENERATION_CAP),
      now,
    },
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
