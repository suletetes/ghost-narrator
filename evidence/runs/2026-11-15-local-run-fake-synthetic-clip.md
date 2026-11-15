# Local analysis run, fake adapters, synthetic clip

Date (UTC): 2026-11-15. Branch: audit/full-system-audit. Run by hand in a shell with `node scripts/run-local-analysis.mjs --clip <clip> --out <folder>`, not by a Kiro hook. Node 22.20.0. ffmpeg 9.0.2 essentials build from gyan.dev, put on PATH for this run only.

The clip is synthetic and is not committed. It was made with ffmpeg lavfi sources: red for 3 s, black for 2 s, blue for 3 s, with a 440 Hz tone for 3 s, silence for 2 s and a 660 Hz tone for 3 s, 320 by 240 at 25 frames per second, H.264 and AAC. This run is not a G1 result: the clip is 8 s long and the drafter and measurer are fakes. It shows that the real ffmpeg stages run end to end on a real file.

# Local analysis run

Fake run. The drafter and the measurer were the fake adapters, so the cue text and lengths are not model output and not measurements. ffmpeg and ffprobe were real.

- Clip: gn-test-clip.mp4, 66184 bytes, SHA-256 67ea3807fc89734ef9db7292682320f60e906511e0bf555ac9f1f03de9b5177a
- Started (UTC): 2026-11-15T17:18:24.589Z
- Wall time of the whole run: 3392 ms
- Outcome: done
- Counts: 2 shots, 1 title cards, 2 speech spans, 2 cues, 0 placed, 0 unplaced

| Stage | State | Error code | Time |
| --- | --- | --- | --- |
| probe | done | none | 321 ms |
| shots | done | none | 1293 ms |
| title-cards | done | none | 1347 ms |
| speech-map | done | none | 343 ms |
| drafts | done | none | 31 ms |
| critic | done | none | 3 ms |
| measure | done | none | 25 ms |
| schedule | done | none | 4 ms |

This report records no cost. Read the cost for a live run from the AWS bill, and record it in `docs/COST.md` with its source.


## Tests that skip without ffmpeg

With the same ffmpeg on PATH, `npx vitest --run worker/test/ffmpeg.binary.test.ts mcp/projectionist` reported 9 files passed, 84 tests passed and 3 skipped (the 3 skips are the symbolic link tests, which need a privilege on Windows). It includes the real-clip tests in `worker/test/ffmpeg.binary.test.ts` (4 tests) and `mcp/projectionist/test/detectShots.test.ts` (1 test), which skip when ffmpeg is missing.

