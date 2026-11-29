# Security model

**Status:** Deployed and verified in part. The live app, headers, invite gate, rate limits and validation boundaries were checked; see `evidence/gate/BROWSER-SWEEP.md`. A screen reader pass and an external security audit are not recorded. Requirements: REQ-SEC-001 to REQ-SEC-026 and REQ-AUD-001 to REQ-AUD-006 in `.kiro/specs/ghost-narrator/requirements.md`. Reporting process: `SECURITY.md` at the repository root.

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
| Oversized or malformed upload | Duration and size limits, decode check with ffprobe | Partly built: the size limit applies at the upload request (`apps/booth/lib/project-schemas.ts:16`), and the worker checks file size, runs an ffprobe container probe and rejects a clip over 180 s at analysis (`worker/src/handler.ts:415` to `:422`, `worker/src/ffmpeg/probe.ts:21`). The probe reads container metadata only. No separate decode check is built |
| Shell injection into ffmpeg | Argument arrays only. `execFile` in `worker/src/ffmpeg/run.ts` never starts a shell | Built |
| Cost abuse | Invite code and daily cap in `apps/booth/lib/gate.ts`. Budget alarms are owner item T-013 | Partly built |
| Leaked credentials | No keys in repo, OIDC, names-only `.env.example` | Partly done: `.env.example` is names only |
| Tampering with the audit log | Append-only, no update or delete API | Built (REQ-AUD-002). No method updates or deletes a decision (`apps/booth/lib/repository/types.ts:84`). `DynamoRepository.appendDecision` writes each decision with a conditional PutItem that refuses a repeat id (`apps/booth/lib/repository/dynamo.ts:187`). The only UpdateItem is on counters (`dynamo.ts:296`). Deleting a project removes its audit records, the exception in REQ-AUD-002 and REQ-SEC-010 (`types.ts:91`) |
| A client posts an approve action with a made-up actor | The server derives the actor from the session class and refuses a client value | Built (REQ-SEC-017). The actor comes from the session (`apps/booth/lib/transition.ts:172`, `apps/booth/lib/flags.ts:40`, `core/src/authz.ts:71` to `:73`). The transition body schema is strict and rejects an `actor` field (`apps/booth/lib/project-schemas.ts:44`; test `apps/booth/test/transition.test.ts:468`) |
| One visitor lists, reads, exports or deletes another visitor's project | Owner session on every project, owner check on every `[id]` route, unguessable ids | Built (REQ-SEC-018 to REQ-SEC-020). Each `[id]` route reaches an owner check: `authorizeProject` (`core/src/authz.ts:81`) or `authorizeFlag` (`core/src/authz.ts:56`), through the functions in `apps/booth/lib/`. Project ids are 128-bit random values (`apps/booth/lib/projects.ts:73`) |
| A visitor deletes or changes the demo or published project | Published and demo projects are read-only and not deletable | Built (REQ-SEC-018 to REQ-SEC-020). A mutation on an unowned project is refused: `E_AUTH_INVITE` for a visitor and `E_NOT_FOUND` for a describer (`core/src/authz.ts:88` to `:96`). Delete goes through the same check (`apps/booth/lib/projects.ts:275`). A visitor may still flag a cue on such a project. The flag writes an audit record and changes no cue status (`core/src/authz.ts:56` to `:64`) |
| Anyone with the invite code can approve | Accepted limit of the hackathon build: the invite code grants the describer class. No named identity | Accepted for the hackathon build, stated in `docs/KNOWN-LIMITATIONS.md` |
| Missing browser protections | CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors` and HSTS set in `apps/booth/src/security-headers.ts` | Built |

## Data retention

A project owner can delete a project, its video, frames, cues and audit records (REQ-SEC-010). Retention periods are in the table below (Assumption A-17, decision D-010, owner task T-031).

The S3 lifecycle rules are the prefixes in `EXPIRING_PREFIXES` in `infra/src/stacks/storage-stack.ts`. Each rule expires objects 30 days after they are written. The rules cover the regenerable prefixes `frames/`, `keyframes/`, `cache/` and `artifacts/` only. Source video and exports under `projects/`, and rendered cue audio under `audio/`, are not in that list: they last for the life of the project so a reviewed project stays listenable and exportable (A-17, decision D-010). Project delete removes them at once (REQ-SEC-010). The `infra/test/retention-docs.test.ts` test fails when this table and the rules disagree.

| Object | Written under | Lifecycle rule | Period | Status |
|---|---|---|---|---|
| Source video | `projects/<id>/source` | none | Until the owner deletes the project (REQ-SEC-010). Analysis needs the original upload; a new upload replaces it. | Decision D-010 |
| Exports | `projects/<id>/exports/` | none | Until the owner deletes the project (REQ-SEC-010). A new export adds fresh files. | Decision D-010 |
| Title-card frames | `frames/<id>/` | `frames/` | 30 days after the write, by S3 lifecycle rule | Assumption (A-17) |
| Keyframes | `keyframes/<id>/` | `keyframes/` | 30 days after the write, by S3 lifecycle rule. A new analysis writes them again | Assumption (A-17) |
| Rendered cue audio | `audio/<id>/` | none | Until the owner deletes the project (REQ-SEC-010). The audio route never renders and cannot serve a deleted object, so Listen mode and the mix export rely on it. | Assumption (A-17) |
| Description cache | `cache/<id>/` | `cache/` | 30 days after the write, by S3 lifecycle rule. A miss costs one new draft call | Assumption (A-17) |
| Worker run artifacts (shots, speech spans, card text, cue drafts) | `artifacts/<id>.json` | `artifacts/` | 30 days after the last write, by S3 lifecycle rule. A resume after that starts from the first stage, and a shot or card retry answers `E_NOT_FOUND`. Project delete removes it at once | Assumption (A-17) |
| Cues, decisions and audit records | DynamoDB table, not S3 | none | Until the owner deletes the project (REQ-SEC-010) | Assumption (A-17) |
| Published and demo projects | not applicable (no owner) | none | Kept, read-only (REQ-SEC-019) | Built (`core/src/authz.ts:88` to `:96`). Visitors may still flag a cue, which writes an audit record |

## Review

A security review by the `security-reviewer` agent and a human is task T-031. Findings and fixes are recorded in `evidence/security/` only after the review happens.
