# evidence

Proof of how Kiro was used and how the tests were run. Everything here comes from real runs.

Status: one entry so far, `runs/2026-11-12-price-retrieval/` (vendor price retrieval). No hook, property-test or Crew runs are recorded yet. Entries are added only after the corresponding run happens.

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
