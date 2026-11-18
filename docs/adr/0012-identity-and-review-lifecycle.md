# ADR 0012: Identity, ownership and review lifecycle

- **Status:** Accepted on 2026-11-18
- **Date:** 2026-11-12
- **Owner:** suletetes
- **Related:** GAP-005, GAP-006, GAP-009, GAP-011, GAP-016, REQ-SEC-017 to REQ-SEC-021, REQ-REV-014 to REQ-REV-016, ADR 0007

## Context

The audit found four open design questions. The approval gate rests on a client claim because no actor is derived on the server (GAP-005). The project id is the only boundary between visitors (GAP-006). The UI promises an Undo for approve and a reject reason that the lifecycle cannot store (GAP-011). A shorter replacement for an Unplaced cue has no defined data behavior (GAP-016). The approve guard also trusted a stale duration (GAP-009).

## Decision

These are the lowest-risk choices that keep the lifecycle table and properties P9 and P10 unchanged. They are written into `.kiro/specs/ghost-narrator/design.md` sections 5 and 9.1.

1. **Identity.** Three actor classes: visitor (anonymous server-issued session), describer (a session that presented the invite code) and system (Worker, IAM). The server derives `Decision.actor` and ignores a client value. The hackathon build has no accounts, and the invite code is the only describer credential.
2. **Ownership.** Every project stores an owner session. Every `[id]` route checks it. A non-owner gets `E_NOT_FOUND`. Published and demo projects are read-only and not deletable. Ids are unguessable.
3. **No new error code.** A missing describer session uses `E_AUTH_INVITE`.
4. **No un-approve action.** Approve toasts lose their Undo. A mistake is fixed with Reject then Restore to Draft, or with Edit. Reject keeps a Restore to Draft button, which says it returns the cue to Draft.
5. **Reject reason.** Stored as `Decision.note`, at most 280 characters, redacted in the audit export.
6. **Fresh measurement.** Approve needs a `measuredHash` that matches the current text, voice and rate.
7. **Supersession.** A shorter version stores `replacesCueId`. Approving it rejects the old cue in the same operation, with two decisions.

## Consequences

- Added requirements: REQ-SEC-017 to REQ-SEC-021 and REQ-REV-014 to REQ-REV-016. Parts are built: the 280-character note limit, the measured-hash check on approve and the supersession link in `core/src/lifecycle.ts`, the owner check in `core/src/authz.ts`, and the session cookie in `apps/booth/lib/session.ts`.
- The audit log names a session, not a person. `docs/KNOWN-LIMITATIONS.md` says so.
- A person who presses A by mistake needs two steps to return the cue to Draft.

## Owner confirmation needed

- Whether to add an explicit un-approve action instead of decision 4. That would change section 5, P9, P10 and ui.md section 18.
- Whether to add a dedicated session error code instead of decision 3.
- Whether the hackathon build should accept the coarse invite-level describer class.
