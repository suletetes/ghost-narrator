# Ghost Narrator

**Tags:** TypeScript, Next.js, AWS CDK, Amazon Bedrock, Amazon Polly, AWS Lambda, Amazon DynamoDB, Amazon S3, Vercel, ffmpeg, WebVTT, fast-check, Vitest, Playwright, Kiro, MCP, accessibility, audio-description, WCAG, human-in-the-loop, scheduler, property-based-testing

**Category:** Frankenstein

**Category fit:** Ghost Narrator stitches together ffmpeg shot detection, Bedrock vision drafting, OCR title-card reading, Polly audio measurement, a pure-TypeScript deterministic scheduler, and a human review gate into one coherent studio. No single part of that stack was designed to become an audio description tool. Together they produce a description track with one property that none of them could achieve alone: it cannot collide with speech.

**Key numbers:** 1735 tests passing across seven layers. 10,000 fast-check iterations per property. 8 of 8 live title cards read exactly. Three browser engines verified. Zero secrets in the repository or its 900+ commit history.

**Judge quick start:** Live at **https://ghost-narrator.vercel.app**. The home page scheduler widget runs the core in the browser with no login. Open `/demo` for labeled sample cues, statuses and decisions. Click **Enter invite code** in the header and use the code from the private Devpost field to unlock full project creation and cue review.

---

## The problem

2.2 billion people have a vision impairment (World Health Organization, verified 2026-11-15). Most of the video they encounter has no audio description. The existing production workflow requires a describer to watch a video, write lines by hand, verify each line fits a silent gap, re-time when it does not, and repeat. There is no AI draft to react to. There is no structural guarantee that the finished file is collision-free. There is no audit trail a reviewer can inspect.

Compliance deadlines make this urgent. WCAG 1.2.5 (audio description of prerecorded video) is a Level AA requirement. The ADA Title II web rule sets a compliance date of 2027-04-26 for US state and local government entities. The European Accessibility Act has applied since 2025-06-28. The tools to meet those requirements have not kept pace with the need.

Ghost Narrator changes the first question the describer has to answer. Instead of "what do I write and where does it go?", it becomes: "is this draft right?" The timing problem is solved before the describer opens the editor.

---

## What Ghost Narrator does

Ghost Narrator is a studio where an AI model drafts one audio description per shot of a video, a human describer approves or edits every line, and a deterministic scheduler places each approved line in the gaps between speech, read-aloud title cards and other cues.

The claim is stated precisely and not embellished:

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

That claim covers placement only. It says nothing about whether a description is accurate. The product supports a WCAG 1.2.5 (audio description, prerecorded) workflow. It does not assert that any video or page conforms to WCAG.

This guarantee is backed by 10 property tests run at 10,000 iterations each with a fixed random seed using fast-check. When the original greedy scheduler was tested against property P4, fast-check found a counterexample: a 5312 ms cue pushed one millisecond past a boundary, making a previously placed cue unplaced. The fix is an exact dynamic program. The shrunk counterexample, the seed and the design decision are recorded in ADR 0014 and `evidence/pbt/`. No test was softened or deleted.

---

## Architecture

### One core, four surfaces

The same deterministic scheduler is accessible through four entry points.

| Surface | What it offers |
|---|---|
| **Booth studio** at ghost-narrator.vercel.app | Full review, timeline ruler, cue inspector, listen mode, WebVTT export |
| **Browser scheduler widget** | Runs the core in the browser with no login, from the home page |
| **Usher CLI and Kiro Power** | `usher lint` finds HTML pages with `<video>` elements missing a description track |
| **Projectionist MCP server** | Four local tools: `detect_shots`, `detect_speech`, `extract_frames`, `read_title_cards` |

One change to `core/` reaches every surface.

### Eight pipeline stages

The worker runs in a Lambda container. Each stage writes its output to DynamoDB, so a failed run keeps every stage it already finished.

| Stage | What happens |
|---|---|
| **1. Probe** | ffprobe reads duration, codecs, frame rate and size |
| **2. Shot detection** | ffmpeg finds scene cuts. Cuts within one second are merged |
| **3. Title cards and OCR** | Black-span and luma detection finds title cards. Bedrock vision reads each one and creates a read-aloud block the scheduler treats as off-limits |
| **4. Speech map** | `silencedetect` maps where speech and silence occur across the full clip |
| **5. Draft** | One keyframe per shot goes to the vision model. Results are cached by image hash |
| **6. Critic** | A second model call checks length (20-word cap) and whether the draft speculates beyond what is visible |
| **7. Measure** | Amazon Polly renders each approved cue. The measured audio length in milliseconds drives every scheduling decision. Word count is never used |
| **8. Schedule** | The core scheduler places cues in shot order with a configurable margin on each side. A cue that does not fit is shifted within tolerance, marked as an extended pause (WCAG 1.2.7), or left unplaced with a reason. No collision is ever silently accepted |

