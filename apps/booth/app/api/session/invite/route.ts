import { withRoute } from "../../../../lib/route";
import { z } from "zod";
import { acceptInvite } from "../../../../lib/gate";
import { errorResponse, failureResponse, newCorrelationId, parseBody } from "../../../../lib/http";
import { inviteAttemptKeys, INVITE_CODE_MIN_CHARS } from "../../../../lib/invite";
import { RETRY_AFTER_SECONDS } from "../../../../lib/limits";
import { getRepository } from "../../../../lib/repository";
import { resolveSession, rotateSessionToken, sessionCookie } from "../../../../lib/session";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ inviteCode: z.string().min(1).max(200) }).strict();

/**
 * Marks the visitor's session as a describer when the invite code is correct (REQ-SEC-025). The
 * session id does not change, so owned projects stay with it. The token does change: the response
 * sets a new cookie and the old token stops being a describer. This route is not in the booth
 * design 6.1 table; it is the only way a session becomes a describer.
 *
 * Attempts are counted per client address and in total before the code is compared, because the
 * session limit alone is bypassed by dropping the cookie (audit finding 5). A server whose
 * INVITE_CODE is shorter than INVITE_CODE_MIN_CHARS accepts no code at all.
 */
async function handlePOST(request: Request): Promise<Response> {
  const correlationId = newCorrelationId();
  const repo = getRepository();
  const now = new Date();
  const limited = () => {
    const response = errorResponse(
      "E_RATE_LIMITED",
      "Too many invite attempts. Wait a minute and try again.",
      correlationId,
    );
    response.headers.set("Retry-After", String(RETRY_AFTER_SECONDS));
    return response;
  };
  for (const counter of inviteAttemptKeys(request, now)) {
    if (!(await repo.claimCounter(counter.key, counter.limit))) return limited();
  }

  const body = await parseBody(bodySchema, request, 1024);
  const resolved = await resolveSession(request, repo, now);

  const cookieFor = (response: Response): Response => {
    if (resolved.ok && resolved.value.newToken) {
      response.headers.append("Set-Cookie", sessionCookie(resolved.value.newToken));
    }
    return response;
  };

  if (!resolved.ok) return failureResponse(resolved, correlationId);
  if (!body.ok) return cookieFor(failureResponse(body, correlationId));

  const expected = process.env.INVITE_CODE?.trim() ?? "";
  if (expected.length < INVITE_CODE_MIN_CHARS) {
    return cookieFor(
      errorResponse("E_AUTH_INVITE", "Invite codes are turned off on this server.", correlationId),
    );
  }
  const recordKey = resolved.value.recordKey ?? resolved.value.session.id;
  const accepted = await acceptInvite(
    repo,
    resolved.value.session,
    body.value.inviteCode,
    expected,
    recordKey,
  );
  if (!accepted.ok) return cookieFor(failureResponse(accepted, correlationId));
  // The promoted session gets a new token, so a token seen before the code was entered (a shared
  // machine, a leaked visitor cookie) never carries describer rights. The session id stays.
  const rotated = await rotateSessionToken(repo, recordKey, now);
  if (!rotated.ok) return failureResponse(rotated, correlationId);
  const response = Response.json(
    { session: { class: accepted.value.class } },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.headers.append("Set-Cookie", sessionCookie(rotated.value));
  return response;
}

export const POST = withRoute(handlePOST);
