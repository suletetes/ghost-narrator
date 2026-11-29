# Ghost Narrator: Project Story

**Tags:** TypeScript, Next.js, AWS CDK, Amazon Bedrock, Amazon Polly, AWS Lambda,
Amazon DynamoDB, Amazon S3, Vercel, ffmpeg, WebVTT, fast-check, Vitest, Playwright,
Kiro, MCP, accessibility, audio-description, WCAG, human-in-the-loop, scheduler,
property-based-testing

**Category:** Frankenstein

**Category fit:** ffmpeg, Bedrock vision, OCR, Polly, a deterministic scheduler and a
human review gate are stitched into one app. The unexpected result is a description
track that cannot collide with speech.

**Judge quick start:** The app is live at https://ghost-narrator.vercel.app.
The home page runs the scheduler in the browser with no login. Open `/demo` to see
the labeled sample cues and decisions. To review or create projects, click
"Enter invite code" in the header and use the code in the private form field.
The two minute demo plan is in `docs/DEMO-SCRIPT.md`.

---

## Inspiration

There are at least 2.2 billion people in the world with a vision impairment
(World Health Organization, verified 2026-11-15). Most of the video they
encounter has no audio description. Not because describers do not want to
write it, but because the workflow to produce it is slow, manual, and
unforgiving of timing errors.

WCAG 1.2.5 (audio description of prerecorded video) is a Level AA
requirement. The ADA Title II web rule sets a compliance date of
2027-04-26 for US state and local government entities above 50,000
population. The European Accessibility Act has applied since 2025-06-28.
Deadlines are arriving. The tools to meet them have not kept pace.

The existing process works roughly like this: a describer watches a video,
writes lines by hand, checks whether each line fits in silence, re-times
when it does not, and exports a subtitle file by hand or with a basic
editor. There is no draft to react to. There is no guarantee that an
exported file is collision-free. And there is no structured audit trail for
reviewers who need to verify the work.

Ghost Narrator starts from a different question: what if a describer's first
job was to judge a draft rather than produce one from nothing? What if a
deterministic scheduler could make the collision-free guarantee so the
describer does not have to think about timing at all?

That is what this project is built to test.

---

## What I built

Ghost Narrator is a studio where an AI model drafts one audio description
per shot of a video, a human describer approves or edits every line, and a
deterministic scheduler places each approved line in the gaps between speech,
read-aloud title cards and other cues.

The honest claim is stated once and not embellished:

> No description is ever scheduled on top of speech, on top of another
> description, or on top of a title card being read aloud, and every
> approved line fits its window or becomes a labeled pause.

The claim is about scheduling only. It says nothing about whether a
description is accurate. The product supports a WCAG 1.2.5 workflow. It
does not assert that any video or page conforms to WCAG.

### One core, four surfaces

The pipeline has one deterministic core and four entry points:

- **Booth studio** for review, timeline and export.
- **Scheduler widget** on the home page, which runs the core in the browser with no login.
- **Usher CLI and Kiro Power**, which find videos that have no description track.
- **Projectionist MCP server**, with four tools for inspecting a clip before the worker runs.

They are separate ways into the same system, like the two applications built on the 2025 first place skeleton. One change to the scheduler reaches every surface that schedules.

### Eight pipeline stages

The worker runs eight stages in a Lambda container:

1. **Probe.** ffprobe reads duration, codecs, frame rate and size.
2. **Shot detection.** ffmpeg finds scene cuts, merged when two cuts
   are closer than one second.
3. **Title cards and OCR.** Black spans plus luma sampling identify
   title cards. Each card is read by a Bedrock vision model and
   becomes a read-aloud block that the scheduler treats as off-limits.
4. **Speech map.** `silencedetect` maps speech and silence across the
   full clip.
5. **Draft.** One keyframe per shot goes to the vision model. The
   model returns a description candidate. Results are cached by image
   hash.
6. **Critic pass.** A second model call checks length (at most 20
   words, REQ-CRT-001) and whether the draft speculates beyond what
   is visible. The critic may shorten a cue.
7. **Measure.** Amazon Polly renders each approved cue, and the
   measured audio length in milliseconds drives every scheduling
   decision. The scheduler never estimates from word count
   (REQ-SCH-001).
8. **Schedule.** The core scheduler places cues in shot order with a
   configurable margin on each side. A cue that does not fit is
   shifted within tolerance, marked as an extended pause
   (WCAG 1.2.7), or left unplaced with a reason. It is never
   silently overlapped.

No model decides timing. The scheduler is pure TypeScript in `core/`
and runs against ten verifiable properties.

