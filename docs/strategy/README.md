# Strategy notes

Background research behind the choice of project. These files are context, not specification. The specification lives in `.kiro/specs/`.

| File | Content |
|---|---|
| `KIROWEEN_2026_WINNING_TOPICS.md` | Candidate ideas, patterns in past winners, and per-idea notes |
| `KIROWEEN_2026_TOPIC_WIN_ANALYSIS.md` | Measurements, scoring, competitor scan and the recommendation |
| `the-ferryman.md` | Planned fallback if the 2026-11-13 gate fails |

## Where the research is out of date

The research was written before the repository was created. Two points have since changed:

- It lists Supabase for the database. The repository uses DynamoDB (see `docs/adr/0002-dynamodb-over-supabase.md`).
- It suggests renaming before creating the repository. The name stays "Ghost Narrator" (see `docs/adr/0001-keep-ghost-narrator-name.md`).

Numbers in these files are as measured on the dates they give. They are not re-verified here. Quote prices only from `docs/COST.md`.

The repository copy of `KIROWEEN_2026_TOPIC_WIN_ANALYSIS.md` differs from the original research copy in one place: section 6.6 carries an added "Unverified, do not quote" note above the cost tables. Keep it when syncing. The gate thresholds in section 5.1 of that file match `docs/GATE.md` (G1 to G7), checked on 2026-11-12. One rule differs: section 5 allows building on one amber result, while `docs/GATE.md` treats a borderline result as a fail. `docs/GATE.md` is the rule in force.
