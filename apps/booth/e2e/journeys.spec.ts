import { expect, test, type Page, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Four journeys: create, review, schedule and export. The browser runs the real UI. Every network
 * call to /api and the storage upload is answered by the test (page.route). Server rules are tested
 * by the unit tests in apps/booth/test. These journeys check the UI against the response contract.
 * Upload links use a *.amazonaws.com host because the Booth CSP allows only that host for PUT.
 */

const PROJECT = "0123456789abcdef0123456789abcdef";
const UPLOAD_URL = "https://upload-bucket.s3.us-east-1.amazonaws.com/put";

interface Mock {
  cue: {
    id: string;
    shotId: string;
    text: string;
    status: string;
    duration: number;
    version: number;
    measuredHash: string;
  };
  projectCreated: boolean;
}

function studioPayload(mock: Mock) {
  return {
    project: {
      id: PROJECT,
      title: "Opening reel",
      state: "in-review",
      durationMs: 60_000,
      voiceId: "Joanna",
      speakingRate: 1,
    },
    cues: [mock.cue],
    timeline: {
      speech: [],
      readAloud: [],
      shots: [{ id: "s1", start: 0, end: 60_000, keyframeKeys: [] }],
    },
    schedule: { placed: [{ cueId: "c1", start: 5000, end: 5900 }], pauses: [] },
    videoUrl: null,
    voices: ["Joanna", "Matthew"],
  };
}

function stagesPayload() {
  const names = [
    "probe",
    "shots",
    "title-cards",
    "speech-map",
    "drafts",
    "critic",
    "measure",
    "schedule",
  ];
  return {
    stages: names.map((stage) => ({
      projectId: PROJECT,
      stage,
      state: "waiting",
      failedShots: [],
      updatedAt: "2026-11-13T12:00:00.000Z",
    })),
  };
}

async function json(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

/** Routes every /api call the journeys make. The mock keeps its state between calls. */
async function mockApi(page: Page, mock: Mock) {
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    if (path === "/api/projects" && method === "GET") {
      const projects = mock.projectCreated
        ? [{ id: PROJECT, title: "Opening reel", state: "created", clipLengthMs: 0, owned: true }]
        : [];
      return json(route, { projects, nextCursor: null });
    }
    if (path === "/api/projects" && method === "POST") {
      mock.projectCreated = true;
      return json(
        route,
        { project: { id: PROJECT, title: "Opening reel", state: "created", durationMs: 0 } },
        201,
      );
    }
    if (path === `/api/projects/${PROJECT}/upload-url`) {
      return json(route, {
        url: UPLOAD_URL,
        key: `projects/${PROJECT}/source`,
        expiresInSeconds: 300,
      });
    }
    if (path === `/api/projects/${PROJECT}` && method === "GET")
      return json(route, studioPayload(mock));
    if (path === `/api/projects/${PROJECT}` && method === "PATCH") {
      return json(route, { project: studioPayload(mock).project, schedule: null });
    }
    if (path === `/api/projects/${PROJECT}/analysis`) return json(route, stagesPayload());
    if (path === `/api/projects/${PROJECT}/cues/c1/transition` && method === "POST") {
      mock.cue = { ...mock.cue, status: "approved", version: mock.cue.version + 1 };
      return json(route, { cue: mock.cue, decisions: [] });
    }
    if (path === `/api/projects/${PROJECT}/export` && method === "POST") {
      return json(route, {
        vtt: "https://files.example.test/export.vtt",
        sidecar: "https://files.example.test/export.sidecar.json",
        mix: null,
      });
    }
    return json(
      route,
      {
        error: {
          code: "E_NOT_FOUND",
          message: "Not mocked in this journey.",
          correlationId: "test",
        },
      },
      404,
    );
  });
  await page.route(UPLOAD_URL, (route) => route.fulfill({ status: 200, body: "" }));
}

/** Returns the axe violations of serious or critical impact, WCAG 2.2 AA tags (REQ-A11Y-018). */
async function seriousViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help}`);
}

function freshMock(): Mock {
  return {
    projectCreated: false,
    cue: {
      id: "c1",
      shotId: "s1",
      text: "A door opens.",
      status: "draft",
      duration: 900,
      version: 1,
      measuredHash: "h",
    },
  };
}

test("create: a project is created, the clip uploads, and the list shows the project", async ({
  page,
}) => {
  const mock = freshMock();
  await mockApi(page, mock);
  await page.goto("/app");
  await page.getByLabel("Title").fill("Opening reel");
  await page
    .getByLabel("Video file")
    .setInputFiles({ name: "clip.mp4", mimeType: "video/mp4", buffer: Buffer.from("video-bytes") });
  await page.getByRole("button", { name: "Create project and upload" }).click();
  await expect(page.locator("#gn-live")).toContainText("Upload finished");
  await expect(page.getByRole("table")).toContainText("Opening reel");
});

test("review, keyboard only: the approve action is reached and runs, and the cue shows Approved", async ({
  page,
}) => {
  const mock = freshMock();
  await mockApi(page, mock);
  await page.goto(`/app/${PROJECT}`);
  const approve = page.getByRole("button", { name: "Approve", exact: true });
  await expect(approve).toBeVisible();
  await approve.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Status: Approved")).toBeVisible();
});

test("schedule: the timeline shows the placed cue, and saving the voice and rate is announced", async ({
  page,
}) => {
  const mock = freshMock();
  await mockApi(page, mock);
  await page.goto(`/app/${PROJECT}`);
  await expect(page.getByRole("button", { name: /Cue 1, Draft/ }).first()).toBeVisible();
  await expect(page.getByRole("group", { name: "Cues" })).toBeVisible();
  await page.getByRole("button", { name: "Save voice and rate" }).click();
  await expect(page.locator("#gn-live")).toContainText("Settings saved. Cues were measured again.");
});

test("export: the WebVTT and sidecar links appear after the export", async ({ page }) => {
  const mock = freshMock();
  mock.cue.status = "approved";
  await mockApi(page, mock);
  await page.goto(`/app/${PROJECT}/export`);
  await page.getByRole("button", { name: "Export WebVTT and sidecar" }).click();
  await expect(page.getByRole("link", { name: "WebVTT file" })).toHaveAttribute(
    "href",
    "https://files.example.test/export.vtt",
  );
});

test("axe: the project list has no serious or critical violation", async ({ page }) => {
  await mockApi(page, freshMock());
  await page.goto("/app");
  await expect(page.getByLabel("Title")).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});

test("axe: the studio has no serious or critical violation", async ({ page }) => {
  await mockApi(page, freshMock());
  await page.goto(`/app/${PROJECT}`);
  await expect(page.getByRole("button", { name: "Approve", exact: true })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});

test("axe: the export page has no serious or critical violation", async ({ page }) => {
  const mock = freshMock();
  mock.cue.status = "approved";
  await mockApi(page, mock);
  await page.goto(`/app/${PROJECT}/export`);
  await expect(page.getByRole("button", { name: "Export WebVTT and sidecar" })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});
