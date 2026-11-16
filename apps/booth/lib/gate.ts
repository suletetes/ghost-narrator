import type { Session } from "@ghost-narrator/core";
import { err, ok, verifyInvite } from "@ghost-narrator/core";
import type { Result } from "@ghost-narrator/core";
import type { BoothRepository } from "./repository/types";
import { markDescriber } from "./session";

/** Default daily generation cap (Assumption A-15). */
export const DEFAULT_DAILY_CAP = 20;

/**
 * Reads `DAILY_GENERATION_CAP`. Unset means the default. A value that is not a whole number of 0 or
 * more returns 0, so a bad setting stops generation rather than removing the cap.
 */
export function dailyCapFrom(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === "") return DEFAULT_DAILY_CAP;
  return /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : 0;
}

/** The UTC calendar day as YYYY-MM-DD. The cap resets when this value changes (A-15). */
export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Accept the invite code for this session (REQ-SEC-026, REQ-SEC-025). The code is compared with
 * `verifyInvite`, which runs in constant time. A wrong code changes nothing.
 */
export async function acceptInvite(
  repo: BoothRepository,
  session: Session,
  provided: unknown,
  expected: string,
  recordKey: string = session.id,
): Promise<Result<Session>> {
  if (!verifyInvite(provided, expected)) {
    return err("E_AUTH_INVITE", "The invite code is not correct.");
  }
  return markDescriber(repo, session, recordKey);
}

/**
 * The generation gate (REQ-SEC-007, REQ-CST-005). It runs before any Bedrock, Polly or Lambda call.
 * A session that is not a describer gets `E_AUTH_INVITE`. A describer past the daily cap gets
 * `E_CAP_EXCEEDED`. Otherwise one slot of the day's cap is claimed.
 */
export async function claimGeneration(input: {
  repo: BoothRepository;
  session: Session;
  now: Date;
  cap: number;
}): Promise<Result<{ day: string }>> {
  if (input.session.class !== "describer") {
    return err("E_AUTH_INVITE", "Enter the invite code to make changes.");
  }
  const day = utcDay(input.now);
  const claimed = await input.repo.claimGenerationSlot(day, input.cap);
  if (!claimed) {
    return err(
      "E_CAP_EXCEEDED",
      "The daily generation limit has been reached. It resets at 00:00 UTC.",
    );
  }
  return ok({ day });
}

/**
 * Run a paid call only after the gate passes. A refused call never starts `paidCall`, so a
 * refusal makes no paid request.
 */
export async function runGatedPaidCall<T>(
  gate: Parameters<typeof claimGeneration>[0],
  paidCall: () => Promise<T>,
): Promise<Result<T>> {
  const claim = await claimGeneration(gate);
  if (!claim.ok) return claim;
  return ok(await paidCall());
}
