# Architecture decision records

An ADR records one decision, why it was made and what follows from it. Records are short and are not edited after acceptance except to change status. A new decision that replaces an old one gets a new number, and the old record is marked Superseded with a link.

Format: status, date, owner, related ids, context, decision, consequences. File names are `NNNN-short-title.md`.

| Id | Title | Status |
|---|---|---|
| 0001 | [Keep the name Ghost Narrator](0001-keep-ghost-narrator-name.md) | Accepted |
| 0002 | [DynamoDB on-demand over Supabase](0002-dynamodb-over-supabase.md) | Accepted |
| 0003 | [Web on Vercel, backend on AWS](0003-vercel-and-aws-split.md) | Accepted |
| 0004 | [Lambda container image for the ffmpeg worker](0004-lambda-container-worker.md) | Accepted |
| 0005 | [TypeScript strict monorepo with npm workspaces](0005-typescript-monorepo.md) | Accepted |
| 0006 | [Scheduler and WebVTT codec as pure functions](0006-scheduler-as-pure-functions.md) | Accepted |
| 0007 | [Human approval is required for every description](0007-human-approval-required.md) | Accepted |
| 0008 | [Keep the app online until 2027-01-29](0008-hosting-until-judging-ends.md) | Accepted |
| 0009 | [Editing-suite visual identity](0009-visual-identity.md) | Accepted |
| 0010 | Gate decision (written by T-GATE-10 after the gate) | Reserved |
| 0011 | [Gate date and scope](0011-gate-date-and-scope.md) | Proposed, owner confirmation needed |
| 0012 | [Competition category and deadline tasks](0012-category-and-deadline-tasks.md) | Proposed, owner confirmation needed |

Open decisions (D-004, D-005, D-006, D-007) are listed in `.kiro/specs/ghost-narrator/design.md` section 13. They get an ADR when settled.
