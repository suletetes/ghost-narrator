# evidence

Proof of how Kiro was used and how the tests were run. Everything here comes from real runs.

Status: `runs/` holds vendor price retrieval, npm audit logs and script runs of the project checks. Script runs are not Kiro hook runs. `pbt/` holds property-test logs, which are script runs and not Kiro runs. No Kiro hook or Crew runs are recorded yet. Entries are added only after the corresponding run happens. How to record Kiro evidence: `HOW-TO-RECORD.md`.

## What goes here

- Redacted hook logs
- Property-based test seeds and the fixes they led to
- Crew outputs

## Redaction rules

Remove or replace before committing:

- AWS account IDs, access keys, session tokens, ARNs that include an account ID
- Email addresses, usernames and IP addresses
- Signed URLs and presigned query strings
- Invite codes and any value from `.env.example` variable names
- Absolute local paths that include a personal name

Mark each replacement as `[redacted]` so the log still reads correctly. Do not edit results, timings or error messages. If a log cannot be shared safely, leave it out and say so in the entry.

## ui-responsive

Real Chromium measurements of the Booth at 320 to 1920 px. Regenerate with `scripts/measure-responsive.mjs` and `scripts/measure-focus.mjs` (the headers explain the one-off Playwright install). Only a small set of PNG screenshots is kept to avoid bloating the repo.

`results.md` was committed on 2026-11-12 (commit da43135) from an earlier version of the measure script. Its rows include the prototype paths `/projects`, `/projects/new`, `/projects/new/analysis`, `/settings` and `/studio`, `/studio/audit`, `/studio/export` and `/studio/listen`. Those paths now answer a 308 redirect to `/app` (`apps/booth/src/flat-routes.ts`). The current `ROUTES` constant in `scripts/measure-responsive.mjs` lists other routes, so a rerun does not reproduce those rows. The `approve-all-dialog` row needs an approve-all control, which the current Booth does not have (UD-015 in `ghost-narrator-ui/ui.md` is Not planned). The rows are kept as recorded.
