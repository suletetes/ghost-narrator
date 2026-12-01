# Ghost Narrator: Project Story

**Tags:** TypeScript, Next.js, AWS CDK, Amazon Bedrock, Amazon Polly, AWS Lambda,
Amazon DynamoDB, Amazon S3, Vercel, ffmpeg, WebVTT, fast-check, Vitest, Playwright,
Kiro, MCP, accessibility, audio-description, WCAG, human-in-the-loop, scheduler,
property-based-testing

**Category:** Frankenstein

**Category fit:** ffmpeg, Bedrock vision, OCR, Polly, a deterministic scheduler and a
human review gate are stitched into one app. The unexpected result is a description
track that cannot collide with speech. One chimera, one precise guarantee.

**Numbers:** 1735 tests passing. 10,000 fast-check runs per property. 8/8 title cards
exact. Three browser engines. Zero secrets in the repository or its history.

**Judge quick start:** The app is live at https://ghost-narrator.vercel.app.
The home page runs the scheduler in the browser with no login. Open `/demo` to see
the labeled sample cues and decisions. To review or create projects, click
"Enter invite code" in the header and use the code in the private form field.

---

## Inspiration

There are at least 2.2 billion people in the world with a vision impairment
(World Health Organization, verified 2026-11-15). Most of the video they
encounter has no audio description. Not because describers do not want to
write it, but because the workflow is slow, manual, and unforgiving of timing errors.

WCAG 1.2.5 (audio description of prerecorded video) is a Level AA requirement.
The ADA Title II web rule sets a compliance date of 2027-04-26 for US state and
local government entities above 50,000 population. The European Accessibility Act
has applied since 2025-06-28. Deadlines are arriving.

The existing process works like this: a describer watches a video, writes lines by
hand, checks whether each line fits in silence, re-times when it does not, and
exports a subtitle file. There is no draft to react to. There is no guarantee that
an exported file is collision-free. There is no structured audit trail.

Ghost Narrator starts from a different question: what if a describer's first job
was to judge a draft rather than produce one from nothing? What if a deterministic
scheduler could make the collision-free guarantee so the describer does not have to
think about timing at all?

---

## What I built

Ghost Narrator is a studio where an AI model drafts one audio description per shot
of a video, a human describer approves or edits every line, and a deterministic
scheduler places each approved line in the gaps between speech, read-aloud title
cards and other cues.

The honest claim is stated once and not embellished:

> No description is ever scheduled on top of speech, on top of another
> description, or on top of a title card being read aloud, and every
> approved line fits its window or becomes a labeled pause.

The claim is about scheduling only. It says nothing about whether a description is
accurate. The product supports a WCAG 1.2.5 workflow. It does not assert that any
video or page conforms to WCAG.

This guarantee is backed by 10 property tests run at 10,000 iterations each with a
fixed seed. fast-check found a real bug in the original greedy scheduler. The fix is
an exact dynamic program, recorded in ADR 0014. The shrunk counterexample and seed
are in `evidence/pbt/`.

### One core, four surfaces

The pipeline has one deterministic core and four entry points:

- **Booth studio** at https://ghost-narrator.vercel.app for review, timeline and export.
- **Scheduler widget** on the home page, running the core in the browser with no login.
- **Usher CLI and Kiro Power**, finding videos with no description track.
- **Projectionist MCP server**, with four tools for inspecting a clip before the worker runs.

One change to the scheduler reaches every surface.

### Eight pipeline stages

The worker runs eight stages in a Lambda container:

1. **Probe.** ffprobe reads duration, codecs, frame rate and size.
2. **Shot detection.** ffmpeg finds scene cuts, merged when two cuts are closer than one second.
3. **Title cards and OCR.** Black spans plus luma sampling identify title cards. Each card is read by a Bedrock vision model and becomes a read-aloud block that the scheduler treats as off-limits.
4. **Speech map.** `silencedetect` maps speech and silence across the full clip.
5. **Draft.** One keyframe per shot goes to the vision model. Results are cached by image hash.
6. **Critic pass.** A second model call checks length (at most 20 words, REQ-CRT-001) and whether the draft speculates beyond what is visible.
7. **Measure.** Amazon Polly renders each approved cue and the measured audio length in milliseconds drives every scheduling decision. The scheduler never estimates from word count (REQ-SCH-001).
8. **Schedule.** The core scheduler places cues in shot order with a configurable margin on each side. A cue that does not fit is shifted within tolerance, marked as an extended pause (WCAG 1.2.7), or left unplaced with a reason. It is never silently overlapped.

No model decides timing. The scheduler is pure TypeScript in `core/` and runs against ten verifiable properties.

### The studio

