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

A project owner can delete a project, its video, frames, cues and all audit records. The table below shows how long each object type is kept.

| Object | Lifecycle | Period |
|---|---|---|
| Source video | No expiry rule | Life of the project. Owner delete removes it |
| Exports | No expiry rule | Life of the project. Owner delete removes it |
| Title-card frames | S3 lifecycle rule on `frames/` | 30 days after write |
| Keyframes | S3 lifecycle rule on `keyframes/` | 30 days after write |
| Rendered cue audio | No expiry rule | Life of the project. Listen mode and the mix export rely on it |
| Description cache | S3 lifecycle rule on `cache/` | 30 days after write. A cache miss costs one new draft call |
| Worker run artifacts | S3 lifecycle rule on `artifacts/` | 30 days after last write |
| Cues, decisions, audit records | DynamoDB, no lifecycle rule | Life of the project |

The `infra/test/retention-docs.test.ts` test fails when the S3 rules and this table disagree.
