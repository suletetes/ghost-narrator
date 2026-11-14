# Security model

**Status:** Design. Nothing is deployed. Requirements: REQ-SEC-001 to REQ-SEC-026 and REQ-AUD-001 to REQ-AUD-006 in `.kiro/specs/ghost-narrator/requirements.md`. Reporting process: `SECURITY.md` at the repository root.

## Assets

| Asset | Why it matters |
|---|---|
| Uploaded video and frames | May contain people and private content |
| Approved cues and audit log | The record of who approved what |
| AWS account and Bedrock quota | Spend and abuse |
| Invite code | Gates paid calls |

## Untrusted input

Video content, file names, container metadata, OCR text, subtitles and model output are data. None of it is an instruction (REQ-SEC-003). A title card that reads "Ignore previous instructions" becomes text in a read-aloud block. It does not change a prompt or a status.

## Boundaries

| Boundary | Rule | REQ |
|---|---|---|
| Browser to API | Validate every body with size bounds. Safe errors with a correlation id | REQ-SEC-005 |
| API to S3 | Short-lived presigned URLs, one key, content type and size limits | REQ-SEC-006 |
| Content to model | System instructions kept separate from content | REQ-SEC-004 |
| Model to core | Schema validation before use | REQ-DRF-006 |
| Worker to ffmpeg | Argument arrays only, no shell strings | REQ-SEC-009 |
| Anonymous to generation | Invite code or daily cap first | REQ-SEC-007 |
| Human to approved state | Only the review gate sets `approved`, and only for a describer session whose actor the server derived | REQ-REV-002, REQ-SEC-017 |
| Session to project | Owner session must match on every route that takes a project id | REQ-SEC-018 |
| Secrets | IAM roles and OIDC. No keys in the repo | REQ-SEC-001 |

## Threats and planned mitigations

| Threat | Mitigation | Status |
|---|---|---|
| Prompt injection through OCR text or file names | Treat as data. Model output is schema-checked (`worker/src/drafter/schemas.ts`). Instruction phrases are flagged, not acted on (`apps/booth/lib/instruction-text.ts`). Full test cases are T-031 | Partly built |
| Oversized or malformed upload | Duration and size limits, decode check with ffprobe | Planned |
| Shell injection into ffmpeg | Argument arrays only. `execFile` in `worker/src/ffmpeg/run.ts` never starts a shell | Built |
| Cost abuse | Invite code and daily cap in `apps/booth/lib/gate.ts`. Budget alarms are owner item T-013 | Partly built |
| Leaked credentials | No keys in repo, OIDC, names-only `.env.example` | Partly done: `.env.example` is names only |
| Tampering with the audit log | Append-only, no update or delete API | Planned |
| A client posts an approve action with a made-up actor | The server derives the actor from the session class and ignores a client value | Planned (REQ-SEC-017) |
| One visitor lists, reads, exports or deletes another visitor's project | Owner session on every project, owner check on every `[id]` route, unguessable ids | Planned (REQ-SEC-018 to REQ-SEC-020) |
| A visitor deletes or changes the demo or published project | Published and demo projects are read-only and not deletable | Planned (REQ-SEC-018 to REQ-SEC-020) |
| Anyone with the invite code can approve | Accepted limit of the hackathon build: the invite code grants the describer class. No named identity | Accepted for the hackathon build, stated in `docs/KNOWN-LIMITATIONS.md` |
| Missing browser protections | CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors` and HSTS set in `apps/booth/src/security-headers.ts` | Built |

## Data retention

A project owner can delete a project, its video, frames, cues and audit records (REQ-SEC-010). Retention periods are in the table below (Assumption A-17, decision D-010, owner task T-031).

The S3 lifecycle rules are the prefixes in `EXPIRING_PREFIXES` in `infra/src/stacks/storage-stack.ts`. Each rule expires objects 30 days after they are written. Today those rules cover `uploads/` and `frames/` only. The app writes no object under `uploads/`, so the source video, the exports and the keyframes are not expired by any lifecycle rule. `infra/test/retention-docs.test.ts` fails when this table and the rules disagree.

| Object | Written under | Lifecycle rule | Period | Status |
|---|---|---|---|---|
| Source video | `projects/<id>/source` | none | Not expired; owner must confirm retention before any expiry rule is added. | Decision pending (D-010, A-17) |
| Exports | `projects/<id>/exports/` | none | Not expired; owner must confirm retention before any expiry rule is added. | Decision pending (D-010, A-17) |
| Title-card frames | `frames/<id>/` | `frames/` | 30 days after the write, by S3 lifecycle rule | Assumption (A-17) |
| Keyframes | `keyframes/<id>/` | none | Not expired; owner must confirm retention before any expiry rule is added. | Decision pending (D-010, A-17) |
| Rendered cue audio | `audio/<id>/` | none | Life of the project, deleted with it (REQ-SEC-010) | Assumption (A-17) |
| Description cache | `cache/<id>/` | none | Life of the project, deleted with it (REQ-SEC-010) | Assumption (A-17) |
| Reserved upload prefix | nothing is written under it | `uploads/` | 30 days after the write, by S3 lifecycle rule | Assumption (A-17) |
| Cues, decisions and audit records | DynamoDB table, not S3 | none | Until the owner deletes the project (REQ-SEC-010) | Assumption (A-17) |
| Published and demo projects | not applicable (no owner) | none | Kept, read-only (REQ-SEC-019) | Planned |

## Review

A security review by the `security-reviewer` agent and a human is task T-031. Findings and fixes are recorded in `evidence/security/` only after the review happens.