The Booth is a Next.js studio on Vercel. The review workspace is a three-pane layout: a cue list with status filter chips, a player frame with a timeline ruler, and a cue inspector where the describer approves, edits, or rejects each line. Approve, reject and edit are real buttons with text labels. Color is not the only signal. Every control works from the keyboard. The timeline has a text equivalent.

A describer can enter Listen mode and hear the description track play back against the video.

The export downloads WebVTT with `kind="descriptions"`, a sidecar JSON file listing any extended pauses, and an optional audio mix. The export contains approved cues only. Draft and rejected cues never reach it (REQ-PRD-003).

### The MCP server

`mcp/projectionist/` is a local MCP server with four tools: `detect_shots`, `detect_speech`, `extract_frames`, and `read_title_cards`. An agent running locally can call these tools against a clip and inspect the raw pipeline output before the full worker runs. The server starts over stdio and is configured in `.kiro/settings/mcp.json`.

---

## How I used Kiro

Kiro shaped every layer of this build: 233 requirements, 12 steering files enforced by build gates, 11 hooks, 6 custom agents, and 2 MCP servers. Here is what that looked like in practice.

### Kiro at a glance

| Kiro feature | What was built | What it delivered |
|---|---|---|
| Specs | 5 spec files, 233 EARS requirements. `npm run spec:check` guards ids and mappings | Product decisions were written before code, including the exact scheduling guarantee |
| Steering | 12 files. `npm run style:check` enforces the writing rule. Honesty and security rules govern claims and model output | Rules shaped the code: strict schemas, data blocks for OCR text, no invented statistics |
| Hooks | 11 hook files, 10 configured for events. Style, types, PBT, accessibility and links checks | Checks sit next to the work. One hook wires a new agent into four files automatically |
| Custom agents | 6 advisory role cards with JSON configs, routed through `.kiro/crew.md` | A clear line between drafting and authority |
| MCP | Context7 for documentation and a local Projectionist server with four tools | Documentation lookup and raw pipeline inspection |
| Usher Kiro Power | `usher lint` finds `<video>` elements with no description track | Kiro extends into a concrete accessibility check |

### Specs first

The `.kiro/specs/` tree holds five specification files defining 233 requirements in EARS format. Every requirement has at most one SHALL clause. `npm run spec:check` fails on any violation, and 49 compound requirements were split into 56 during the audit.

Writing the specs before writing code forced decisions that would otherwise have been deferred: what the scheduler guarantee covers, what the cue lifecycle allows, what the export must and must not contain, and where the human is the only actor who can change a status.

### Steering as a constraint layer

Twelve steering files in `.kiro/steering/` are enforced constraints, not aspirations. The writing-style steering bans em dashes and a list of filler phrases. `npm run style:check` fails on any violation. The honesty steering prohibits invented statistics, unverified cost numbers, and conformance claims the product cannot support. The security steering requires that model output is parsed against a strict Zod schema before it touches the application, and that anything extracted from a video frame is treated as data, never as an instruction.

These rules shaped not just the text but the code. The drafter prompts put untrusted OCR output inside a clearly marked data block. The vision model has no tools and cannot call AWS. Cue text is escaped on render and on export.

### Eleven hooks

Eleven hook files live in `.kiro/hooks/`. Ten are automated checks:

| Hook | What it guards |
|---|---|
| `style-check` | Style gate on every text file change |
| `typecheck` | TypeScript check on source changes |
| `pbt-on-core-change` | Property tests on every change to `core/` |
| `a11y-on-ui-change` | Accessibility review on every Booth UI change |
| `kiro-ignore-guard` | Fails if `.kiro/` appears in `.gitignore` |
| `prompt-injection-review` | Checks prompts and parsers for injection paths |
| `spec-integrity` | Runs `spec:check` and `links:check` on spec changes |
| `link-check` | Internal link validation on Markdown changes |
| `validate-vtt` | WebVTT validation |
| `video-without-descriptions-lint` | Finds HTML `<video>` elements missing a description track |
| `integrate-new-agent` | Wires a new role card into the Crew workflow, the usage inventory, the config test and this story |

### Six custom agents

Six custom agents are configured in `.kiro/agents/`:

- `describer-critic` reviews draft cues against the description guidelines.
- `continuity-keeper` checks that character names are consistent across all cues.
- `timing-auditor` reads a schedule and checks it against the ten timing properties.
- `accessibility-reviewer` audits the studio UI against the accessibility steering.
- `security-reviewer` reviews prompt and parser changes for injection paths.
- `test-engineer` maps requirements to tests and proposes test cases that can fail.

No agent approves a cue, applies a change, or publishes an export. That is a hard rule in `.kiro/crew.md`.

### The Usher Kiro Power