### The studio

The Booth is a Next.js studio deployed on Vercel. The review workspace has three panes: a cue list with status filters (draft, approved, rejected, extended), a player frame with a timeline ruler and lane key, and a cue inspector. Approve, reject and edit are real buttons with text labels. Color is not the only signal. Every action works from the keyboard. The timeline has a text equivalent: an ordered list of speech spans, read-aloud blocks and cues.

Listen mode plays the description track back against the video through per-cue Polly audio. The export produces WebVTT with `kind="descriptions"`, a sidecar JSON file listing any extended pauses, and an optional audio mix. Only approved and extended cues reach the export. Draft and rejected lines never appear.

### Infrastructure

Six CDK stacks are deployed in `us-east-1`:

- **Storage stack**: private S3 bucket with lifecycle rules for regenerable media.
- **Data stack**: single DynamoDB table with TTL, versioned timeline writes and append-only audit log.
- **Budgets stack**: two monthly budget alarms at $25 and $50.
- **Worker stack**: Lambda container with static ffmpeg 7.0.2, 2048 MB memory, no async retry, failed events to SQS.
- **BoothAccess stack**: Vercel OIDC role scoped to the table, bucket prefixes and the worker function only.
- **Deploy stack**: GitHub OIDC role for CI. No long-lived access key anywhere.

---

## How Kiro shaped every layer

Kiro was not used as an autocomplete tool. It was used as a contract execution environment. Here is what that produced.

### 233 requirements before a line of product code

The `.kiro/specs/` folder holds five specification files in EARS format:

- `ghost-narrator` (umbrella): 233 requirements across the full product
- `projectionist-core`: the scheduler and codec properties
- `booth-studio`: the UI and API contracts
- `usher-cli`: the CLI and Kiro Power
- `projectionist-mcp`: the four MCP tools

`npm run spec:check` runs on every commit and fails on a duplicate requirement id, an undefined id in the traceability table, a missing SHALL/SHOULD/MAY keyword, or a weasel-word phrase. Writing the requirements first forced every architectural decision into writing before the code existed. The scheduler guarantee, the cue lifecycle, the export contract, and the rule that only a human can change a cue status are all in the specs. The code follows them.

### 12 steering files as build gates

Twelve steering files in `.kiro/steering/` are enforced constraints, not guidelines. The writing-style file bans em dashes, en dashes used as dashes, and a list of AI filler phrases. `npm run style:check` enforces it, and the pre-commit hook runs it on every commit. The honesty file prohibits invented statistics, unverified cost numbers, and conformance claims the product cannot support. The security file requires strict Zod parsing of model output and treats anything extracted from a video frame as data, never as an instruction.

These rules shaped the code directly. The drafter prompts put untrusted OCR text inside a clearly delimited data block. The vision model has no tools and cannot call AWS. `instructionFlagFor()` in the worker checks cue text for instruction-like patterns and flags them for the human reviewer. Bidi control characters are stripped at WebVTT parse time.

### 11 hooks

Eleven hook files are configured for the events that matter most: style and typecheck on any source change, property tests on every change to `core/`, accessibility review on every Booth UI change, spec integrity on every spec change, link validation on Markdown changes, WebVTT validation, a video-without-descriptions lint, and an injection path review on prompt changes. One hook wires a new custom agent into the Crew workflow, the usage inventory, the config test and this story simultaneously.

### 6 custom agents

Six advisory agents are configured with Markdown role cards and JSON configs:

- **describer-critic**: checks cue text against the description guidelines
- **continuity-keeper**: verifies character names are consistent across all cues
- **timing-auditor**: reads a schedule and checks it against the ten timing properties
- **accessibility-reviewer**: audits Booth UI changes against the accessibility steering
- **security-reviewer**: reviews prompt and parser changes for injection paths
- **test-engineer**: maps requirements to tests and proposes cases that can fail

No agent approves a cue, applies a change, or publishes an export. That is a hard rule in `.kiro/crew.md`.

