# ADR 0011: Competition category and deadline tasks

- **Status:** Superseded
- **Accepted:** 2026-11-18. Superseded in part on 2026-11-25 by [ADR 0016](0016-category-frankenstein.md), which changes only the category choice. All deadline tasks in this record stand.
- **Date:** 2026-11-12
- **Owner:** suletetes
- **Related:** GAP-013, GAP-043, `docs/SUBMISSION-CHECKLIST.md`, T-036, T-039 to T-042

## Context

The category was decided only in T-036 (Dec 2), after the build and the video. The credit request (2026-12-01 12:00 PM PT) and the optional prizes had no task id or date.

## Decision

1. The category decision moves to the gate review, with a latest date of 2026-11-20. Until the owner chooses, the entry is "Decision pending, owner suletetes, due 2026-11-20".
2. Lowest-risk default if the owner does not choose: one application folder (`apps/booth`) with `apps/usher` as part of the same repository, which needs no second app folder. The Skeleton Crew option is not planned, because it would need two separate app folders and no task schedules the second.
3. Deadlines and optional prizes become tasks: T-039 (credit request, due 2026-12-01 12:00 PM PT), T-040 (Best Kiro Crew App repository), T-041 (Social Blitz post), T-042 (Bonus Blog post). T-040 to T-042 are kept only if the owner confirms; otherwise they are struck from the checklist.
4. No prize is claimed by this record. On 2026-11-18 the owner chose the Resurrection category, so item 1 is settled. The entry claims no prize beyond the category itself.

## Consequences

- `docs/SUBMISSION-CHECKLIST.md` points at these task ids.
- The build can be scoped to the chosen category from 2026-11-20.

## Owner confirmation needed

The category was settled as Resurrection on 2026-11-18 and changed to Frankenstein on 2026-11-25 by ADR 0016. The owner still decides which of T-040 to T-042 to keep.
