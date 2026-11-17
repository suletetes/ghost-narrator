import { withRoute } from "../../../lib/route";
import { openRoute } from "../../../lib/api";
import { failureResponse } from "../../../lib/http";

export const dynamic = "force-dynamic";

/** The access level of this session, so the header can show Visitor or Describer. Writes nothing. */
async function handleGET(request: Request): Promise<Response> {
  const ctx = await openRoute(request);
  if (!ctx.ok) return failureResponse(ctx);
  return ctx.value.finish(
    Response.json(
      { session: { class: ctx.value.session.class } },
      { headers: { "Cache-Control": "no-store" } },
    ),
  );
}

export const GET = withRoute(handleGET);