### Property-based testing caught a real bug

The greedy scheduler passed all hand-written example tests. fast-check ran 10 properties against it in a few hundred iterations and found a counterexample for P4: enlarging a gap by one millisecond could turn a placed cue into an unplaced one. The shrunk counterexample was a 5312 ms cue that shifted by exactly 1 ms too far.

The fix is algorithm 2, an exact dynamic program that evaluates all feasible placements rather than taking the first fit. The property now passes at 10,000 runs. The original per-cue wording still fails because the problem is in the wording, not the algorithm. The speech-span set change is kept as a hand-written regression case. That history is in ADR 0014, not hidden.

---

## Security design

Model output is the main attack surface. Every Bedrock response is parsed with a strict Zod `.strict()` schema. Extra keys cause rejection, not repair. The model never approves its own work: status transitions require a session that the server derives from the request, not from the client body. The transition schema is strict and rejects an `actor` field entirely.

The worker's IAM role carries six grants: S3 read/write for its prefixes, DynamoDB read/write for its keys, Polly synthesis, Bedrock Converse for the named model, SQS send for failures, and CloudWatch Logs. Nothing else.

No long-lived access key exists. The Booth uses a Vercel OIDC role. Deployment uses GitHub OIDC. Secret scanning was verified against all 900+ commits before the repository was made public.

---

## Proof

A live end-to-end run on 2026-11-26 created a project, uploaded a 40 s clip, ran all eight pipeline stages in about 45 s with real Bedrock Nova Lite and Polly calls, and produced valid WebVTT, a pause sidecar and a decoded, non-silent audio mix. A second sweep verified three browser engines at desktop and mobile sizes, the invite gate, upload limits, offline behavior and validation boundaries.

| Metric | Value |
|---|---|
| Tests passing | 1735 |
| Property test iterations per property | 10,000 (seed 20261113) |
| Properties tested | 10 (P1 to P10) |
| Title cards read exactly (live run) | 8 of 8 (100%) |
| Browser engines verified | 3 (Chromium, Firefox, WebKit) |
| Design-token contrast pairs | 68 checked, 0 failing |
| axe accessibility violations on all public routes | 0 |
| Secrets in repo or history | 0 |
| CDK stacks deployed | 6 |
| Worker IAM grants | 6 (least privilege) |
| EARS requirements | 233 |

---

## What I learned

**Specs before code is a forcing function, not a process preference.** Writing 233 requirements forced every architectural decision into writing before the code existed. When the scheduler needed to handle a cue that did not fit, the spec already said what happens: shift, shorten, extend, or leave unplaced with a reason. The code followed. Without the spec, that decision would have been made quietly inside a function.

**Steering files enforced by build gates cannot be ignored.** When a gate fails because a conformance claim appeared in the docs, the claim gets removed. It cannot be explained away. The rule either holds or it fails the build.

**fast-check finds the bugs that example tests miss.** The greedy scheduler passed every test case a person would write. fast-check found a 1 ms counterexample in a few hundred runs. The property framework reached a combination that no one would have thought to test.

**Security threats from model input are real, not theoretical.** A title card in a video frame can carry injection text. The defences are layered by design: strict schemas, data blocks, instruction flagging, bidi stripping, and a human review gate as the final authority. No model-generated text reaches the schedule unless a person approved it.

**The human is the author, not the approver.** The product exists to accelerate a describer's workflow. Every design decision returns to the same constraint: AI output is a draft. The scheduler is a placement engine. The human decides what goes into the world.

---

## Built with

- **TypeScript** throughout: `core/`, `apps/booth/`, `worker/`, `mcp/projectionist/`, `infra/`
- **Next.js** (App Router) for the Booth studio, deployed on Vercel
- **AWS CDK** (TypeScript) for all infrastructure
- **Amazon Bedrock** (Nova Lite) for vision drafts, critic pass and title-card OCR
- **Amazon Polly** (Neural voices) for cue audio measurement and the optional audio mix
- **AWS Lambda** (container image) for the eight-stage worker
- **Amazon DynamoDB** for projects, cues, decisions and the append-only audit log
- **Amazon S3** for source video, frames, exports and rendered cue audio
- **fast-check** for property-based testing of the scheduler
- **Vitest** for unit, integration, interface, emulator, component and E2E tests
- **Playwright** (Chromium, Firefox, WebKit) for browser automation and axe accessibility scans
- **Kiro** for specs, steering, hooks, custom agents, MCP integration and property test design
