import { errorResponse, newCorrelationId } from "./http";
import { DuplicateDecisionError, VersionConflictError } from "./repository/types";

/**
 * Wraps a route handler so no error reaches Next.js as a bare 500 (audit finding 13). A version
 * conflict or a repeated decision becomes 409 with its code. Anything else becomes `E_INTERNAL`
 * with a generic message and a correlation id. Only the error name is logged, never the message or
 * the request, because either can carry user content.
 */
export function withRoute<A extends unknown[]>(
  handler: (...args: A) => Promise<Response>,
): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    try {
      return await handler(...args);
    } catch (error) {
      const correlationId = newCorrelationId();
      if (error instanceof VersionConflictError) {
        return errorResponse(
          "E_VERSION_CONFLICT",
          "The record changed after it was read. Reload and try again.",
          correlationId,
        );
      }
      if (error instanceof DuplicateDecisionError) {
        return errorResponse(
          "E_VERSION_CONFLICT",
          "This decision is already recorded. Reload to see it.",
          correlationId,
        );
      }
      const name = error instanceof Error ? error.name : "unknown";
      console.error(`route error ${correlationId}: ${name}`);
      return errorResponse(
        "E_INTERNAL",
        "Something went wrong on the server. Try again.",
        correlationId,
      );
    }
  };
}
