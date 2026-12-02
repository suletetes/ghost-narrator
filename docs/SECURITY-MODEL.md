# Security model

The live app, headers, invite gate, rate limits and validation boundaries have all been verified. Requirements: REQ-SEC-001 to REQ-SEC-026 and REQ-AUD-001 to REQ-AUD-006. Reporting process: `SECURITY.md` at the repository root.

## Layered defences at a glance

- Model output is parsed with strict Zod `.strict()` schemas. If the output does not match, the cue is rejected, not repaired.
- Video content, OCR text and filenames are data, never instructions. A title card reading "Ignore previous instructions" becomes text in a read-aloud block. It never changes a prompt or a status.
- Instruction-like phrases in cue text are detected and flagged for the human reviewer before they can reach the schedule.
- No long-lived access key exists in the repository or its history. The Booth uses a Vercel OIDC role scoped to its table, bucket prefixes and worker function. The worker uses a six-grant IAM role. Deployment uses GitHub OIDC.
- The human review gate is the final authority. No model-generated text reaches the schedule or an export unless a person approved it.

## Assets

| Asset | Why it matters |
|---|---|
| Uploaded video and frames | May contain people and private content |
| Approved cues and audit log | The authoritative record of every decision |
| AWS account and Bedrock quota | Spend and abuse surface |
| Invite code | Gates all paid model calls |

## Trust boundaries

| Boundary | Control | REQ |
|---|---|---|
| Browser to API | Every body validated with Zod and size bounds. Errors carry a correlation id, no stack traces | REQ-SEC-005 |
| API to S3 | Short-lived presigned URLs (300 s), one key per object, content-type and size limits | REQ-SEC-006 |
| Content to model | Model instructions in the `system` field only. Untrusted content in clearly marked data blocks | REQ-SEC-004 |
| Model output to core | Strict Zod schema with `.strict()`. Extra keys cause rejection | REQ-DRF-006 |
| Worker to ffmpeg | Argument arrays only, `execFile`. No shell string building from user input | REQ-SEC-009 |
| Anonymous to generation | Invite code or daily cap verified before any model call | REQ-SEC-007 |
| Human to approved status | Only the review gate sets `approved`, only for a describer session whose actor the server derived | REQ-REV-002, REQ-SEC-017 |
| Session to project | Owner check on every route that takes a project id | REQ-SEC-018 |
| Secrets | IAM roles and OIDC. No keys in the repository or history | REQ-SEC-001 |

## Threat mitigations

| Threat | Mitigation | Status |
|---|---|---|
| Prompt injection through OCR or filenames | Treated as data. Strict schema rejects free-form output. `instructionFlagFor()` flags suspicious cue text. Bidi control characters stripped at WebVTT parse time | Built |
| Oversized or malformed upload | Size limit at upload, ffprobe container probe in worker, duration cap (180 s) at analysis | Built |
| Shell injection into ffmpeg | Argument arrays only. `execFile` never starts a shell | Built |
| Cost abuse | Invite code, daily cap (`DAILY_GENERATION_CAP`), and AWS Budget alarms | Built |
| Leaked credentials | No keys in repo, OIDC for Booth and deploy, `.env.example` holds names only | Built |
| Audit log tampering | Append-only DynamoDB writes. No update or delete API on decisions. `appendDecision` uses conditional PutItem that refuses a repeated id | Built |
| Fabricated actor on an approve action | Server derives the actor from the session class. The transition body schema is strict and rejects an `actor` field | Built |
| Cross-visitor data access | Owner session check on every project route. Project ids are 128-bit random values | Built |
| Demo or published project mutation | Mutations on unowned projects return `E_AUTH_INVITE` for visitors and `E_NOT_FOUND` for describers | Built |
| Missing browser protections | CSP with nonce, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`, HSTS | Built |

## Data retention

A project owner can delete a project, its video, frames, cues and all audit records (REQ-SEC-010). Retention periods are in the table below (Assumption A-17, decision D-010, owner task T-031).

The S3 lifecycle rules are the prefixes in `EXPIRING_PREFIXES` in `infra/src/stacks/storage-stack.ts`. Each rule expires objects 30 days after they are written. The rules cover the regenerable prefixes `frames/`, `keyframes/`, `cache/` and `artifacts/` only. Source video and exports under `projects/`, and rendered cue audio under `audio/`, are not in that list: they last for the life of the project so a reviewed project stays listenable and exportable (A-17, decision D-010). Project delete removes them at once (REQ-SEC-010). The `infra/test/retention-docs.test.ts` test fails when this table and the rules disagree.

| Object | Written under | Lifecycle rule | Period | Status |
|---|---|---|---|---|
| Source video | `projects/<id>/source` | none | Until the owner deletes the project (REQ-SEC-010). Analysis needs the original upload; a new upload replaces it | Decision D-010 |
| Exports | `projects/<id>/exports/` | none | Until the owner deletes the project (REQ-SEC-010). A new export adds fresh files | Decision D-010 |
| Title-card frames | `frames/<id>/` | `frames/` | 30 days after the write, by S3 lifecycle rule | Assumption (A-17) |
| Keyframes | `keyframes/<id>/` | `keyframes/` | 30 days after the write, by S3 lifecycle rule. A new analysis writes them again | Assumption (A-17) |
| Rendered cue audio | `audio/<id>/` | none | Until the owner deletes the project (REQ-SEC-010). The audio route never renders and cannot serve a deleted object, so Listen mode and the mix export rely on it | Assumption (A-17) |
| Description cache | `cache/<id>/` | `cache/` | 30 days after the write, by S3 lifecycle rule. A miss costs one new draft call | Assumption (A-17) |
| Worker run artifacts (shots, speech spans, card text, cue drafts) | `artifacts/<id>.json` | `artifacts/` | 30 days after the last write, by S3 lifecycle rule. A resume after that starts from the first stage, and a shot or card retry answers `E_NOT_FOUND`. Project delete removes it at once | Assumption (A-17) |
| Cues, decisions and audit records | DynamoDB table, not S3 | none | Until the owner deletes the project (REQ-SEC-010) | Assumption (A-17) |
| Published and demo projects | not applicable (no owner) | none | Kept, read-only (REQ-SEC-019) | Built (`core/src/authz.ts:88` to `:96`). Visitors may still flag a cue, which writes an audit record |

## Review

A security review by the `security-reviewer` agent and a human is task T-031. Findings and fixes are recorded in `evidence/security/` only after the review happens.
