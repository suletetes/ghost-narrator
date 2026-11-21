import type { Cue, Decision, Project, Session } from "@ghost-narrator/core";
import { DEFAULT_SCHEDULER_CONFIG } from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";
import { STAGE_NAMES } from "@ghost-narrator/worker/src/stages";
import { measureHash } from "../../src/measure-hash";
import { E2E_BROWSERS, E2E_PROJECT_IDS, e2eEnabled, productionSignal } from "../e2e";
import type { BoothRepository, StoredCue, Timeline } from "../repository/types";
import type { ObjectStorage } from "../storage";

/**
 * Mock mode (development only). `npm run dev` starts the Booth with sample projects in every
 * state and a describer session that owns them, so every page can be viewed without AWS. Nothing
 * here is a pipeline run. Every project title says Mock, and the layout shows a banner.
 *
 * It is on by default under `next dev` (NODE_ENV development) and off with `BOOTH_MOCK=0`. With
 * NODE_ENV test it is on only with `BOOTH_MOCK=1`. It is never on in any other environment, and
 * never when a real deployment setting is present, so a misconfigured server cannot hand every
 * request a describer session (audit finding 11).
 */
export const REAL_CONFIG_SIGNALS = [
  "DDB_TABLE",
  "S3_BUCKET",
  "INVITE_CODE",
  "WORKER_FUNCTION_NAME",
  "VERCEL",
  "AWS_LAMBDA_FUNCTION_NAME",
] as const;

export function mockEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  // A production signal wins at call time too, so a runtime switch cannot turn on the mock session
  // in a deployed build (BUG-009). S3_BUCKET/AWS_REGION count as signals unless the local Playwright
  // marker vouches for them (audit finding 6).
  if (productionSignal(env) !== null) return false;
  // Playwright forces the mock session behaviour even though NODE_ENV is production and S3_BUCKET is
  // set. This is the only e2e concession in this module. It gives local requests a describer session
  // so the four journeys can write through the real routes.
  if (e2eEnabled(env)) return true;
  if (env.BOOTH_MOCK === "0") return false;
  if (REAL_CONFIG_SIGNALS.some((name) => (env[name] ?? "").trim() !== "")) return false;
  if (env.NODE_ENV === "development") return true;
  return env.NODE_ENV === "test" && env.BOOTH_MOCK === "1";
}

