# Devpost submission notes

Owner task T-038. Not public. For judges: filled from this file into the Devpost form.

---

## Tags (Built with)

TypeScript, Next.js, AWS CDK, Amazon Bedrock, Amazon Polly, AWS Lambda,
Amazon DynamoDB, Amazon S3, Vercel, ffmpeg, WebVTT, fast-check, Vitest,
Playwright, Kiro, MCP, accessibility, audio-description, WCAG,
human-in-the-loop, scheduler, property-based-testing

---

## About the project (paste into the Devpost field)

See `docs/devpost-story.md` for the full story text.

---

## Kiro usage write-up

Your project must use Kiro. Name each product and what it does.

**Kiro CLI** was the primary interface for the entire build. Every
spec, steering file, hook, agent, and code change was written through
Kiro CLI sessions.

**Specs.** Five specification files in `.kiro/specs/`: an umbrella
`ghost-narrator` spec and four focused specs (`projectionist-core`,
`booth-studio`, `usher-cli`, `projectionist-mcp`). Together they
define 233 requirements in EARS format. A script (`npm run spec:check`)
enforces that every requirement has at most one SHALL clause. The specs
drove every architectural decision before a line of code was written.

**Steering.** Twelve steering files in `.kiro/steering/`. Each is an
enforced constraint, not a suggestion:
- `writing-style.md` bans em dashes and filler phrases. `npm run style:check` fails on a violation.
- `honesty.md` prohibits invented statistics and conformance claims the product cannot support.
- `security.md` requires model output to be parsed against a strict Zod schema and anything from a video frame to be treated as data, never as an instruction.
- `timing.md` requires all times to be integer milliseconds and forbids the scheduler from estimating duration from word count.
- `testing.md`, `accessibility.md`, `description-guidelines.md`, `git-workflow.md`, `product.md`, `aws.md`, and `frontend.md` cover the remaining domains.

**Hooks.** Ten hook files in `.kiro/hooks/`. Eight fire on specific events:
- `style-check`: style gate on every text file change.
- `typecheck`: TypeScript check on source changes.
- `pbt-on-core-change`: property tests on every change to `core/`.
- `a11y-on-ui-change`: accessibility review on every Booth UI change.
- `kiro-ignore-guard`: fails if `.kiro/` appears in `.gitignore`.
- `prompt-injection-review`: checks prompts and parsers for injection paths.
- `spec-integrity`: runs `spec:check` and `links:check` on spec changes.
- `link-check`: internal link validation on Markdown changes.

The `pbt-on-core-change` hook meant every scheduler edit triggered the
ten property tests before it could be committed.

**Custom agents.** Six agents in `.kiro/agents/`, each with a Markdown
role card and a JSON config following the Kiro custom agent reference:
- `describer-critic`: reviews draft cues against the description guidelines.
- `continuity-keeper`: checks character name consistency across all cues.
- `timing-auditor`: reads a schedule and checks it against the ten timing properties.
- `accessibility-reviewer`: audits the studio UI against the accessibility steering.
- `security-reviewer`: reviews prompt and parser changes for injection paths.
- `test-engineer`: maps requirements to tests and proposes test cases that can fail.

No agent approves a cue, applies a change, or publishes an export. That
rule is in `.kiro/crew.md`.

**MCP.** `mcp/projectionist/` is a local MCP server with four tools:
`detect_shots`, `detect_speech`, `extract_frames`, and `read_title_cards`.
Configured in `.kiro/settings/mcp.json`. An agent running locally can
call these tools against a clip to inspect raw pipeline output. The
server starts over stdio.

**Property-based testing.** Ten properties are defined in
`.kiro/specs/ghost-narrator/design.md` section 7 and implemented in
`core/test/properties.test.ts` with fast-check. The `pbt-on-core-change`
hook triggers them on every core change. The greedy scheduler failed
property P4 (enlarging a gap turned a placed cue unplaced). fast-check
found the counterexample in a few hundred runs. The fix (algorithm 2,
exact dynamic program) is in `docs/adr/0014-scheduler-algorithm.md`.
Seeds and the shrunk counterexample are in `evidence/pbt/`.

**Kiro Power.** `apps/usher/power/` defines a Kiro Power that runs
`usher lint` on an HTML file from inside Kiro, finding `<video>` elements
without a `<track kind="descriptions">`.

---

## Pre-existing code disclosure

No boilerplate or starter kit was used. All code is new, written during
the submission period (October 30 to December 4, 2026). Standard open-source
libraries and frameworks are listed in `package.json` and
`THIRD_PARTY_NOTICES.md`. The public-domain film Nosferatu (1922) is used
only as a title card text sample in `published/`; no print or score is
bundled.

---

## Bonus prizes

### Social Blitz Prize

Post on any platform with #KiroweenHackathon26 during the submission period.
Share what changed about how I approach development with Kiro.
Add the post URL here before submitting.

**Post URL:** (owner adds after posting)

### Bonus Blog Prize

Publish a public blog post about Kiro and Ghost Narrator on a third-party
platform during the submission period. Mention it is written as part of
Kiroween 2026.

**Blog post URL:** (owner adds after publishing)

### Best Startup Project

**Recommendation: skip.**

The requirement is to confirm you are a founder of the startup and provide
a LinkedIn profile and a startup website. Ghost Narrator is a hackathon
build, pre-alpha, and not yet a registered or operating startup. Entering
without a real startup website risks disqualification. Enter only if you
have an active startup and Ghost Narrator is legitimately part of it.

---

## Registered for Kiroween 2025?

Answer honestly. Required for the Ghost of Kiroween Past prize ($2,000).
Devpost will check against 2025 records.

---

## Demo video notes (owner task T-034)

- Under 3 minutes. Everything needed to evaluate within that time.
- Show: project list, upload flow, analysis stage stepper, cue review
  workspace (approve, edit, reject), timeline ruler, export download,
  and the "Try the scheduler" widget on the landing page.
- Upload to YouTube, set to public or unlisted (no password).
- No third-party copyrighted music.

---

## Testing instructions for judges

The deployed Booth is at: (owner adds URL after deploy, task T-033)

To review cues without uploading a video, use the labeled demo project
visible after signing in. Enter the invite code at `/invite` to unlock
the reviewer role. Invite code: (owner adds before submission)

The scheduler widget on the landing page (`/`) runs in the browser with
no login.

---

## Status checklist before submitting

- [ ] Repository is public with an open-source license visible in the About section (T-036)
- [ ] `.kiro/` is at the root and not in `.gitignore` (`npm run kiro:check` passes)
- [ ] Demo video uploaded to YouTube, under 3 minutes (T-034)
- [ ] Deployed URL works logged out (T-033)
- [ ] Invite code for judges confirmed
- [ ] Social post URL added above
- [ ] Blog post URL added above
- [ ] `npm audit` re-run, new advisories reviewed
- [ ] Sourced facts re-fetched (pages change; last fetched 2026-11-15)
- [ ] Category confirmed (D-013, due 2026-11-20)
- [ ] Submission form saved as draft, then submitted (T-038)
