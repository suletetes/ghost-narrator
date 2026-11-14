# Kiroween 2026: Topic Win Analysis (deep dive)

*Written November 11, 2026. Deadline: Friday, December 4, 2026, 2:00 PM PT. Days left: 23.*
*Updated the same evening with: the AWS + Vercel decision, cost estimates (6.6), realistic odds (6.7), and an aggressive Skeleton Crew variant (4.1.13).*
*This file replaces the earlier version, which recommended the Accessibility Necromancer. The old text is in git history (commit `fe47821`). The ranked shortlist and 2025 winner table live in `KIROWEEN_2026_WINNING_TOPICS.md`; this file goes deeper on every topic and adds measurements.*

---

## 0. Verdict first

| Question | Answer |
|---|---|
| Best project to build | **Ghost Narrator** (AI-drafted, human-approved audio description with timing proofs) |
| Runner-up and fallback | **The Ferryman** (after-death digital estate executor) |
| Keep the Accessibility Necromancer as the entry? | **No.** Five public 2026 entries already audit and repair web accessibility. Reuse its parts instead |
| How sure are we | **Not very.** Ghost Narrator leads The Ferryman by about 1 point out of 50, and the spread of outcomes is about 4.7 points. Treat it as a lead, not a certainty |
| What decides it | One 48-hour test (section 5) with objective pass/fail numbers, due **Friday, November 13** |
| Stack (decided) | **AWS** (Bedrock, Polly, S3, Lambda) + **Vercel** (web app) + Supabase (database) |
| Rough cost | See [`docs/COST.md`](../COST.md) for verified prices and totals (the figures in this file are earlier estimates); hosting must stay up until **January 29, 2027** (section 6.6) |
| Realistic odds | About 3 to 6% for a top-three prize, 8 to 15% for a category prize, 15 to 25% for any cash prize, **if** the build is polished (section 6.7) |
| Name | Rename before creating the repo; suggested **The Projectionist** (section 4.1.9) |
| Aggressive variant | Skeleton Crew: one core plus two apps. Only with a teammate (section 4.1.13) |

Three findings from this round change the plan, so read these before anything else.