/** True when the request names this machine, so a dev server reached over a network gets no describer. */
export function isLocalRequest(request: Request): boolean {
  try {
    const host = new URL(request.url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
  } catch {
    return false;
  }
}
export const MOCK_SESSION: Session = { id: "mock-session-0000", class: "describer" };

const VOICE = "mock-voice";
const RATE = 1;

const ID = {
  review: "a1000000000000000000000000000001",
  analyzing: "a1000000000000000000000000000002",
  exported: "a1000000000000000000000000000003",
  created: "a1000000000000000000000000000004",
  failed: "a1000000000000000000000000000005",
} as const;

export const MOCK_PROJECT_IDS = ID;

function cue(
  id: string,
  shotId: string,
  text: string,
  anchor: number,
  duration: number,
  status: Cue["status"],
  confidence = 0.82,
): StoredCue {
  return {
    id,
    shotId,
    text,
    anchor,
    duration,
    status,
    confidence,
    source: "shot",
    measuredHash: measureHash(text, VOICE, RATE),
    version: 1,
  };
}

function project(
  id: string,
  title: string,
  state: Project["state"],
  durationMs: number,
  minutesAgo: number,
  now: Date,
): Project {
  return {
    id,
    title,
    videoKey: `projects/${id}/source`,
    durationMs,
    state,
    createdAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString(),
    ownerSessionId: MOCK_SESSION.id,
    voiceId: VOICE,
    speakingRate: RATE,
    cast: ["Ada", "The keeper"],
  };
}

function shots(count: number, total: number): Timeline["shots"] {
  const len = Math.floor(total / count);
  return Array.from({ length: count }, (_, i) => ({
    id: `shot-${i + 1}`,
    start: i * len,
    end: i === count - 1 ? total : (i + 1) * len,
    keyframeKeys: [],
  }));
}

function timeline(total: number, speech: Array<[number, number]>, withCard: boolean): Timeline {
  return {
    version: 1,
    speech: speech.map(([start, end], i) => ({ id: `sp-${i + 1}`, start, end })),
    readAloud: withCard
      ? [
          {
            id: "card-1",
            text: "Mock title card: The long night",
            start: 3000,
            end: 6500,
            flagged: false,
            textNotRead: false,
          },
        ]
      : [],
    shots: shots(3, total),
    corrections: [],
  };
}

function stage(
  projectId: string,
  name: (typeof STAGE_NAMES)[number],
  state: StageRecord["state"],
  now: Date,
  errorCode?: StageRecord["errorCode"],
): StageRecord {
  const at = now.toISOString();
  return {
    projectId,
    stage: name,
    state,
    failedShots: [],
    startedAt: at,
    updatedAt: at,
    ...(state === "done" || state === "failed" ? { endedAt: at } : {}),
    ...(errorCode ? { errorCode } : {}),
  };
}

function decision(
  id: string,
  cueId: string,
  action: Decision["action"],
  from: Decision["from"],
  to: Decision["to"],
  minutesAgo: number,
  now: Date,
  note?: string,
): Decision {
  return {
    id,
    cueId,
    action,
    actor: "describer:a1b2c3",
    at: new Date(now.getTime() - minutesAgo * 60_000).toISOString(),
    from,
    to,
    ...(note ? { note } : {}),
  };
}

let seeding: Promise<void> = Promise.resolve();

/** Starts seeding and remembers the promise, so a request can wait for it. */
export function startSeedMock(repo: BoothRepository): void {
  seeding = seedMock(repo);
}

/** Resolves when the sample projects are stored. Every request waits for this in mock mode. */
export function mockReady(): Promise<void> {
  return seeding;
}

/** Fills a repository with sample projects in every state. Safe to call once per process. */
export async function seedMock(repo: BoothRepository, now: Date = new Date()): Promise<void> {
  // 1. In review: mixed statuses, one cue inside speech, one with an unplaced reason.
  const review = project(
    ID.review,
    "Mock: Harbor arrival (in review)",
    "in-review",
    60_000,
    12,
    now,
  );
  await repo.putProject(review);
  await repo.putTimeline(
    review.id,
    timeline(
      60_000,
      [
        [5000, 9000],
        [22000, 30000],
        [44000, 52000],
      ],
      true,
    ),
  );
  const reviewCues: StoredCue[] = [
    cue("c1", "shot-1", "A ship rocks at anchor under a pale sky.", 1000, 2500, "approved", 0.93),
    cue(
      "c2",
      "shot-1",
      "A man in a long coat climbs the quay steps.",
      9500,
      3000,
      "approved",
      0.88,
    ),
    cue(
      "c3",
      "shot-2",
      "He stops at a door and reads a folded letter.",
      24000,
      4000,
      "approved",
      0.61,
    ),
    cue("c4", "shot-2", "The door opens onto an empty hall.", 31000, 3000, "draft", 0.79),
    cue("c5", "shot-3", "Candles gutter as the wind rises.", 53000, 2500, "rejected", 0.42),
    cue("c6", "shot-3", "Ada lowers the lantern and listens.", 40000, 6000, "extended", 0.7),
    {
      ...cue("card-1", "shot-1", "Mock title card: The long night", 3000, 3500, "approved", 0.97),
      source: "title-card",
    },
  ];
  for (const c of reviewCues) await repo.putCue(review.id, c);
  await repo.appendDecision(
    review.id,
    decision("d1", "c1", "approve", "draft", "approved", 9, now),
  );
  await repo.appendDecision(
    review.id,
    decision("d2", "c2", "approve", "draft", "approved", 8, now),
  );
  await repo.appendDecision(
    review.id,
    decision("d3", "c5", "reject", "draft", "rejected", 6, now, "Not visible in the frame."),
  );
  await repo.appendDecision(review.id, decision("d4", "c6", "extend", "draft", "extended", 3, now));
  await repo.appendDecision(
    review.id,
    decision("d5", "c3", "approve", "draft", "approved", 2, now),
  );
  for (const name of STAGE_NAMES) await repo.putStage(stage(review.id, name, "done", now));

  // 2. Analyzing: a run is active and the pipeline is part way through.
  const analyzing = project(
    ID.analyzing,
    "Mock: Station platform (analyzing)",
    "created",
    90_000,
    1,
    now,
  );
  await repo.putProject(analyzing);
  await repo.putRun(analyzing.id, {
    active: true,
    cancelRequested: false,
    startedAt: now.toISOString(),
    updatedAt: now.toISOString(),
  });
  const running: Array<[(typeof STAGE_NAMES)[number], StageRecord["state"]]> = [
    ["probe", "done"],
    ["shots", "done"],
    ["title-cards", "running"],
  ];
  for (const [name, state] of running) await repo.putStage(stage(analyzing.id, name, state, now));

  // 3. Exported: every cue approved, with a decision trail.
  const exported = project(
    ID.exported,
    "Mock: Lighthouse keeper (exported)",
    "exported",
    45_000,
    180,
    now,
  );
  await repo.putProject(exported);
  await repo.putTimeline(
    exported.id,
    timeline(
      45_000,
      [
        [8000, 14000],
        [30000, 36000],
      ],
      false,
    ),
  );
  const exportedCues: StoredCue[] = [
    cue("e1", "shot-1", "Waves break against a white tower.", 1000, 2500, "approved", 0.95),
    cue(
      "e2",
      "shot-2",
      "The keeper climbs a spiral stair with a lamp.",
      16000,
      3500,
      "approved",
      0.9,
    ),
    cue("e3", "shot-3", "Dawn lights the empty gallery.", 38000, 2500, "approved", 0.91),
  ];
  for (const c of exportedCues) await repo.putCue(exported.id, c);
  for (const name of STAGE_NAMES) await repo.putStage(stage(exported.id, name, "done", now));
  for (const [i, c] of exportedCues.entries()) {
    await repo.appendDecision(
      exported.id,
      decision(`ed${i + 1}`, c.id, "approve", "draft", "approved", 170 - i * 5, now),
    );
  }

  // 4. Created: uploaded nothing yet.
  await repo.putProject(project(ID.created, "Mock: Empty project (created)", "created", 0, 5, now));

  // 5. Failed analysis: a stage failed with a coded error.
  const failed = project(
    ID.failed,
    "Mock: Bad upload (analysis failed)",
    "created",
    30_000,
    30,
    now,
  );
  await repo.putProject(failed);
  await repo.putRun(failed.id, {
    active: false,
    cancelRequested: false,
    startedAt: new Date(now.getTime() - 29 * 60_000).toISOString(),
    updatedAt: new Date(now.getTime() - 28 * 60_000).toISOString(),
  });
  await repo.putStage(stage(failed.id, "probe", "done", now));
  await repo.putStage(stage(failed.id, "shots", "failed", now, "E_FFMPEG"));
}

/**
 * Projects seeded for the Playwright journeys. Each mutating journey owns its own project, so tests
 * that run in parallel against the one local server do not approve the same cue at the same time.
 */
/** Starts e2e seeding and remembers the promise, so mockReady() waits for it. */
export function startSeedE2E(repo: BoothRepository): void {
  seeding = seedE2E(repo);
}

function e2eCue(id: string, status: StoredCue["status"], anchor: number): StoredCue {
  const text = status === "approved" ? "A door opens onto a quiet hall." : "A door opens.";
  return {
    id,
    shotId: "shot-1",
    text,
    anchor,
    duration: 900,
    status,
    confidence: 0.9,
    source: "shot",
    measuredHash: measureHash(text, "Joanna", 1),
    version: 1,
  };
}

async function e2eProject(
  repo: BoothRepository,
  id: string,
  title: string,
  status: StoredCue["status"],
  cueId: string,
  now: Date,
): Promise<void> {
  const made = project(id, title, "in-review", 60_000, 5, now);
  await repo.putProject({ ...made, voiceId: "Joanna", speakingRate: 1, cast: [] });
  await repo.putTimeline(id, timeline(60_000, [], false));
  await repo.putCue(id, e2eCue(cueId, status, 1000));
  for (const name of STAGE_NAMES) await repo.putStage(stage(id, name, "done", now));
}

/** One draft or approved cue per project, all stages done. No AWS call and no pipeline run. */
export async function seedE2E(repo: BoothRepository, now: Date = new Date()): Promise<void> {
  for (const browser of E2E_BROWSERS) {
    await e2eProject(
      repo,
      E2E_PROJECT_IDS.review[browser],
      `E2E review ${browser}`,
      "draft",
      "c1",
      now,
    );
    await e2eProject(
      repo,
      E2E_PROJECT_IDS.keyboard[browser],
      `E2E keyboard ${browser}`,
      "draft",
      "c1",
      now,
    );
  }
  await e2eProject(repo, E2E_PROJECT_IDS.schedule, "E2E schedule", "draft", "c1", now);
  await e2eProject(repo, E2E_PROJECT_IDS.export, "E2E export", "approved", "c1", now);
}

/** Storage that holds nothing and signs nothing real. Links point at a local placeholder path. */
export function mockStorage(): ObjectStorage {
  return {
    async presignUpload({ key }) {
      return `/mock-upload/${encodeURIComponent(key)}`;
    },
    async presignDownload(key) {
      return `/mock/clip.webm?key=${encodeURIComponent(key)}`;
    },
    async exists() {
      return false;
    },
    async putText() {},
    async deletePrefix() {},
  };
}

export { DEFAULT_SCHEDULER_CONFIG };
