# Demo script

**Status:** Draft storyboard. Nothing is recorded. The video must be public on YouTube and under 3 minutes (REQ-DEM-005). Target length 2:55. Show only behavior that exists on the day of recording. If a segment is not built, cut it and shorten the video.

## Clips

| Clip | Why | Source |
|---|---|---|
| Clip A: silent film with title cards | Shows title cards read aloud and scheduled around | A public-domain film in `published/` with provenance. Decision pending, task T-026 |
| Clip B: clip with real speech | Shows the speech guarantee. A silent film has no dialogue, so it cannot show this | CC0 or public-domain clip with speech. Decision pending, task T-026 |

## Storyboard

| Time | Screen | Narration | Must exist |
|---|---|---|---|
| 0:00 to 0:15 | Title and a short clip | Many videos have no audio description. Writing one by hand is slow. | Nothing built |
| 0:15 to 0:30 | Booth upload of clip A | Ghost Narrator drafts description from the video frames. A person approves every line. | Upload, draft |
| 0:30 to 0:55 | Shot list and drafted cues | Each shot gets a draft. Confidence is shown. | Draft view |
| 0:55 to 1:20 | Title card clip A | A title card is read aloud as a block. The scheduler treats it as occupied time. | Title card detection, OCR |
| 1:20 to 1:50 | Review gate, keyboard only | The describer approves, edits or rejects. Only approved lines go on. | Review gate |
| 1:50 to 2:15 | Clip B timeline | Speech spans are marked. Descriptions go only in the gaps. | Speech map, scheduler |
| 2:15 to 2:30 | Drag a gap wider in the demo | Placement changes. A line that did not fit now fits. A line that cannot fit becomes a labeled pause. | Demo scheduler |
| 2:30 to 2:45 | Export WebVTT | Exported file holds exactly the approved cues. | Export |
| 2:45 to 2:55 | Kiro artifacts in the repo | Specs, steering, hooks, agents and property tests. | `.kiro/` |

## Narration rules

- Use the honest claim exactly. Do not say the product makes a video WCAG compliant.
- Say "supports a WCAG 1.2.5 workflow".
- Quote no statistic that is not in `docs/COST.md` or sourced in the README.
- Do not show or mention features marked Planned.
- Do not show account ids, keys or console pages with them.

## Checklist before recording

- [ ] Deployed URL works logged out
- [ ] Demo data comes from a real pipeline run with date and commit recorded
- [ ] Clip provenance and license shown in the repo
- [ ] Screen reader and keyboard flow rehearsed
- [ ] Captions added to the video
- [ ] Length checked under 3:00