1. **A real measurement exposed a flaw in the previous pitch.** I cut a 120-second clip from the Internet Archive's silent *Nosferatu* and ran shot detection on it (section 1.2). The print has English title cards, and they are the part a blind viewer cannot access at all. But a silent film has no dialogue, so "the tests prove it never talks over the actors" is false on this film. The honest claim is narrower (section 4.1.4), and the strong version only holds on a film or lecture that has speech.
2. **A new 2026 neighbor appeared.** [Ghost Captions](https://github.com/explozn87/ghost-captions) shows sounds that captions leave out, as ghosts, for Deaf and hard-of-hearing viewers. It is not audio description, but a judge may see "ghost-themed media accessibility" twice. Ghost Narrator needs a name and pitch that separate it (section 4.1.9).
3. **Two of my own earlier ideas lost points to prior art found today.** A free, browser-based SSTV encoder and decoder already exists (`lan1081210/sstv-tool-web`, pushed November 2026, GPL-3.0), so Spectral Broadcast is less novel than I scored it before. Fifteen dark-pattern detector repos exist, so Hexed Cart's "lens" is not new either. Scores below reflect this.

---

## 1. Evidence ledger: what was measured, what was read, what is judgment

Everything below is tagged. **[M]** = I measured it in this session. **[R]** = I read it from a source. **[J]** = my judgment. Treat [J] as an opinion to challenge.

### 1.1 Measured: tooling and network

| Check | Result | Tag |
|---|---|---|
| Static ffmpeg binary via npm (`ffmpeg-static`) runs in a plain Linux sandbox | Yes. No system ffmpeg and no root needed | [M] |
| Cutting a 120 s clip from a remote 3.9 GB, 63-minute file by HTTP range | 12 seconds wall time, 8.3 MB output at 640x480, 29.97 fps | [M] |
| Archive.org download endpoint reachable | HTTP 200 | [M] |
| Source file | `Nosferatu (silent).mp4`, 3,788.89 s, 3.9 GB. Do not host it. Pre-cut short clips | [M] |
| Python `numpy` in this sandbox | Absent (irrelevant to the TypeScript stack, but means DSP prototyping should happen in Node or the browser) | [M] |

### 1.2 Measured: shot and title-card detection on 120 s of *Nosferatu* (starting at 25:00)

ffmpeg scene filter, same clip, only the threshold changed:

| Threshold | Cuts found in 120 s | Reading |
|---|---:|---|
| 0.08 | 163 | Film flicker and grain, not cuts. Unusable |
| 0.15 | 28 | Includes many near-duplicate cuts |
| 0.25 | 17 | Close to a human count |
| 0.35 | 12 | May miss soft dissolves |

Findings:

- **Thresholds matter by 10x.** A hard-coded value will fail on the next film. The pipeline needs per-clip calibration, or a merge rule, plus the human review step you already planned.
- **Near-duplicate cuts cluster inside 0.3 s** (for example 16.08 s and 16.28 s; 32.63 s and 32.67 s; 36.70 s and 36.77 s; 77.01 s, 77.14 s and 77.31 s). A merge window of about 1 second is required.
- **Title cards are detectable with cheap tools.** `blackdetect` found two dark spans of 2.3 s and 16.2 s. About 15% of one-per-second frames (18 of 120) had mean brightness under 40. I viewed a six-frame contact sheet: the dark spans are English title cards ("A sudden fever." and a 35-word card about Nina, Harker and Nosferatu). I did not run OCR; reading them is the vision model's job and is **untested**.
- **A 35-word card read at 160 words per minute takes about 13 seconds**, and it stayed on screen about 16 seconds. So reading intertitles aloud nearly fills their own gap and leaves little room for description there. That is exactly the scheduling problem the solver exists for.
- **Not tested:** whether the source file has an audio track (I removed audio with `-an` when cutting), vision-model description quality, text-to-speech durations, or Bedrock access.

Reproduce: install `ffmpeg-static` with npm, then
`ffmpeg -ss 1500 -i "https://archive.org/download/NosferatuSilent/Nosferatu%20(silent).mp4" -t 120 -vf scale=640:-2 -c:v libx264 -preset veryfast -crf 28 -an clip.mp4`, then
`ffmpeg -i clip.mp4 -vf "select='gt(scene,0.25)',showinfo" -an -f null -` and `-vf blackdetect=d=0.5:pix_th=0.12:pic_th=0.80`.

### 1.3 Measured: food recall data (for Recall Reaper)

Pulled the 100 most recent records from openFDA food enforcement (29,598 total records available; newest report date 2026-11-04):

| Property | Result of 100 records |
|---|---|
| Records with a `code_info` field | 100 |
| Mentioning "lot" or "batch" | 67 |
| Mentioning a date phrase (best by, use by, exp, sell by) | 25 |
| Containing a UPC-like 11 to 13 digit number | 20 |
| Median length of `code_info` | 12 characters (max 302) |
| Class I (most serious) / II / III | 22 / 47 / 31 |

Meaning: the data is real and fresh, but **lot matching cannot be a clean database join.** A third of records name no lot, only a fifth carry a barcode, and the field is free text ("Lot 260417, Best By date 4-17-28 Lot 260617, ..."). The USDA FSIS recall endpoint I tried returned **HTTP 403 (access denied)** from this sandbox, so the meat and poultry half is **unverified**.

### 1.4 Measured: policy pages (for The Ferryman)

| Page | Result |
|---|---|
| Google, deceased user's account request | Fetched cleanly. A wizard offers "close the account," "request funds," "obtain data," and states Google cannot provide passwords |
| Apple, Legacy Contact | Fetched cleanly. Needs the access key plus a death certificate; documents vary by country; some data (purchases, keychain) is never accessible |
| Facebook help page | **Could not be read** (JavaScript or login wall) |

Meaning: official policy pages differ in structure, change, and sometimes cannot be fetched by a program. **The platform registry must be hand-curated with a dated snapshot per entry, not scraped live.** That is content work, and it caps the number of platforms at roughly 20 to 30 in the time available.

### 1.5 Measured: 2026 competitor scan (GitHub, November 11)

313 public repos match "kiroween 2026". Targeted searches for each topic's keywords returned:

| Topic keywords | 2026 hits |
|---|---|
| audio description, narrat, blind, alt text, video accessibility | 0 (one adjacent: Ghost Captions, a sound-caption tool) |
| estate, probate, deceased, after death | 0 for the same job (Phylactery and DeadBolt plan *before* death) |
| slow scan, ham radio, walkie | 0 tagged Kiroween (but a free browser SSTV tool exists, not a Kiroween entry) |
| servo, ESP32, starter kit | 0 for microcontrollers (a Flutter starter kit "Coffin" exists in Skeleton Crew) |
| recall, openFDA | 0 |
| land bank, vacant | search errored; treat as unknown |
| cemetery, headstone | 0 in 2026 (two 2025 "DeadRepos" repos are unrelated) |
| dark patterns | Dark Pattern Manor (a game) plus 15 older or unrelated detector extensions |

Limits: repo search only sees public repos with matching words in the name, description or README. Many entries are private or sparse until the deadline. **Expect more entrants to land in these lanes by December 4.** An empty lane today is not an empty lane at judging.

### 1.6 Judgment inputs

Per-criterion scores, completion probabilities and the penalty for an unfinished build in section 2 are my estimates [J]. The Monte Carlo shows how stable the ranking is **given those estimates**. It does not predict a win and it does not model the real field of roughly thousands of entries.

---

## 2. Scoring model and sensitivity

### 2.1 Model

- Each topic gets a predicted 0 to 10 score on each official 2026 criterion (Potential Impact, Technological Implementation, Design, Innovation/Idea, Presentation), assuming a disciplined build. The five are summed to a score out of 50 (the "ceiling").
- **P(polished)** is the chance the project reaches a demo-ready state in 23 days for one builder [J].
- **Expected score = ceiling minus 8 x (1 minus P).** Eight points is my penalty for a half-working entry.
- Official weights are equal at 20% each.

### 2.2 Result (official weights)

| Rank | Topic | Impact | Tech | Design | Innov | Present | Ceiling /50 | P(polished) | Expected /50 |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | **Ghost Narrator** | 8.5 | 9.0 | 8.0 | 8.0 | 9.0 | **42.5** | 0.60 | **39.3** |
| 2 | **The Ferryman** | 8.5 | 8.5 | 8.5 | 7.5 | 8.0 | 41.0 | 0.65 | 38.2 |
| 3 | Hexed Cart | 6.5 | 7.5 | 9.0 | 5.5 | 8.5 | 37.0 | 0.75 | 35.0 |
| 4 | Possession Test | 8.0 | 8.5 | 8.0 | 5.0 | 7.5 | 37.0 | 0.65 | 34.2 |
| 5 | Recall Reaper | 8.0 | 8.0 | 7.0 | 6.5 | 7.5 | 37.0 | 0.55 | 33.4 |
| 6 | Skelly Kit | 6.0 | 8.5 | 7.5 | 7.5 | 8.5 | 38.0 | 0.40 | 33.2 |
| 7 | Spectral Broadcast | 6.0 | 8.0 | 8.0 | 6.5 | 8.5 | 37.0 | 0.50 | 33.0 |
| 8 | Necromancer as-is | 7.0 | 7.0 | 8.0 | 4.0 | 7.0 | 33.0 | 0.85 | 31.8 |
| 9 | Party Line | 8.5 | 7.5 | 7.0 | 7.0 | 6.0 | 36.0 | 0.35 | 30.8 |
| 10 | Headstone Whisperer | 5.5 | 7.5 | 7.5 | 7.5 | 7.5 | 35.5 | 0.35 | 30.3 |
| 11 | Zombie Property Radar | 7.5 | 7.0 | 6.5 | 6.5 | 6.0 | 33.5 | 0.55 | 29.9 |

(Changes from the earlier shortlist: Spectral Broadcast fell from 4th to 7th on the discovery of existing browser SSTV tools; Hexed Cart's innovation fell to 5.5 on existing detectors; Recall Reaper's completion odds fell on the messy lot-code data.)

### 2.3 Does the ranking survive different weightings?

| Weighting | Top 3 |
|---|---|
| Official, equal | Ghost Narrator, The Ferryman, Hexed Cart |
| Impact counted double | Ghost Narrator, The Ferryman, Possession Test |
| Presentation counted double | Ghost Narrator, The Ferryman, Hexed Cart |
| Innovation counted double | Ghost Narrator, The Ferryman, Hexed Cart |
| Kiro implementation counted double | Ghost Narrator, The Ferryman, Possession Test |
| Only Design + Presentation | **Hexed Cart**, Ghost Narrator, The Ferryman |

Ghost Narrator is first or second under every weighting, and The Ferryman is second or third. The only way to put anything else on top is to ignore Impact, Innovation and Kiro depth entirely.

### 2.4 Monte Carlo (20,000 trials)

Each criterion score is drawn from a normal curve around its estimate (standard deviation 1.4), and each project completes or not by its P. Counts below are shares of trials in which a topic had the highest score **among these eleven candidates** (not against the real field).

| Topic | Highest of the 11 | In top 3 of the 11 | Mean /50 | SD |
|---|---:|---:|---:|---:|
| Ghost Narrator | 38.8% | 65.4% | 38.7 | 4.8 |
| The Ferryman | 29.3% | 61.4% | 37.9 | 4.7 |
| Hexed Cart | 6.5% | 34.0% | 34.6 | 4.6 |
| Possession Test | 5.8% | 29.7% | 33.9 | 4.8 |
| Recall Reaper | 5.2% | 25.4% | 33.3 | 5.0 |
| Skelly Kit | 5.0% | 22.8% | 32.9 | 4.9 |
| Spectral Broadcast | 4.3% | 22.7% | 32.8 | 5.0 |
| Party Line | 1.9% | 11.8% | 30.7 | 4.9 |
| Headstone Whisperer | 1.6% | 10.4% | 30.2 | 4.9 |
| Necromancer as-is | 0.8% | 8.9% | 31.7 | 4.2 |
| Zombie Property Radar | 0.7% | 7.5% | 29.9 | 5.0 |

**Reading it honestly.** Ghost Narrator and The Ferryman together are best in about two thirds of trials. Between them it is close to 57/43. The difference in means (0.8) is much smaller than the standard deviation (about 4.7). Nothing in the data lets me say one is "better"; the lead comes from my own inputs.

### 2.5 Break-even points (what would flip the decision)

| If this happens | Then |
|---|---|
| Ghost Narrator's P(polished) falls from 0.60 to **0.45 or lower** | The Ferryman is the better bet |
| Ghost Narrator's Innovation score falls from 8.0 to **6.5 or lower** (for example because a similar entry appears) | The Ferryman is the better bet |
| Ghost Narrator's P stays at 0.60 but the Nov 13 spike shows draft quality below the gate | Switch to The Ferryman (section 5) |

---

## 3. Which 2025 winning patterns each topic matches

Seven patterns came out of the nine scored 2025 winners (details in `KIROWEEN_2026_WINNING_TOPICS.md`, section 1.3). Y = clearly yes, P = partly, N = no.

| Pattern | Ghost Narrator | Ferryman | Hexed Cart | Possession Test | Recall Reaper | Skelly Kit | Spectral Bcast | Party Line | Headstone | Zombie Prop |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| 1. A specific, badly served person | Y | Y | P | P | Y | P | P | Y | P | P |
| 2. An interaction judges rarely see | Y | P | Y | P | P | Y | Y | N | Y | N |
| 3. Title is the pitch (under 10 words) | Y | Y | Y | P | Y | Y | P | Y | Y | P |
| 4. Theme is a mechanic, not a skin | Y | Y | Y | P | Y | P | Y | P | Y | P |
| 5. One sentence on what Kiro changed | Y | Y | P | Y | P | Y | Y | P | P | P |
| 6. Reusable core, two or more apps | P | N | N | N | N | Y | N | N | N | N |
| 7. Proof outside the demo (live number, real user, deployed) | Y | P | P | P | Y | P | P | N | N | N |
| **Matches (Y=1, P=0.5)** | **6.5** | 5.0 | 4.5 | 3.5 | 5.0 | 5.5 | 4.5 | 3.0 | 4.0 | 2.0 |

The pattern table is my judgment [J]. Ghost Narrator is the only topic with six or more matches; Skelly Kit is next at 5.5 (it is the only clear match on pattern 6). Notice that it only partly matches pattern 6 (a reusable core): the "described media" core could power a second app (live-event description), which is a stretch, not a plan.

---

## 4. Topic-by-topic deep dives

Every dive uses the same blocks so you can compare: what it is, evidence, prior art, architecture, risks with a spike test, Kiro plan, demo, pre-mortem, kill criteria, effort. Ghost Narrator and The Ferryman get the full treatment because they are the two real candidates.

---

### 4.1 Ghost Narrator (rank 1; Resurrection)

#### 4.1.1 What it is, who it is for, and why it hurts

**One sentence.** A studio where AI drafts audio description from video frames, a human describer approves every line, and a scheduler places each approved line in a gap so it never collides with speech or with the title cards being read aloud.

**People and buyers.**

- Blind and low-vision viewers: at least 2.2 billion people have a vision impairment and about 43.3 million are blind [R: WHO; GBD 2020].
- The buyer with a date: US state and local governments with a population of 50,000 or more must meet WCAG 2.1 AA by April 26, 2027 under the DOJ ADA Title II rule, after a one-year extension published April 20, 2026 [R]. WCAG 1.2.5 (Audio Description, prerecorded) is part of level AA.
- The European Accessibility Act has applied since June 28, 2025 [R].
- The workaround today is paid: Wistia lists extended audio description at $12 per minute [R]. A 50-minute lecture is about $600 at that rate.

**What I could not verify.** The share of online video that has no audio description. Do not put a percentage in the video unless you find a source.

#### 4.1.2 Prior art and where the gap really is

| Existing thing | What it does | What it does not do (your gap) |
|---|---|---|
| Wistia, Verbit, Echo Labs, other commercial vendors | Order standard or extended description, AI or human, delivered as a track | Closed; no visible proof that cues fit; no open review audit trail you can inspect |
| YouDescribe (Smith-Kettlewell, ~3,000 volunteers, 5,500+ described videos in its dataset) [R] | Volunteers describe YouTube videos; AI drafts reported in 2026 [R, third party] | Overlay on YouTube only; not a tool for institutions to produce and own tracks |
| Able Player | Plays WebVTT text descriptions with speech synthesis [R] | Playback only; no authoring or drafting |
| Browsers | No native support for `<track kind="descriptions">` [R: W3C H96] | That is why a player component is part of the product |
| GitHub: video-description generators | Summaries of video content [R] | Not audio description: no timing, no review |
| **Ghost Captions** (2026 Kiroween) | Shows non-speech sounds as ghosts for Deaf and hard-of-hearing viewers [R] | Different audience and job, but **same theme family**: see 4.1.9 |

Your differentiators have to be visible on screen in three minutes: (1) the timing proof, (2) title cards read and scheduled, (3) an approve/reject workflow with a log, (4) open exports. If the video does not show them, a judge will see "AI describes a video," which vendors already sell.

#### 4.1.3 Architecture

```text
Browser (Next.js 16, React 19)             Worker container (Node 22 + ffmpeg)
  upload / pick demo clip  ---------->  1  ffprobe: duration, fps, audio track?
  cue list editor (primary UI)          2  shot detection (scene filter, threshold sweep, merge < 1 s)
  timeline view (secondary)             3  title-card detection (blackdetect + luma)
  player + description track            4  speech/silence map (silencedetect now, VAD later)
  review gate + audit log               5  keyframes per shot (first + middle)
          ^                             6  VLM draft per shot (frame + previous cues + cast list)
          |                             7  vision OCR of title cards -> read-aloud blocks
   Supabase Postgres + Storage          8  critic pass (guideline check)
   (projects, shots, gaps, cues,        9  scheduler (pure TypeScript, property-tested)
    decisions, audit)                   10 export: WebVTT (descriptions), MP3/MP4 mix with ducking
```

**Hosting on AWS + Vercel.** The web app runs on Vercel. The ffmpeg worker should run as an AWS Lambda container image (pay per job, 15-minute limit, fine for clips of a few minutes) or as a small always-on task if you need longer jobs. Videos live in S3 (or Supabase Storage); do not put large video files in Vercel Blob (Hobby includes 1 GB). Use an IAM role for model and speech calls, never keys in the repo. The project must stay online until judging ends on January 29, 2027, so plan three months of hosting and cap any public generation (section 6.6).

Core types (sketch):

```ts
type Gap = { start: number; end: number; kind: "silence" | "music" | "none" };
type ReadAloud = { id: string; text: string; start: number; end: number }; // title cards
type Cue = {
  id: string; shotId: string; text: string;
  anchor: number;               // preferred start (shot start)
  duration: number;             // measured TTS length, not a guess
  status: "draft" | "approved" | "rejected" | "extended";
  confidence: "high" | "medium" | "low";
};
type Schedule = { placed: Array<{ cueId: string; start: number; end: number }>; unplaced: string[]; pauses: Array<{ at: number; length: number }> };
```

Job queue: a Postgres table polled by the worker. No Redis, no extra service.

#### 4.1.4 The claim you can honestly make (correction to the earlier pitch)

The earlier line "the tests prove it never talks over the actors" is only true when there are actors speaking. *Nosferatu* has none. What the property suite can prove on every video is:

> No description is ever scheduled on top of speech, on top of another description, or on top of a title card being read aloud, and every approved line fits its window or becomes a labeled pause.

Use this wording in the video and README. Show the speech guarantee on the **second demo**, a short lecture or sound film with real dialogue. On *Nosferatu*, the guarantee that matters is the title-card one: reading a 13-second card aloud leaves 3 seconds of a 16-second shot for description, so the scheduler has to choose.

#### 4.1.5 Scheduler and property tests

Inputs: gaps, fixed obstacles (speech, read-alouds), cues with measured durations and anchors. Output: placed cues, unplaced cues, extended pauses.

Policy when a cue does not fit, in order: shift within a tolerance of its anchor; ask the critic to shorten it; mark it **extended** (video pauses, WCAG 1.2.7, level AAA); otherwise leave it unplaced for a human.

Ten properties, ready for fast-check:

1. No two scheduled blocks (cue, speech, read-aloud) overlap.
2. Every standard cue lies fully inside a gap with at least the configured margin.
3. Cue order within the film matches shot order.
4. Enlarging any gap never turns a placed cue into an unplaced one.
5. Scheduling twice gives the same result.
6. Total extended-pause time stays under the budget, and each pause is under its maximum.
7. WebVTT serialize then parse returns the same cues to millisecond precision.
8. Shortening any cue never makes a feasible schedule infeasible.
9. A rejected or draft cue never appears in the schedule or in any export.
10. Exports contain exactly the approved cues, nothing else.

Worth building first: 1, 2, 7. They are the Nov 13 gate.

#### 4.1.6 Risks, each with a spike test and a pass line

| # | Risk | Spike test | Pass line | If it fails |
|---|---|---|---|---|
| R1 | Draft quality: wrong, invented, or interpretive lines | Draft ~20 cues on the 120 s clip with a cast list and the previous two cues as context. One sighted reviewer plus, ideally, one blind or low-vision listener rate each line | At least 60% usable as written; at most 15% wrong or misleading | Switch drafting to "suggest, human writes" (still a valid tool), or switch topic |
| R2 | Title-card reading | Vision OCR on at least 8 cards from the clip | At least 90% of words exact | Add Tesseract as a second reader; human edits cards |
| R3 | TTS duration vs plan | Compare estimated and measured durations for 30 lines | The scheduler uses measured durations, so only the measurement step must work | Use audio-length measurement after synthesis; re-run solver |
| R4 | Shot detection on a new film | Sweep thresholds on two other clips; apply the 1 s merge rule | A human can fix the shot list in under 2 minutes per minute of video | Add manual split/merge controls (you need them anyway) |
| R5 | Throughput and cost | Time and price one full 2-minute run | At most 5 minutes wall time; record dollars per video minute (no fixed cap, but write it down) | Pre-process demo clips and keep upload optional |
| R6 | Model access | Call a vision model with one frame in your own AWS account | Works on day one | Use Gemini; keep the model behind one interface |
| R7 | Hosting | Run one job end to end on a Lambda container image with ffmpeg (or a small always-on task) | Works by Nov 16 | Pre-process everything; the judge path never needs the worker |
| R8 | The tool's own accessibility | Operate the cue list with keyboard only, then with a screen reader | All actions reachable; cues announced | Cut the timeline visual; keep the cue list |
| R9 | Rights | Check each asset's license | Clip public domain in the US; music CC0 or yours | Replace the asset |

Untested today: R1, R2, R3, R5, R6, R7, R8. Measured today: R4's threshold sensitivity (section 1.2) and the ffmpeg sandbox itself.

#### 4.1.7 Kiro plan (what the judges will look for)

| Kiro feature | Artifact | Why it is load-bearing, not decoration |
|---|---|---|
| Feature spec | `.kiro/specs/ghost-narrator/` requirements (EARS), design with the ten properties above, tasks | The scheduler's contract is the spec; tests trace to it |
| Bugfix spec | `.kiro/specs/fix-<real-bug>/` | Write it only for a bug you actually hit (a good candidate: shot merge swallowing a short real cut). Do not invent one |
| Steering | `description-guidelines.md` (paraphrase the DCMP Description Key), `timing.md`, `no-fake-tests.md` and `no-specification-gaming.md` (the rumorNet lesson), reuse `accessibility.md`, `evidence.md`, `security.md` | Stops invented descriptions and test-gaming |
| Hooks | Run the scheduler properties on `lib/schedule/**` edits; validate VTT on `*.vtt` edits; lint any `<video>` without a descriptions track; run the demo regression before recording | Each one is automatic and checkable. Save the logs |
| MCP | `projectionist-mcp` (TypeScript, official MCP SDK): `detect_shots`, `detect_speech`, `extract_frames`, `read_title_cards`. Plus Context7 for WebVTT/ffmpeg docs | Faxi's winning move: custom MCP built for your domain, used by Kiro while building |
| Custom agents and sub-agents | `describer-critic`, `continuity-keeper`, `timing-auditor`; parallel sub-agents drafting shots | Keep outputs as committed files |
| Property-based testing | The ten properties; commit one real counterexample seed and its fix | The official write-up asks what PBT caught |
| Kiro Power | Package steering plus the MCP server as a Power ("describe the videos in this docs site") | The write-up asks which Powers you used; building one is stronger |
| Kiro Crew | Separate repo `night-projectionist`: agent, nightly job, dashboard page | Eligible for Best Kiro Crew App. Note: only judged if your main entry is in the top 50 |
| IDE, CLI, Web | IDE for specs and UI; CLI for the property suite in CI; Web for parallel sandbox tasks | The write-up asks how they differed. Keep a short log of what each was best at |

Honest cost note: this is the heaviest Kiro plan in the set. Each row is real work; see 4.1.12.

#### 4.1.8 Design: the tool must pass its own test

Some describers are blind. If the editor is a waveform you can only use with a mouse, the product contradicts itself.

- Primary editor: a keyboard-operable **cue list** (approve, edit, reject with a reason, jump to time). The timeline is a secondary, read-only visual.
- Announce schedule changes in a polite live region ("Cue 7 moved 0.4 seconds earlier").
- Never rely on color alone for placed, extended or unplaced states: icon plus text.
- Projection-booth look: reuse the Gothic Technical Workbench tokens from this repo (dark base, ivory text, one lime accent). Keep it quiet; the film is the star.
- Respect reduced motion; caption every sound in the demo video.

#### 4.1.9 Name and positioning (the Ghost Captions problem)

[Ghost Captions](https://github.com/explozn87/ghost-captions) (2026) draws non-speech sounds as ghosts for people who cannot hear. A judge who sees "Ghost Narrator" next to it may file both as "ghost-themed accessibility for media." Three options, in order of preference:

1. **Rename** to something that does not use "ghost," for example *The Projectionist* (fits the booth, the silent-film angle, and the MCP server name `projectionist-mcp`). Cheap and clean.
2. Keep the name but lead every sentence with "audio description for blind viewers," so the audience is unmistakable.
3. Keep the name and frame the two as a pair. Not recommended: it invites comparison on polish.

Recommendation: **The Projectionist**. Decide before you create the repo.

#### 4.1.10 Demo storyboard (2:55)

| Time | Screen | Voice-over | What it proves |
|---|---|---|---|
| 0:00 to 0:12 | Black. Music only | "This is a silent horror film for someone who cannot see it." | Pattern 2: the judge feels it |
| 0:12 to 0:30 | A real persona card (interview someone; do not invent) | One sentence of need, one of the April 2027 deadline | Impact, named person |
| 0:30 to 1:00 | Clip loads; shots and two title cards mark on the list; the long card gets a read-aloud block | "It finds every shot and every title card. A 13-second card leaves 3 seconds to describe." | Innovation: title cards plus scheduler |
| 1:00 to 1:35 | Drafts appear; critic flags a line as interpretation; describer edits; approves; a long line turns amber and is offered as an extended pause | "AI drafts. A person approves every word." | Human in the loop; audit log |
| 1:35 to 2:05 | Eyes-closed playback with narration | (Narration) | The hero moment |
| 2:05 to 2:30 | Second clip with real speech: schedule view shows cues only in gaps; a hook flags a `<video>` with no description track in a docs page | "The same engine protects dialogue." | Speech guarantee, Kiro hook |
| 2:30 to 2:48 | The saved counterexample from a property test and its fix; Crew dashboard with overnight results | "A property test found this overlap before a viewer would." | Technological Implementation |
| 2:48 to 2:55 | Title card | Name, URL | Memorable close |

#### 4.1.11 Pre-mortem: how it dies

| Failure | Early warning | Prevention |
|---|---|---|
| Drafts are bad on silent footage | Gate R1 below 60% usable | Cast list, previous-cue context, few-shot examples from the DCMP key, critic pass. If still bad, pivot to assist mode or to The Ferryman |
| Infrastructure eats the schedule | Worker not deployed by Nov 16 | Pre-process demo clips; judge path needs no worker |
| Looks like a vendor demo | A tester says "so, like Verbit?" | Make the timing proof and audit log the center of the video |
| No blind-user feedback | Nobody replied by Nov 13 | Start outreach today; if none, say "reviewed by an accessibility specialist" or say nothing. Never imply user validation |
| Overclaiming compliance | Any sentence with "WCAG compliant" | Steering rule; say "supports a WCAG 1.2.5 workflow" |
| Name collision with Ghost Captions | See 4.1.9 | Rename |
| A near-identical entry appears | New Kiroween repo with "audio description" | Re-check GitHub on Nov 20 and Nov 28; lean harder on the Crew app and the scheduler |

#### 4.1.12 Effort estimate (hours) and honesty

| Piece | Hours |
|---|---:|
| Repo, auth-free skeleton, license, deploy, reuse of Necromancer shell | 6 |
| Worker: ffprobe, shots, title-card detection, keyframes, queue | 14 |
| Drafting pipeline, cast list, critic | 14 |
| Title-card reading and read-aloud blocks | 6 |
| Scheduler + ten properties | 12 |
| Review UI (cue list, approve/reject, audit, export) | 16 |
| Player component for description tracks | 8 |
| `projectionist-mcp` | 8 |
| Specs, steering, hooks (with logs) | 8 |
| Crew app repo | 6 |
| Kiro Power | 4 |
| Accessibility pass, screen-reader testing | 10 |
| Polish and second demo clip | 8 |
| Video (two takes), README, `KIRO_USAGE.md`, blog, social post | 14 |
| **Total** | **134** |

A solo builder at six productive hours a day for 23 days has about 138 hours. That leaves **no slack**. This is why P(polished) is 0.60 and not higher. Cutting options, in order: Kiro Power (4), Crew app (6), second demo clip (4), mixed-audio export (keep WebVTT only), timeline visual. Do not cut: scheduler and properties, review gate, the eyes-closed demo, the accessibility pass.

**Kill criteria.** Switch to The Ferryman if on Friday, November 13 any of these is true: no described 60-second clip exists; R1 is below the pass line after one round of prompt changes; a vision model cannot be called from your account.

#### 4.1.13 The aggressive variant: Skeleton Crew core plus two apps

**Idea.** Split the product into a small reusable core and two different apps, and enter Skeleton Crew.

| Part | What it is | Who uses it |
|---|---|---|
| `core` | Scheduler, the ten properties, WebVTT read/write, cue lifecycle and review state machine | Both apps |
| `apps/booth` | The web studio: draft, review, approve, play back with eyes closed (hosted on Vercel) | Describers and accessibility coordinators |
| `apps/usher` | A command-line tool, Kiro hook and Kiro Power that finds videos with no description track in any repo or docs site, drafts tracks and opens them for review | Developers |
| `mcp/projectionist` | The custom MCP server used while building | Kiro |
| `published/` | Described versions of public-domain silent horror films, free to reuse | Anyone |

**Why consider it.**

- It copies the 2025 grand-prize shape: a reusable core whose power appears inside Kiro, plus apps in clearly different domains (InteractionKit).
- *Inference:* Skeleton Crew is probably less contested than Resurrection or Frankenstein. Category counts are not public.
- It gives the strongest Kiro story: Usher makes hooks and the Power visible in the video.
- The Skeleton Crew rule requires two separate app folders; this layout satisfies it.

**What it costs.** About +20 hours: core extraction 6, Usher 12, extra docs 2. That puts the plan near 154 hours against about 138 available.

**Decision rule.**

1. Take this variant only if the Nov 13 gate passes with margin **and** you have at least one teammate by Nov 16 (teams can have up to three members; ask in the Discord and the Participants tab).
2. If you stay solo, build Booth only and keep the code layout (`core`, `apps/booth`) so the split is possible later. Enter Resurrection.
3. The category is chosen at submission, so you can still switch up to the last day. Do not let the choice delay building the core.
4. If you go Skeleton Crew, cut first: the Crew app, mixed-audio export, the second demo clip.

**Risk.** A "skeleton" must stay lean and clear. If Usher is just a thin wrapper on Booth, judges will not see two apps. Usher must serve a different person doing a different job.


---

### 4.2 The Ferryman (rank 2; Costume Contest, alt. Frankenstein)

#### 4.2.1 What it is, who it is for, why it hurts

**One sentence.** A tool for the person left in charge of a dead relative's digital life: it finds their accounts from an email export, shows each platform's official closing or memorial process with a dated citation, drafts the requests, and tracks follow-ups until every account is closed.

**Pain, with sources.**

- Families spend about 12.5 months resolving financial matters at roughly 20 hours a week [R: Empathy Cost of Dying report, via Empathy]. Settling everything can take up to 20 months [R: Empathy, The Grief Tax].
- Platform processes differ and are not easy to find. Measured today: Google offers a wizard (close the account, request funds, obtain data) and says it cannot provide passwords; Apple's Legacy Contact route needs an access key and a death certificate, and some data is never accessible [M]. Facebook's help page could not be read by a program [M].

**Where I would be careful.** "Digital estate" is adjacent to legal advice. The product cites official sources and generates drafts; it never says what the law requires.

#### 4.2.2 Prior art and the real gap

| Existing | Does | Gap |
|---|---|---|
| Google Inactive Account Manager, Apple Legacy Contact [R] | Let a person plan *before* death | Useless when nobody prepared (the common case) |
| Empathy (a bereavement-support company) [R] | Employer and insurer programs for families | Not an open tool for an executor to run themselves; scope not verified here |
| Phylactery (2026 Kiroween) [R] | Sealed last words, opened together by friends | Pre-death, and about messages, not account closure |
| DeadBolt (2026 Kiroween) [R] | Crypto key succession by heartbeat | Pre-death, crypto only |

The gap: **discovery without cooperation** (the executor often does not know which accounts exist) plus **cited, dated process steps** plus **follow-up**.

#### 4.2.3 Architecture (deliberately mostly deterministic)

```text
Browser only (local-first)                     Optional services
  upload .mbox / .eml / Takeout export          Policy snapshot store (Supabase): URL, retrieved date, hash
  parse + discover in a Web Worker              Crew app: follow-up reminders and weekly digest
  account registry match (25 platforms)         LLM (optional): polish letter wording only, never facts
  lantern river UI (accounts by urgency)
  letter drafts (templates, filled from data)
  tracker (state machine)  -> export packet (PDF/print)
```

Discovery is rules, not a model: sender domain against a curated registry, subject patterns (welcome, receipt, invoice, renewal), `List-Unsubscribe` headers for newsletters, and money signals for urgency. That makes it testable, explainable and cheap, and it keeps raw email on the user's machine.

Account states: found, researched, drafted, sent (by the human), waiting, follow-up due, closed, blocked.

Priority order (from the pain, [J]): financial and fraud risk first, then recurring charges, then cloud photo and document libraries (deletion risk), then social profiles, then everything else.

#### 4.2.4 Properties (PBT)

1. Discovery finds the same accounts regardless of message order.
2. Duplicate messages from one platform never create two accounts.
3. Any account with a financial signal ranks above every social-only account.
4. An account never has two active closure requests.
5. No request is marked sent without an explicit human action.
6. Every registry entry has an official URL and a retrieval date, and none is older than the freshness limit you set.
7. Letters contain only fields the user provided; a missing field blocks the letter instead of inventing text.
8. No network request carries raw email content (test with a mocked network).
9. Follow-up due dates only move forward in time.

#### 4.2.5 Risks and spike tests

| # | Risk | Spike | Pass line | If it fails |
|---|---|---|---|---|
| R1 | Registry research is slow | Research and snapshot 25 platforms | 25 entries, each with official URL, process summary, documents needed, retrieval date, in about 12 hours | Cap at 15 platforms; say so |
| R2 | Discovery misses or mislabels accounts | Build a 400-message synthetic corpus including forwards, HTML-only mail and look-alike domains; also run on your own mailbox locally and count only aggregates | At least 90% of known accounts found; under 5% false accounts | Add manual add/remove; show confidence |
| R3 | Unreadable policy pages (Facebook-style) | Try all 25 URLs programmatically | Know which fail and flag them "verify manually" | Hand-written snapshot with date |
| R4 | Tone and sensitivity | Ask one person who has settled an estate to review the copy and flow | No "this is cold" or "this is wrong" findings left open | Rewrite; remove jokes; shorten |
| R5 | Legal overreach | Steering rule plus text review | Zero sentences that say what someone "must" do | Rephrase to "the platform states" |
| R6 | Theme becomes tacky | Show to two people | They say it feels respectful | Strip to a plain list with a lantern icon only |

#### 4.2.6 Kiro plan

| Feature | Artifact |
|---|---|
| Spec | Discovery, registry, tracker, drafting, follow-up; correctness properties above |
| Steering | `grief-tone.md`, `no-invented-policy.md`, `local-first-privacy.md`, `not-legal-advice.md`, reuse `accessibility.md` |
| Hooks | When a registry file changes, re-validate every citation URL and date; when a letter template changes, render all letters and show the diff |
| MCP | `mailbox-mcp` (parse and summarize an mbox for Kiro during development, synthetic data only) and `policy-snapshot-mcp` (fetch, hash, date, flag unreadable pages) |
| Agents | `policy-researcher` (citations only), `letter-drafter`, `privacy-reviewer` |
| PBT | The nine properties |
| Crew | `ferryman-followups`: due-date reminders, weekly sibling digest |
| Power | Optional: "digital estate registry" steering + MCP |

#### 4.2.7 Demo storyboard (2:55)

| Time | Screen | Voice-over |
|---|---|---|
| 0:00 to 0:15 | Dark river, one lantern | One true sentence about a real executor (interview, with permission) |
| 0:15 to 0:40 | Drop a synthetic mailbox; lanterns rise: 63 accounts | "Nobody tells you which accounts exist." |
| 0:40 to 1:15 | Sort by urgency; click a bank lantern, then Google, then Apple | Dated citation, documents needed, what the platform says it cannot do |
| 1:15 to 1:50 | "Ferry across": letter drafted; missing field blocks it; human sends | "It never invents a fact." |
| 1:50 to 2:20 | Tracker; Crew follow-up appears two weeks later | "It keeps going so you do not have to." |
| 2:20 to 2:45 | Network panel shows zero outbound requests with email content; property test results | Privacy proof, PBT |
| 2:45 to 2:55 | Title | Name |

#### 4.2.8 Pre-mortem

| Failure | Early warning | Prevention |
|---|---|---|
| Content workload hides the real product | Registry still under 15 platforms on Nov 20 | Start the registry on day 1 in parallel with code |
| Reviewer finds it morbid | Test readers wince | Dignity pass; ask a bereavement counselor or someone who has been through it |
| Judges question accuracy of policies | Stale citations | Retrieval date on every card; freshness check in a hook |
| Looks like a checklist app | "So it is a spreadsheet?" | Lead with discovery and the lantern interaction |
| Another estate entry appears | New repo with "executor" or "deceased" | Re-check Nov 20 and Nov 28 |

**Kill criteria:** fewer than 15 platforms with verified citations by Nov 20, or discovery precision under 85% on the synthetic corpus by Nov 22.

#### 4.2.9 Effort (hours): about 118

Registry research 12, discovery engine 12, mailbox parser and synthetic corpus 8, tracker 10, letters 8, lantern-river UI 18, two MCP servers 8, Crew 6, specs/steering/hooks 8, accessibility and polish 10, privacy tests 4, video/README/blog/social 14. About 20 hours less than Ghost Narrator and **more deterministic**, which is why its P(polished) is higher (0.65).

**Startup angle.** If you are genuinely founding a company, the plausible buyers are employers' benefits teams, estate attorneys and life-insurance bereavement programs [J]. The $10,000 Best Startup prize needs a real founder, LinkedIn profile and website.

---

### 4.3 Hexed Cart (rank 3; Costume Contest)

| Block | Analysis |
|---|---|
| Idea | A playable haunted shop where each checkout step uses a real dark pattern from a published taxonomy, plus a "lens" that labels the same tricks on other pages |
| Evidence | Princeton's study of about 11,000 shopping sites found 1,818 dark-pattern instances across 15 types [R]. The FTC's $2.5B Amazon Prime settlement (September 2025) concerned enrollment and cancellation tricks [R]. Dark-pattern rules are a live enforcement topic |
| Prior art | **Dark Pattern Manor** (2026 Kiroween game, spot-the-trick) [R]; **15 dark-pattern detector repos** on GitHub, several pushed in 2026 [M] |
| Why it ranks 3rd | The only topic that wins when you count *only* Design and Presentation. It has the highest chance of being finished and polished (P 0.75) |
| Why it ranks no higher | Innovation 5.5: the game half exists, the detector half exists. Impact 6.5: a media-literacy tool, not a need |
| How it would work | Shop with eight curses (countdown, pre-ticked add-on, confirmshaming, hidden fee, forced continuity, roach-motel cancel, sneak-into-basket, misdirection). Lens: DOM and text heuristics that flag each class, with the page evidence quoted |
| Property tests | The lens stays silent on generated benign interfaces (a false-positive bound); fires on every injected curse; flags carry the element and rule that triggered them |
| Spike | 30 saved pages (your own plus permissively licensed), count true flags and false flags | 
| Pass line | At least 80% of injected patterns found; at most 1 false flag per 10 clean pages |
| Kiro | A spec per detector; Playwright MCP to crawl fixtures; hook to run the corpus; steering forcing "possible dark pattern" wording; Crew weekly re-scan of a watch list |
| Demo | The judge is tricked live (a $19 lamp becomes $41), then the lens lights each trick with its name |
| Pre-mortem | Looks like Dark Pattern Manor with a lens added; false positives on real sites; naming companies invites legal risk (use your own shop and anonymized fixtures) |
| Kill criteria | A second dark-pattern entry appears with a lens, or false flags exceed the line by Nov 20 |
| Effort | About 100 hours |
| Choose this if | You want the surest polished Costume Contest entry and accept a lower ceiling |

### 4.4 The Possession Test (rank 4; Frankenstein; evolves this repo)

| Block | Analysis |
|---|---|
| Idea | An AI agent that perceives only what assistive technology exposes (accessibility tree and keyboard) tries to finish a checkout; where it fails you see why, a fix is proposed, and it tries again |
| Evidence | Chrome's team says agents use the accessibility tree as their primary data model, and ships an agent-ready toolkit [R]. WebAIM's 2026 survey found detectable WCAG failures on 95.9% of the top million home pages, averaging 56.1 errors per page [R] |
| Prior art | Ghostlight, Phantom Audit, Kiro A11y Agent, Accessibility Radar, ReForge-AI (all 2026) [R]. Two of them already use Playwright and the accessibility tree. Chrome's own toolkit covers the audit side |
| Why it ranks 4th | Highest reuse of existing work, strong Kiro story, Impact 8 |
| Why it ranks no higher | Innovation 5: the lane is full, and the first thing a judge sees is another accessibility auditor |
| Spike | Take one checkout fixture; have an agent complete it using only the accessibility tree; break the fixture; show the agent failing deterministically; apply a patch; show it passing |
| Pass line | The fail-then-pass run replays identically three times (a nondeterministic agent is the main risk) |
| Kiro | Existing spec and steering; Playwright MCP; Crew bot that patrols a production site nightly |
| Pre-mortem | Agent behavior varies between runs; hosting Playwright; static-only scanning (the current app) cannot prove anything about keyboards |
| Kill criteria | No deterministic fail-then-pass replay by Nov 18 |
| Effort | About 90 hours (reuse saves 30 to 40) |
| Choose this if | You refuse to leave the accessibility-repair lane. Then cut every static-only feature and sell the agent's journey |

### 4.5 Recall Reaper (rank 5; Frankenstein)

| Block | Analysis |
|---|---|
| Idea | Scan pantry or food-bank stock; match against live FDA (and USDA) recalls; re-check every day; answer in three states: recalled, no active recall matched, cannot verify |
| Evidence [M] | openFDA food enforcement: 29,598 records, newest 2026-11-04. In the 100 newest: 67 mention a lot or batch, 25 a date phrase, 20 a UPC-like number; median `code_info` is 12 characters, longest 302; 22 Class I, 47 Class II, 31 Class III |
| What that means | Matching is hard. Most records cannot be joined on a clean key. "Cannot verify" will be a *common* answer, which is the honest result but a weaker demo |
| USDA side | The FSIS recall endpoint returned HTTP 403 from my sandbox [M]. Unverified whether it works from a normal host |
| Prior art | Government recall alerts exist; no 2026 Kiroween hits [M]; consumer recall apps probably exist but I did not survey them |
| Properties | "Cannot verify" is returned whenever the lot is unparseable or missing; the word "safe" never appears in output; lot ranges include both endpoints; date formats round-trip |
| Spike | Take 50 real recall records; hand-build 20 pantry items (including 5 true matches and 5 near-misses); run your matcher |
| Pass line | All true matches flagged; zero true recalls reported as "no active recall matched" |
| Kiro | MCP wrapper over openFDA so Kiro can test against live data; hook that replays a corpus of past recalls after every matcher change; Crew daily heartbeat |
| Pre-mortem | Camera OCR of printed lot codes is unreliable; liability for a wrong "no match"; the demo needs a live recall that matches your prop |
| Kill criteria | Matcher misses a true recall in the spike |
| Effort | About 100 hours |
| Choose this if | You want a high-Impact, data-driven entry and can get a food-bank contact for one real quote |

### 4.6 Skelly Kit (rank 6; Skeleton Crew)

| Block | Analysis |
|---|---|
| Idea | A starter kit for microcontroller props where agents usually guess pins and timings; two apps (talking skull, visual doorbell) prove it |
| Evidence | The 2025 grand prize went to a template whose power appears inside Kiro (InteractionKit) [R] |
| Prior art | In 2026, Skeleton Crew has Coffin (a Flutter starter kit with two apps) [R]; no ESP32 kit found [M]. A haunted IVR phone (Arduino inside a 1950s telephone) exists as a single build [M] |
| Why it ranks 6th | Highest Presentation potential (a physical object on camera) but the lowest completion odds (P 0.40) for a software builder |
| Spike | Run a blink-and-servo program in a browser ESP32 simulator controlled by a command-line tool, from CI, in about 4 hours. I have **not** verified any simulator's free-tier terms or CLI behavior; check first |
| Pass line | A hook compiles the firmware and runs a simulator test automatically |
| Kiro | Hooks that register a new peripheral driver across the codebase (InteractionKit's move); MCP for serial and simulator; PBT on servo limits and debounce; Power; Crew heartbeat |
| Pre-mortem | Hardware debugging eats a week; judges cannot try hardware (the rules let the sponsor request access to uncommon hardware [R]) |
| Kill criteria | No simulator run in CI by Nov 15 |
| Effort | About 130 hours |
| Choose this if | You already own the parts and want the least crowded category |

### 4.7 Spectral Broadcast (rank 7; Resurrection)

| Block | Analysis |
|---|---|
| Idea | Send photos as audio over any voice channel and decode them in a browser |
| Prior art [M] | `lan1081210/sstv-tool-web`: a free browser SSTV encoder and decoder, WebAssembly, offline, GPL-3.0, pushed November 2026 (not tagged Kiroween). Also older Web Audio SSTV code and radio-control front ends |
| Consequence | The core trick is already available as a free web page. Novelty must come from the *workflow* (framing, error correction, triage cards), which is a smaller idea |
| Licensing | Reusing GPL code obliges your repo to be GPL-compatible. OSI-approved, so allowed, but it constrains the license of everything built on it |
| Impact | Real but small audience (emergency volunteers, rural clinics, ham groups) [J] |
| Verdict | **Drop** unless you find a distinct angle within a day. Innovation 6.5, P 0.50 |

### 4.8 Party Line (rank 9; Resurrection)

| Block | Analysis |
|---|---|
| Idea | Daily call-in circles for isolated older adults, hosted by an AI operator, with missed-call check-ins to family |
| Strength | Impact: loneliness among older adults is a recognized public-health concern (U.S. Surgeon General's 2023 advisory; I did not re-fetch it today) [J]. The phone is a device this group trusts, the same insight as Faxi |
| Weakness | Looks like a Faxi sequel. Live multi-party voice AI, telephony costs, recording consent and moderation each need a human in the loop. A phone call is hard to show in a video (Presentation 6) |
| Verdict | **Drop.** P 0.35 and the demo is the weakest in the set |

### 4.9 Headstone Whisperer (rank 10; Frankenstein)

| Block | Analysis |
|---|---|
| Idea | Reconstruct weathered inscriptions from several flashlight photos with per-letter confidence |
| Strength | Perfect theme, real volunteer community |
| Weakness | The real technique (reflectance imaging) needs controlled light directions; OCR on eroded stone is unreliable; you need real stone photos for the demo (physical access) [J]. Find a Grave and BillionGraves exist (not re-verified today) |
| Verdict | **Drop.** Impact 5.5, P 0.35 |

### 4.10 Zombie Property Radar (rank 11; Frankenstein)

| Block | Analysis |
|---|---|
| Idea | Combine a city's open data to find vacant "zombie" houses and generate evidence dossiers |
| Strength | The 2026 Innovation criterion names public datasets |
| Weakness | Data coverage differs by city and I did not test any portal; reads as a dashboard; no named user without a land-bank partner |
| Verdict | **Drop** unless you have a city partner this week |

### 4.11 The Accessibility Necromancer as it stands (rank 8)

| Block | Analysis |
|---|---|
| State | Working workbench: static HTML scan (F1 names, simple F2 to F4 heuristics), one `aria-label` repair, review gate, audit log, rollback, six fixtures, 94 unit and 65 fixture tests per its own task list |
| Strengths | Real engineering, honest uncertainty, strong specs and steering |
| Why it ranks low | Innovation 4: five 2026 entries in the same lane. Its own docs say target code is never executed, keyboard behavior is "inconclusive," there is no deployment, no video, and `KIRO_USAGE.md` says configuration "is not execution evidence" |
| Cost to become competitive | Adding real browser traversal is 30 to 40 hours and still lands in a full lane |
| Verdict | **Harvest, do not submit.** Reuse map below |

**What to take into either new project (saves about 15 to 20 hours):**

| Necromancer part | Reuse in Projectionist | Reuse in Ferryman |
|---|---|---|
| Review gate (approve or reject with reason) | Cue approval | Letter approval |
| Append-only audit log and JSON export | Description audit | Request history |
| State machine and its PBT | Cue lifecycle | Account lifecycle |
| Supabase session model and delete-all action | Projects | Cases |
| Design tokens and component set | Booth UI | Lantern UI (re-skin) |
| Steering: accessibility, evidence, security | Direct reuse | Direct reuse |
| Playwright and axe setup, CI scripts | Direct reuse | Direct reuse |

---

## 5. Decision memo: Ghost Narrator vs The Ferryman

| Dimension | Ghost Narrator | The Ferryman | Edge |
|---|---|---|---|
| Ceiling /50 | 42.5 | 41.0 | GN |
| Risk-adjusted /50 | 39.3 | 38.2 | GN (by 1.1; SD about 4.7) |
| Innovation in the 2026 field | Open lane; one adjacent theme collision | Open lane for after-death; two pre-death neighbors | GN, slightly |
| Technical uncertainty | **High**: vision-model quality, ffmpeg hosting, TTS timing | **Low**: mostly deterministic rules and curated content | **Ferryman** |
| Content workload | Low | **High**: 25 platform entries | GN |
| Hero demo | Eyes-closed playback (very strong, rare) | Lantern river (strong, familiar emotional register) | GN |
| Kiro depth that is load-bearing | Very high (MCP, PBT, critic agent, Crew, Power) | High (two MCP servers, PBT, Crew) | GN |
| User validation needed | A blind or low-vision listener | An executor to read the copy | Even |
| Risk of embarrassing output | A wrong line about the film | A wrong or stale policy claim | Even |
| Startup story | Vendors exist; an open tool for institutions | A product-shaped idea with named buyers [J] | Ferryman |
| Estimated effort | 134 h of about 138 available | 118 h | Ferryman |
| Break-even | Falls behind if P drops to 0.45 or Innovation to 6.5 | | |

**How to decide:** run the Nov 13 gate. If Ghost Narrator passes every line, build it. If it passes with one amber, build it but cut the Power, the Crew app and the second demo clip from day one. If it fails R1 or cannot ship a described clip, build The Ferryman. Do not mix the two.

### 5.1 The Nov 13 gate scorecard (print this)

| # | Test | Pass | Result (fill in) |
|---|---|---|---|
| G1 | A 60 to 90 second *Nosferatu* clip goes in and a WebVTT descriptions file comes out, automated | Yes, and under 5 minutes | |
| G2 | At least 20 drafted cues rated by a sighted reviewer; blind or low-vision listener if you can get one | At least 60% usable as written; at most 15% wrong or misleading | |
| G3 | Title cards read by the vision model | At least 90% of words exact on at least 8 cards | |
| G4 | Scheduler places every approved cue in a gap or marks it | 100% placed or labeled; properties 1, 2 and 7 pass 10,000 runs | |
| G5 | A vision model call works from your own cloud account | Yes | |
| G6 | You have written down the cost per minute of video | A number exists | |
| G7 | Outreach sent to at least three blind or low-vision contacts | Sent | |

Decision rule: **G1 to G5 all pass = Ghost Narrator.** Any fail = The Ferryman. G6 and G7 do not block, but missing both means you cannot honestly claim cost sense or user feedback.

### 5.2 If both fail

Take Hexed Cart (P 0.75) and push its Design and Presentation, or keep the Possession Test with a deterministic fail-then-pass replay. Both have lower ceilings, and neither is a fallback you would choose first.

---

## 6. Cross-cutting plan

### 6.1 Rule compliance checklist (from the official 2026 rules)

| Requirement | Do this |
|---|---|
| New project built October 30 to December 4 | New repo; disclose reused code from the Necromancer (this repository's root commit 6cf6100 is dated November 11, 2026, inside the window, so it qualifies; say so) |
| Public GitHub, OSI license visible in the About panel | Add `LICENSE` in the first commit; check the sidebar after pushing |
| `/.kiro` at repo root, not gitignored | Commit it day one; test with `git check-ignore -v .kiro/specs` |
| Working app URL | Deploy by Nov 16; judge path needs no worker. The project must stay online and free to use until judging ends on January 29, 2027 |
| Credentials in the private Devpost field | Put demo credentials there only |
| Text description | Problem, person, features |
| Video under 3 minutes, public YouTube, no copyrighted music | Own or CC0 music; captions; check on a phone speaker |
| Kiro write-up answering the eight official questions | Use them as headings in `KIRO_USAGE.md`; one proof per answer |
| Category and bonuses selected | Resurrection (Ghost Narrator) or Costume Contest (Ferryman) |
| Skeleton Crew only: two separate app folders | Not applicable unless you choose Skelly Kit |

### 6.2 Bonus prizes: realistic read

| Prize | Value | Condition | Advice |
|---|---|---|---|
| Best Demo | $1,000 | Highest Presentation in the overall top 10% | Free; spend time on the video |
| Best Kiro Crew App | $1,000 | Separate repo, evaluated from the top 50 submissions | Only worth building if the main entry is strong |
| Bonus Blog | 2,000 Kiro credits | Top 100 scoring entries with a blog post written for Kiroween 2026 | Cheap; write on Dec 2 |
| Social Blitz | 3-month Pro+ | Original post starting with #KiroweenHackathon26, judged on insight | Write it yourself, no AI polish |
| Best Startup | $10,000 | Real founder, LinkedIn, website | Only if true |
| Best Student (per category) | $1,500 + Pro Max | Every member a student | Only if true |
| Best Ghost of Kiroween Past | $2,000 | Registered for 2025 | Check your Devpost history |

An entry can win one overall or one category prize plus any bonuses, so Best Demo, Blog and Social are free upside on top of the main prize.

### 6.3 Calendar with gates and re-checks

| Date | Event |
|---|---|
| Wed Nov 11 | Decide the name; set AWS Budgets alarms ($25, $50); start outreach to blind or low-vision contacts and to possible teammates; request Kiro credits if not done (deadline Dec 1, 12:00 PM PT) |
| Thu Nov 12 | Run G1, G3, G5 (pipeline, title cards, model access) |
| Fri Nov 13 | **Gate.** Fill in the scorecard. Decide |
| Nov 14 to 16 | Skeleton: repo, license, `.kiro`, deploy, upload, cue list, WebVTT export |
| Nov 17 to 21 | Core: scheduler and properties, review gate, critic, title cards |
| **Fri Nov 20** | **Re-scan GitHub** for new overlapping entries (audio description, estate, executor) |
| Nov 22 to 25 | Kiro depth: MCP server, hooks (with logs), bugfix spec, Crew repo |
| Nov 26 to 29 | Polish, accessibility pass, second demo clip, second round of listener feedback |
| **Sun Nov 29** | **Feature freeze.** Re-scan GitHub again |
| Nov 30 to Dec 1 | Code lock; README; `KIRO_USAGE.md`; record the video twice |
| Dec 2 | Blog post; social post; Devpost draft complete |
| **Thu Dec 3** | **Submit** |
| Fri Dec 4 | Buffer only (deadline 2:00 PM PT) |

### 6.4 Video rules that decide Presentation (20% of the score)

1. First 15 seconds show the hero moment, not a logo.
2. Name one real person and one real consequence in the first 30 seconds.
3. Show the product working end to end once, without cuts.
4. Spend 20 of the 180 seconds on Kiro: one hook run, one property counterexample, one MCP call.
5. Caption everything; do not trust the sound.
6. Record twice. Watch it on a phone with the sound low.
7. End on the name and the URL.

### 6.5 What would make me change this recommendation

- A public 2026 entry appears that does audio description with timing (re-check Nov 20 and 28).
- The vision model cannot describe silent footage acceptably (R1).
- You learn you cannot reach any blind or low-vision listener at all (then the Ferryman's user path is easier).
- You turn out to be a founder or student (then bonus prizes shift the value, but not the ranking).

### 6.6 Budget and cost (AWS + Vercel)

> Unverified, do not quote. Only the Polly, Vercel and credit rows under "Verified" were checked. Every estimate below is a planning assumption. Use `docs/COST.md` for any figure that appears in the README, video or product copy.

**Verified on the vendors' pages today**

| Item | Price |
|---|---|
| Amazon Polly Standard voices | $4 per 1M characters |
| Amazon Polly Neural voices | $16 per 1M characters (speech marks are billed the same way) |
| Polly free tier | Standard: 5M characters per month. Neural: 1M per month for the first 12 months |
| New AWS accounts (opened since July 15, 2025) | Up to $200 in credits, usable for 6 months on a free plan |
| Vercel Hobby | $0. 100 GB transfer, 1M function invocations, 1 GB Blob |
| Vercel Pro | $20 per month |
| Vercel Hobby terms | Non-commercial only. "Commercial" includes any financial gain for anyone involved in producing the project |

**Estimates (assumptions, not verified)**

| Piece | Estimate | Assumption |
|---|---|---|
| Vision drafts | About $0.01 to $0.02 per shot (draft plus critic) | Mid-tier model near $3 in and $15 out per 1M tokens, about 2,000 input tokens per shot. **I could not read Bedrock's current per-token prices; check them first** |
| 2-minute test clip | About $0.25 | About 15 shots |
| Development month | About $10 to $40 | About 100 test runs plus 5 demo films |
| Polly Neural | Under $2 total | A 10-minute film is about 6,000 characters, about $0.10 |
| S3 storage | Pennies | A few GB of demo clips |
| Worker on Lambda | $0 to $5 | Per-job pricing; small clips |
| Worker always on | $15 to $40 per month | Small server; price from memory |
| Supabase | $0 on the free tier; about $25 per month if you outgrow it | From memory |

**Totals**

| Setup | Total for the month |
|---|---|
| Lean (Lambda worker, Vercel Hobby, free tiers, cheap model while developing) | Earlier estimate, superseded by [`docs/COST.md`](../COST.md) |
| Comfortable (Vercel Pro $20, a better model for final clips, small always-on worker) | Earlier estimate, superseded by [`docs/COST.md`](../COST.md) |
| Runaway (top-tier model on every iteration, public upload, services left on) | $300 or more |

**Rules that keep it lean**

1. **Day one:** set AWS Budgets alarms at $25 and $50.
2. Cache every frame description by image hash; never pay twice for the same frame.
3. Develop on the cheapest vision model that is usable; switch to a better one only for the final demo clips.
4. The judge path uses pre-processed clips. Put any live generation behind a daily cap or an invite code, because an open upload button has no cost ceiling.
5. Keep everything online until January 29, 2027 (the rules require free access through judging). Budget three months, not one.
6. If you enter Best Startup or expect revenue, pay for Vercel Pro instead of using Hobby.
7. Your 4,000 Kiro credits cover Kiro usage only, not AWS. Request them before Dec 1, 12:00 PM PT.

If your AWS account is new, the $200 credit alone could cover the whole project.

### 6.7 Realistic odds

These are my estimates, not data, and they assume a **polished, working, public** entry.

| Outcome | Rough chance |
|---|---|
| Overall 1st, 2nd or 3rd | About 3 to 6% |
| Best Resurrection (or Skeleton Crew) category prize | About 8 to 15% |
| Any cash prize, including Best Demo or Best Kiro Crew App | About 15 to 25% |
| Blog bonus | Likely if your score is in the top hundred or so and you publish the post |

Multiply by about 0.6 for the chance of reaching a polished state (section 2.1). A half-finished entry has close to zero chance at the top prizes.

Biggest levers, in order: finishing, the video, one real blind or low-vision listener's feedback, visible Kiro evidence, and not overclaiming.

---

## 7. Appendix

### 7.1 Open questions for you

1. ~~Which cloud?~~ **Answered: AWS + Vercel.** Still open: is your AWS account new (the $200 credit applies only to accounts opened since July 15, 2025), and which vision model will you test first? I have not checked your account access.
2. Are you a student, a founder, or a 2025 registrant? Each unlocks a bonus prize.
3. Can you spend ~6 productive hours a day for 23 days? Ghost Narrator needs almost all of that.
4. Do you know anyone blind or low-vision, or an executor? Either route needs a human.
5. Can you find at least one teammate by Nov 16? It decides whether the Skeleton Crew variant (4.1.13) is realistic.

### 7.2 Corrections to my earlier documents

- The slogan "the tests prove it never talks over the actors" does not hold on a silent film (section 4.1.4).
- Spectral Broadcast and Hexed Cart were rated higher before prior art was found (section 1.5).
- "Zero 2026 overlap" is replaced by "no public overlap found as of Nov 11," because most entries are private or sparse until the deadline.

### 7.3 Not verified in this session (do not quote as fact)

- Any vision-model output quality, OCR accuracy on title cards, or text-to-speech timing.
- Bedrock vision-model per-token prices (the page did not show them clearly), and access and quotas in your account. Polly and Vercel prices were verified. Lambda, S3, Fargate and Supabase prices are from memory.
- Any browser hardware simulator's free-tier terms or CLI behavior.
- The USDA FSIS recall endpoint (blocked from the sandbox).
- Share of online video lacking description; Empathy's exact methodology.
- Existence and scope of consumer recall apps, cemetery apps, senior phone programs beyond the repos named.

### 7.4 Sources

- Kiroween 2026 overview, rules and criteria: https://kiroween.devpost.com/ (copy in this repo's `kiroween.md`)
- Kiro Crew and Apps: https://kiro.dev/docs/crew/ and https://kiro.dev/docs/crew/apps/
- Winners and patterns: `KIROWEEN_2026_WINNING_TOPICS.md`, sections 0 and 1
- Vision impairment: https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment ; https://pmc.ncbi.nlm.nih.gov/articles/PMC7820390/
- ADA Title II extension: https://www.federalregister.gov/documents/2026/04/20/2026-07663/extension-of-compliance-dates-for-nondiscrimination-on-the-basis-of-disability-accessibility-of-web
- Audio description: https://www.w3.org/WAI/WCAG22/Techniques/html/H96 ; https://ableplayer.github.io/ableplayer/ ; https://dcmp.org/learn/623-description-key---about-the-key ; https://pmc.ncbi.nlm.nih.gov/articles/PMC10956524/ ; https://updates.wistia.com/publications/expand-accessibility-with-standard-and-extended-audio-descriptions
- Film: https://archive.org/details/NosferatuSilent
- Ghost Captions: https://github.com/explozn87/ghost-captions
- Estates: https://www.empathy.com/employer-resources/probate-is-like-a-second-job-for-employees-who-have-suffered-a-loss ; https://www.empathy.com/blog/introducing-the-grief-tax-research-report ; https://support.google.com/accounts/troubleshooter/6357590 ; https://support.apple.com/en-us/102631
- Food recalls: https://api.fda.gov/food/enforcement.json
- Dark patterns: https://webtransparency.cs.princeton.edu/dark-patterns/ ; https://search.ftc.gov/news-events/news/press-releases/2025/09/ftc-secures-historic-25-billion-settlement-against-amazon
- Agents and the accessibility tree: https://developer.chrome.com/blog/agent-ready-toolkit ; https://webaim.org/projects/million/
- SSTV prior art: https://github.com/lan1081210/sstv-tool-web
