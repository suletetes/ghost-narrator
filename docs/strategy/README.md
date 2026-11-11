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

Numbers in these files are as measured on the dates they give. They are not re-verified here.