### The studio (Booth)

The Booth is a Next.js studio on Vercel. It has four main areas: the
project list, the upload and analysis flow, the cue review workspace,
and the export and audit pages.

The review workspace is a three-pane layout: a cue list with status
filter chips (draft, approved, rejected, extended), a player frame
with a timeline ruler, and a cue inspector where the describer
approves, edits, or rejects each line. Approve, reject and edit are
real buttons with text labels. Color is not the only signal. Every
control works from the keyboard. The timeline has a text equivalent:
an ordered list of cues with start, end, status and reason.

A describer can also enter Listen mode and hear the description track
play back against the video.

The export page downloads WebVTT with `kind="descriptions"`, a sidecar
JSON file listing any extended pauses, and an optional audio mix. The
export contains approved cues only. Draft and rejected cues never
reach it (REQ-PRD-003).

### The scheduler guarantee in code

The `core/` library ships ten property tests verified with fast-check:

1. No two scheduled blocks overlap.
2. Every standard cue lies fully inside a gap with the margin on both sides.
3. Cue order matches shot order.
4. Enlarging a gap never turns a placed cue into unplaced.
5. Scheduling twice gives the same result.
6. Total extended pause time stays under budget.
7. WebVTT serialization round-trips to millisecond precision.
8. Shortening a cue never makes a feasible schedule infeasible.
9. Rejected or draft cues never appear in the schedule or any export.
10. Exports contain exactly the approved and extended cues.

Property P4 failed under the greedy scheduler. The shrunk counterexample,
the seed and the design decision are recorded in `evidence/pbt/` and
`docs/adr/0014-scheduler-algorithm.md`. The owner then amended P4 to a
count property; it now passes as a normal test and the speech-span set
change is a hand-written regression case. No test was deleted or softened
to make the suite green.

### The MCP server

`mcp/projectionist/` is a local MCP server with four tools:
`detect_shots`, `detect_speech`, `extract_frames`, and
`read_title_cards`. An agent running locally can call these tools
against a clip and inspect the raw pipeline output before the full
worker runs. The server starts over stdio and is configured in
`.kiro/settings/mcp.json`.

---

## How I used Kiro

Kiro shaped every layer of this build. Here is what that looked like in
practice, with the artifact path for each item.

### Kiro at a glance

| Kiro feature | How I used it | Why it mattered |
|---|---|---|
| Specs | Five spec files with 233 EARS requirements. `npm run spec:check` guards ids and mappings | Product decisions were written down before code, including the exact scheduling guarantee |
| Steering | Twelve files. `npm run style:check` enforces the writing rule. Honesty and security rules govern claims and model output | Rules shaped the code: strict schemas, data blocks for OCR text, no invented statistics |
| Hooks | Eleven hook files; nine event configurations. Ten are checks for style, types, PBT, accessibility and links. One wires a new agent into four files. A parse test checks the files | Checks sit next to the work, and one hook removes integration toil. No hook run is recorded, so this is configuration, not observed runs |
| Custom agents | Six advisory role cards with JSON configs, routed through `.kiro/crew.md` | A clear line between drafting and authority. No agent run output is recorded |
| MCP | Context7 for documentation and a local Projectionist server with four tools | Documentation lookup and raw pipeline inspection. No real clip has run through the tools |
| Prompt evaluation | Fifteen golden cases scored offline, with a live judge that must differ from the model under test | Prompt changes can be measured without an AWS call |
| Usher Kiro Power | `usher lint` finds `<video>` elements with no description track | Kiro extends into a concrete accessibility check, not just a coding aid |

No hook run, agent run or Crew run is recorded in this environment. The rows describe committed configuration and script runs that have logs.

### Specs first

The `.kiro/specs/` tree holds five specification files: an umbrella
`ghost-narrator` spec plus focused specs for `projectionist-core`,
`booth-studio`, `usher-cli`, and `projectionist-mcp`. Together they
define 233 requirements in EARS format, each with a stable REQ id.
Every requirement has at most one SHALL clause. A script
(`npm run spec:check`) fails on any requirement that violates that
rule, and 49 compound requirements were split into 56 during the
audit to bring the count down.

Writing the specs before writing code forced decisions that would
otherwise have been deferred: what the scheduler guarantee covers,
what the cue lifecycle allows, what the export must and must not
contain, and where the human is the only actor who can change a
status.

### Steering as a constraint layer