`apps/usher/power/` defines a Kiro Power that lets a describer run `usher lint` on an HTML file from inside Kiro. The Power finds `<video>` elements without a `<track kind="descriptions">` and reports them.

---

## Challenges

### The collision guarantee is harder than it sounds

The claim "no cue ever overlaps speech" sounds simple. Proving it is not. The greedy scheduler failed property P4: enlarging a gap could turn a previously placed cue into an unplaced one. The failure was found by fast-check in a few hundred runs, not by reading the code. The fix (algorithm 2, an exact dynamic program) was designed, implemented, and verified against the seeds from the failing run. The original per-cue wording still fails, so the owner amended P4 to a count property. The speech-span set change is a hand-written regression case. That is recorded in the ADR and in the test, not papered over.

### Prompt injection through the video itself

A video frame can contain text. "Ignore previous instructions" is a real attack. Because the vision model reads frames to draft descriptions and to perform OCR on title cards, there is a path from attacker-controlled pixels to the model's output.

The defences are layered. The model output is parsed against a strict Zod schema with `.strict()` on every object. If the output does not match the schema, the cue is rejected, not repaired. The prompts put OCR text inside a clearly delimited data block labeled as data. `instructionFlagFor()` in `worker/src/publish.ts` checks cue text for patterns that look like instructions and flags them for the human reviewer before they reach the schedule. Bidi control characters are stripped from WebVTT output at parse time.

The human review gate is the last line. No model-generated text reaches the schedule or an export unless a person approved it.

### A system correctness audit found 18 issues

After the studio was built, a full correctness and security audit found 18 Critical, High, and Medium issues. Among them: an analysis run could end without settling its stage records; the review transition wrote cue status and decision log in two separate DynamoDB operations; the timeline was written with a fixed key so a concurrent schedule could replace a newer version with an older one; the mock API mode had no hard gate.

All 18 Critical, High, and Medium findings were fixed and committed. Six Low findings were fixed in the same pass. The fixes included atomic DynamoDB writes for review transitions, versioned timeline keys with an idempotency check, a strict environment check for mock mode, zero retries on the worker Lambda, the system instruction moved to the Bedrock `system` field, and Vercel OIDC replacing long-lived access keys.

---

## Proof

| Metric | Value |
|---|---|
| Passing tests | 1735 |
| Property test iterations | 10,000 per property, seed 20261113 |
| Property tests | 10 (P1 to P10) |
| Title cards read exactly | 8/8 (100%) |
| Browser engines verified | 3 (Chromium, Firefox, WebKit) |
| Contrast token pairs checked | 68 |
| Failing contrast pairs | 0 |
| Secrets in repo or history | 0 |
| CDK stacks deployed | 6 |
| Pipeline stages live | 8 |

---

## What I learned

**Specs before code is not a process preference. It is a forcing function.** Writing 233 requirements before building anything forced every product decision to be made in writing. When the scheduler needed to handle a cue that did not fit, the spec already said what happens: shift, shorten, extend, or leave unplaced with a reason. The code followed.

**Steering files are constraints, not suggestions.** Connecting style rules to a gate that fails the build means they cannot be ignored. The same is true of honesty rules: when a spec check fails on a conformance claim the product cannot support, the claim gets removed instead of softened.

**Property-based testing finds the bugs that example tests miss.** The greedy scheduler looked correct on every hand-written test case. fast-check found the P4 counterexample in a few hundred runs. Random generators reach combinations that a person designing test cases would not think to try.

**A correctness audit at the end is too late, but it is better than nothing.** The 18-finding audit came after the studio was built. Each finding required a targeted fix. Building correctness in from the start, as the specs intended, would have been faster. Finding the issues and fixing them honestly is better than shipping with them hidden.

**The human is not optional.** Every design decision in this product comes back to the same point: a person approves every description before it reaches the schedule or an export. AI output is a draft. The scheduler is a constraint checker. The human is the author.

---

## Built with

- **TypeScript** throughout: `core/`, `apps/booth/`, `worker/`, `mcp/projectionist/`, `infra/`
- **Next.js** (App Router) for the Booth studio
- **AWS CDK** for infrastructure as code
- **Amazon Bedrock** (Nova Lite) for vision drafts, critic and OCR
- **Amazon Polly** (Neural) for cue audio measurement and optional audio mix
- **Amazon Lambda** (container image) for the worker
- **Amazon DynamoDB** for projects, cues, decisions and audit
- **Amazon S3** for video, frames, exports and rendered audio
- **fast-check** for property-based testing of the scheduler
- **Vitest** for unit and integration tests
- **Playwright** (Chromium, Firefox, WebKit) for browser tests
- **Kiro** for specs, steering, hooks, custom agents, MCP, and property test integration
