/**
 * Local Playwright switch. `BOOTH_E2E=1` is set only by the Playwright web server. It makes the Booth
 * answer every route from in-memory stores and a fake worker, so the journeys exercise the real Next
 * server without any AWS call. It is not `BOOTH_MOCK`: that switch is tied to NODE_ENV and is turned
 * off by real-config signals, while this one has to work in a local production build that sets
 * S3_BUCKET and AWS_REGION for the Content-Security-Policy.
 *
 * The switch must never reach a deployed build. `assertE2eStartupAllowed` is called from
 * next.config.ts at startup and throws when a production-only signal is present. S3_BUCKET,
 * AWS_REGION and POLLY_VOICE_IDS are deliberately not signals: the Playwright server sets them.
 */

export const E2E_ENV_FLAG = "BOOTH_E2E";

/**
 * Projects Playwright runs. Three are desktop engines, and "mobile" is a Pixel 5 touch device.
 * The two approval journeys get one seeded project per entry so parallel runs never share a mutable
 * project. The Playwright browserName fixture is "chromium" for the touch device, so callers
 * resolve the seed key from the project name, not from that fixture.
 */
export const E2E_BROWSERS = ["chromium", "firefox", "webkit", "mobile"] as const;
export type E2eBrowser = (typeof E2E_BROWSERS)[number];

/** Narrows a Playwright project name to a seed key. The touch project is named "mobile". */
export function isE2eBrowser(value: string): value is E2eBrowser {
  return (E2E_BROWSERS as readonly string[]).includes(value);
}

/** Project ids the journeys navigate to. Kept here so a test file can import them without loading server code. */
export const E2E_PROJECT_IDS = {
  review: {
    chromium: "b1000000000000000000000000000001",
    firefox: "b1000000000000000000000000000011",
    webkit: "b1000000000000000000000000000021",
    mobile: "b1000000000000000000000000000031",
  },
  keyboard: {
    chromium: "b1000000000000000000000000000002",
    firefox: "b1000000000000000000000000000012",
    webkit: "b1000000000000000000000000000022",
    mobile: "b1000000000000000000000000000032",
  },
  schedule: "b1000000000000000000000000000003",
  export: "b1000000000000000000000000000004",
} as const;

/** Production-only signals. Any one of them means a real deploy, not a local Playwright run. */
export const PRODUCTION_SIGNALS = [
  "VERCEL",
  "AWS_LAMBDA_FUNCTION_NAME",
  "AWS_ROLE_ARN",
  "DDB_TABLE",
  "WORKER_FUNCTION_NAME",
  "INVITE_CODE",
] as const;

/** True only when the exact local switch is set, independent of any other signal. */
function e2eFlagSet(env: Record<string, string | undefined>): boolean {
  return (env[E2E_ENV_FLAG] ?? "").trim() === "1";
}

/**
 * True when the local switch is set AND no production signal is present at call time.
 *
 * The startup assertion only runs when Next evaluates the config. Re-checking here means a flag
 * introduced later as a runtime function variable cannot silently switch a deployed build to the
 * in-memory repository, storage and worker (BUG-009).
 */
export function e2eEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return e2eFlagSet(env) && productionSignal(env) === null;
}

/** The first production signal present, or null for a local test shell. */
export function productionSignal(env: Record<string, string | undefined>): string | null {
  for (const name of PRODUCTION_SIGNALS) {
    if ((env[name] ?? "").trim() !== "") return name;
  }
  return null;
}

/**
 * Refuses to start a deployed build that carries the Playwright switch. A local `next start` in
 * Playwright has none of the production signals, so it is allowed. Called at module load of
 * next.config.ts, which Next evaluates both for `next build` and `next start`.
 */
export function assertE2eStartupAllowed(
  env: Record<string, string | undefined> = process.env,
): void {
  // Uses the raw flag so a deployed build that carries the switch still fails loudly here;
  // e2eEnabled() itself now ignores the flag when a production signal is present.
  if (!e2eFlagSet(env)) return;
  const signal = productionSignal(env);
  if (signal !== null) {
    throw new Error(
      `${E2E_ENV_FLAG}=1 is a local Playwright switch and must not reach a deployed build. Found ${signal}.`,
    );
  }
}