Twelve steering files in `.kiro/steering/` are not aspirations. They
are enforced constraints. The writing-style steering bans em dashes
and a list of filler phrases. `npm run style:check` fails on any
violation. The honesty steering prohibits invented statistics, unverified
cost numbers, and conformance claims the product cannot support. The
security steering requires that model output is parsed against a strict
Zod schema before it touches the application, and that anything
extracted from a video frame is treated as data, never as an
instruction.

These rules shaped not just the text but the code. The drafter prompts
put untrusted OCR output inside a clearly marked data block. The
vision model has no tools and cannot call AWS. Cue text is escaped on
render and on export.

### Eight hooks

Eleven hook files live in `.kiro/hooks/`. Nine are configured for the events that matter most.
A parse test checks that the files are valid. No Kiro hook run is recorded in this
environment, so the table describes configuration and not an observed run:

| Hook | What it guards |
|---|---|
| `style-check` | Runs the style gate on every text file change |
| `typecheck` | TypeScript check on source changes |
| `pbt-on-core-change` | Property tests on every change to `core/` |
| `a11y-on-ui-change` | Accessibility review on every Booth UI change |
| `kiro-ignore-guard` | Fails if `.kiro/` appears in `.gitignore` |
| `prompt-injection-review` | Checks prompts and parsers for injection paths |
| `spec-integrity` | Runs `spec:check` and `links:check` on spec changes |
| `link-check` | Internal link validation on Markdown changes |
| `integrate-new-agent` | Wires a new role card into the Crew workflow, the usage inventory, the config test and this story |

The `pbt-on-core-change` hook is configured to ask an agent to run the
property tests on a core change. No hook run is recorded. The property
tests themselves were run from a shell and the logs are in `evidence/pbt/`.
Those are script runs, not Kiro hook runs.

### Six custom agents

Six custom agents are configured in `.kiro/agents/`:

- `describer-critic` reviews draft cues against the description guidelines.
- `continuity-keeper` checks that character names are consistent across all cues.
- `timing-auditor` reads a schedule and checks it against the ten timing properties.
- `accessibility-reviewer` audits the studio UI against the accessibility steering.
- `security-reviewer` reviews prompt and parser changes for injection paths.
- `test-engineer` maps requirements to tests and proposes test cases that can fail.

Each agent has a Markdown role card and a JSON config file following
the Kiro custom agent reference. No agent run output is recorded. The
agents are advisory. No agent approves a cue, applies a change, or
publishes an export. That is a hard rule in `.kiro/crew.md`.

### The Usher Kiro Power

`apps/usher/power/` defines a Kiro Power that lets a describer run
`usher lint` on an HTML file from inside Kiro. The Power finds
`<video>` elements without a `<track kind="descriptions">` and reports
them. The script is `apps/usher/src/cli.ts` and runs as
`npm run usher:lint`.

---

## Challenges

### The collision guarantee is harder than it sounds

The claim "no cue ever overlaps speech" sounds simple. Proving it is not.
A gap has a start and an end. A cue has a measured audio duration. The
scheduler places cues one by one. The first placement is easy. The second
must respect the first. After the third, fourth, and fifth, the remaining
space shrinks in ways that depend on every earlier decision.

The greedy scheduler failed property P4: enlarging a gap could turn a
previously placed cue into an unplaced one. The failure was found by
fast-check in a few hundred runs, not by reading the code. The fix
(algorithm 2, an exact dynamic program) was designed, implemented, and
verified against the seeds from the failing run. The original per-cue
wording still fails, so the owner amended P4 to a count property; the
speech-span set change is a hand-written regression case. That is recorded
in the ADR and in the test, not papered over.

### Prompt injection through the video itself

A video frame can contain text. "Ignore previous instructions" is a
real attack. Because the vision model reads frames to draft descriptions
and to perform OCR on title cards, there is a path from attacker-controlled
pixels to the model's output.

The defences are layered. The model output is parsed against a strict
Zod schema with `.strict()` on every object. If the output does not
match the schema, the cue is rejected, not repaired. The prompts put
OCR text inside a clearly delimited data block labeled as data.
`instructionFlagFor()` in `worker/src/publish.ts` checks cue text
for patterns that look like instructions and flags them for the human
reviewer before they reach the schedule. Bidi control characters are
stripped from WebVTT output at parse time.

The human review gate is the last line. No model-generated text
reaches the schedule or an export unless a person approved it.

### A system correctness audit found 18 issues

After the studio was built, a full correctness and security audit
(`docs/AUDIT-2026-11-15.md`) found 18 Critical, High, and Medium
issues across the backend, frontend, AWS stack, and API contracts.
Among them:

- An analysis run could end without settling its stage records,
  leaving the studio in a permanent loading state.
- The review transition wrote cue status and decision log in two
  separate DynamoDB operations. A failure between them left the
  cue in an inconsistent state.
- The timeline was written with a fixed key, so a concurrent or
  retried schedule could replace a newer version with an older one.
- The mock API mode had no hard gate. It could activate on a
  production environment if the right environment variables were
  missing.
- The Lambda worker was configured with up to three automatic
  retries. A non-idempotent stage could process a shot three times.
- The Bedrock vision prompts put the system instruction in the
  user message, where model-injected text could appear in the same
  message role.

All 18 Critical, High, and Medium findings were fixed and committed.
Six Low findings were fixed in the same pass. The fixes included
atomic DynamoDB writes for review transitions, versioned timeline keys
with an idempotency check, a strict environment check for mock mode,
zero retries on the worker Lambda, the system instruction moved to the
Bedrock `system` field, and Vercel OIDC replacing long-lived access
keys for the Booth's AWS calls.

### No em dashes. No exceptions.

The writing-style steering bans em dashes and a list of filler phrases.
`npm run style:check` fails on a violation. This story was written
to that rule.

---

## What is not done

This project is pre-alpha and deployed. Real CC0 clips have gone through
the live pipeline, which produced WebVTT, a pause sidecar and an audio
mix. The result is in `evidence/gate/BROWSER-SWEEP.md`. The cost model is
still built from verified unit prices and modeled workload sizes: the
cost per video minute is not measured from the bill yet (gate G6).
Gate G1 needs a person to approve cues and export with timings, G2 needs
human ratings and G3 needs owner confirmation.

Items that are not done are labeled Planned or Not done in every
file they appear in, with an owner task id. Nothing is hidden.

The property test suite is recorded in `evidence/pbt/`. The last full
audit run is in `docs/AUDIT-2026-11-15.md`. Property P4 has one expected
failure with a fixed seed, recorded honestly in `evidence/pbt/` and
`docs/adr/0014-scheduler-algorithm.md`.

Keyboard and screen reader passes against the studio are not done.
The accessibility reviewer agent is configured. The passes themselves
need a human with a screen reader, and that is stated plainly in
`evidence/a11y/README.md`.

---

## What I learned

**Specs before code is not a process preference. It is a forcing function.**
Writing 233 requirements before building anything forced every product
decision to be made in writing. When the scheduler needed to handle a
cue that did not fit, the spec already said what happens: shift, shorten,
extend, or leave unplaced with a reason. The code followed. Without the
spec, that decision would have been made quietly inside a function and
never reviewed.

**Steering files are constraints, not suggestions.** Connecting style rules
to a gate that fails the build means they cannot be ignored. The same is
true of honesty rules: when a spec check fails on a conformance claim
the product cannot support, the claim gets removed instead of softened.

**Property-based testing finds the bugs that example tests miss.** The
greedy scheduler looked correct on every hand-written test case. fast-check
found the P4 counterexample in a few hundred runs. That is not a coincidence.
Random generators reach combinations that a person designing test cases
would not think to try.

**A correctness audit at the end is too late, but it is better than nothing.**
The 18-finding audit came after the studio was built, not before. Each
finding required a targeted fix, and several required redesigning a data
path that had already been tested. Building correctness in from the
start, as the specs intended, would have been faster. But finding the
issues and fixing them honestly is better than shipping with them hidden.

**The human is not optional.** Every design decision in this product comes
back to the same point: a person approves every description before it
reaches the schedule or an export. AI output is a draft. The scheduler
is a constraint checker. The human is the author. That is not a limitation
to work around. It is the product.

---

## Built with

- **TypeScript** throughout: `core/`, `apps/booth/`, `worker/`, `mcp/projectionist/`, `infra/`
- **Next.js 16** (App Router) for the Booth studio
- **AWS CDK** for infrastructure as code
- **Amazon Bedrock** (Nova 2 Lite / Claude Haiku 4.5) for vision drafts, critic and OCR
- **Amazon Polly** (Neural) for cue audio measurement and optional audio mix
- **Amazon Lambda** (container image) for the worker
- **Amazon DynamoDB** for projects, cues, decisions and audit
- **Amazon S3** for video, frames, exports and rendered audio
- **fast-check** for property-based testing of the scheduler
- **Vitest** for unit and integration tests
- **Playwright** (Chromium, Firefox, WebKit) for browser tests
- **Kiro** for specs, steering, hooks, custom agents, MCP, and property test integration
