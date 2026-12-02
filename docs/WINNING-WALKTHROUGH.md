# Winning live walkthrough

A two-minute recorded walkthrough of the **actual website**, not a slide deck. The pitch deck and its 30-second narration are for a quick overview; this is the submission video. Record screen and audio together at 1280 by 720, narrate the exact lines below, and keep the whole thing under 3 minutes.

Deadline: 2026-12-04 14:00 PT. Public on YouTube. No third-party music or trademarks.

## Before recording (5 minutes)

1. Confirm the app is up: open `https://ghost-narrator.vercel.app` logged out. Home, About, Demo, Projects, States and Usher all return 200.
2. In the browser, click **Enter invite code** in the header and enter the code from the private Devpost field. Confirm the header shows **DESCRIBER**. The code must never appear on screen or in audio.
3. Prepare a short real clip (30 to 60 s) with speech gaps. A phone video of someone talking works. Do not use a synthetic colour-card clip for the video.
4. Clear browser notifications, set zoom to 100%, hide bookmarks bar, close other tabs. Use a clean profile with no personal data visible.
5. Check the tab title is "Projects : Ghost Narrator" and the focus ring is visible. Turn on a visible mouse highlight if your recorder supports it.

## Shot list

### 0:00 to 0:12 - The promise (home page)

Click **Home**. Let the hero load. Move the scheduler sliders once so the status text changes from **Placed** to **Unplaced**, then tick **Allow an extended pause** so it becomes **Extended**.

Say: "Ghost Narrator. Audio description that never covers speech. AI drafts each line from video frames, a human approves it, and a deterministic scheduler fits it into the gaps. Here, move speech later and the line becomes unplaced, never laid over speech."

Why: this demonstrates the core guarantee in the first 12 seconds with zero setup.

### 0:12 to 0:25 - The labeled sample (demo)

Open `/demo`. Show the cue list, statuses and the timeline with four lanes. Press `A` with a cue focused to approve it and watch the live region update.

Say: "This is the labeled sample. Nothing is saved and no AWS call happens. Each line is a draft until a person approves it. The timeline shows speech, title cards, cues and pauses as text, not just colour."

Why: shows a working review surface before any upload risk.

### 0:25 to 0:50 - Real pipeline (upload and analysis)

Go to **Projects**. Create a project: type a title, choose the prepared clip, click **Create project and upload**. Wait for the project row to appear. Open it. Click **Start analysis**. Let the stage stepper run to **done**. Keep the recording rolling; it takes under a minute on a short clip.

Say: "Now a real clip. Upload, then eight stages: probe, shots, title cards, speech map, drafts, critic, measure and schedule. Each stage writes its record, so a failure keeps the finished work. The model that drafts is Bedrock Nova Lite."

Why: proves the live pipeline actually runs, which most entries cannot show.

### 0:50 to 1:20 - The human gate (studio)

In the **Studio** tab, select a draft cue. Click **Approve** on one accurate cue. Click **Edit text** on a cue that needs a small fix, type a correction, save. Click **Reject** on one cue with a reason. Show the counts change: Draft, Approved, Rejected. Open the **Inspector** to show model id, prompt version and spoken length. Open the **Audit log** tab and show the decisions in order.

Say: "Only a person changes a status. Approve, edit, reject, each recorded with an actor and a timestamp. The inspector shows which model and prompt made the draft and how long the speech actually renders. The audit log is append-only. Drafts and rejected lines never reach export."

Why: this is the strongest differentiator. Judges score human agency and trustworthiness.

### 1:20 to 1:40 - Placement and listen

Open the **Player** tab. Show the placed cue in the timeline. Click **Listen to the described track**. Let one cue play with captions and the transcript visible. Show the text equivalent below the video.

Say: "The scheduler placed this line in a real gap, with clear time on both sides. In listen mode the description plays in the gap and the transcript stays visible. Browsers do not play description tracks natively, so this is the fallback."

Why: demonstrates WCAG 1.2.5 workflow without claiming conformance.

### 1:40 to 2:00 - Export and close

Open the **Export** tab. Click **Export WebVTT and sidecar**. Show the two download links and the H96 explanation. Open the `.vtt` in a text editor briefly so the cue text and timestamps are visible. Return to the project list and end on the live URL.

Say: "Export is WebVTT plus a JSON sidecar for extended pauses, with an optional audio mix. It contains only approved and extended cues. The product supports a WCAG 1.2.5 workflow and does not claim conformance. Ghost Narrator. Frankenstein category. Kiroween 2026."

Why: ends on a real artifact and an honest claim.

## What not to say or show

- Do not claim WCAG conformance. The correct phrase is "supports a WCAG 1.2.5 workflow".
- Do not say a Kiro hook fired, an agent reviewed a cue, or a Crew run happened. No session records exist for those.
- Do not show the invite code, any key, an account id, a presigned URL, or a console page with credentials.
- Do not say "no real clip has run" or "not deployed". Both are false.
- Do not use unverified numbers. Every number in the deck is sourced in `evidence/gate/BROWSER-SWEEP.md`.
- Do not claim every cue is correct. Every line is a draft until a person approves it.

## Judge criteria mapped

| Criterion | Where it is earned |
|---|---|
| Potential Impact | 0:00 to 0:12, the sourced problem and the guarantee |
| Technological Implementation | 0:25 to 0:50, eight live stages and a real model call |
| Design | 0:50 to 1:40, three-pane studio, inspector, audit log, text timeline |
| Innovation / Idea | The deterministic no-overlap guarantee and the human gate |
| Presentation | Clean recording, exact narration, real artifacts, honest close |

## After recording

1. Export under 3:00, upload publicly to YouTube with no unlisted restriction.
2. Paste the URL into `devpost-answers.txt` and the Devpost form.
3. Verify the video opens logged out in an incognito window.
4. Submit before 2026-12-04 14:00 PT. Do not wait for the last hour.

## If time is short

Record only segments 0:00 to 0:12, 0:50 to 1:20 and 1:40 to 2:00, joined with a one-line bridge. That still shows the guarantee, the human gate and a real export in about 70 seconds.
