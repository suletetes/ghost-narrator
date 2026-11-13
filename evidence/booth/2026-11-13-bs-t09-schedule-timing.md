# BS-T09: timing to reschedule 200 cues

- Run at (UTC): 2026-11-13, about 20:04 (sandbox clock)
- Git SHA at the run: 5d18729 (this record adds only documentation)
- Limit: REQ-STU-003 (`.kiro/specs/ghost-narrator/requirements.md`) says the studio shows the new result within 2 seconds for a clip of up to 200 cues. The code labels the values 2 s and 200 cues as Assumption A-39 (`apps/booth/lib/limits.ts`).
- Raw log: `evidence/booth/2026-11-13-bs-t09-schedule-timing.log`

## What was timed

A one-off Node script bundled with the repo's esbuild and run with Node 22.23.4 on Linux x86_64, 8 CPUs. It called the same core function that the server route uses (`schedule`, through `scheduleInput`) and the browser function (`scheduleForClient` in `apps/booth/lib/useSchedule.ts`). It did not call the HTTP route or the repository, so the database and response costs are not in these numbers. The script was not committed.

Both scenarios use duration 600000 ms, 10 shots of 60000 ms, 200 approved cues with duration 900 to 1300 ms, and the default scheduler config (margin 250 ms, tolerance 2000 ms). Each run followed one warm-up call and five timed calls.

| Scenario | Cue anchors | Speech spans | Placed / unplaced |
|---|---|---|---|
| spread | 1000 + i x 2900 ms | 19 spans of 3000 ms, one every 30000 ms | 196 / 4 |
| dense | 1000 + i x 1000 ms | none | 156 / 44 |

## Result

| Scenario | Call | Min | Median | Max |
|---|---|---|---|---|
| spread | server (`schedule`) | 2242.7 ms | 2291.6 ms | 2366.0 ms |
| spread | browser (`scheduleForClient`) | 2272.6 ms | 2334.0 ms | 2404.2 ms |
| dense | server (`schedule`) | 1234.3 ms | 1278.2 ms | 1300.3 ms |
| dense | browser (`scheduleForClient`) | 1239.1 ms | 1240.2 ms | 1279.4 ms |

- The client and server results were equal in every run of both scenarios.
- In the spread scenario the median is about 15 percent over the 2 s limit, and the fastest run is also over it. The limit is not met on this machine for this input.
- In the dense scenario every run is under 2 s on this machine.

These numbers come from one sandbox machine. They do not show how another machine or a browser on a laptop would perform.
