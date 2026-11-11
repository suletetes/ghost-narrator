# The Ferryman: planned fallback

**Status:** Planned fallback. No code exists for it and none is created unless the gate fails.
**Owner:** suletetes. Task T-012 in `.kiro/specs/ghost-narrator/tasks.md`.
**Triggered by:** a failed check among G1 to G5 in `docs/GATE.md` on 2026-11-13.

## What it is

The Ferryman helps the person left with a loved one's digital life. It finds their accounts from an email export, explains each platform's official process for closing or memorializing an account with the source cited, drafts the requests, and tracks follow-ups until every account is handled.

The longer description and the scoring against Ghost Narrator are in `docs/strategy/KIROWEEN_2026_WINNING_TOPICS.md` (section "The Ferryman") and `docs/strategy/KIROWEEN_2026_TOPIC_WIN_ANALYSIS.md`.

## Scope if activated

- Account discovery from a mail export, parsed in the browser.
- A hand-curated registry of about 20 to 30 platforms. Each entry carries the official page URL and a retrieval date. Policy pages are not scraped live (two of three pages tested in the analysis were fetchable, one was not).
- Request drafting with the executor's approval before anything is sent.
- A follow-up tracker.
- Synthetic data only in the demo.

## Risks

| Risk | Handling |
|---|---|
| Sensitive subject | Grief-aware tone, local-first parsing, no upload by default |
| Policy accuracy | Cite and date every entry. Show "verify" when unsure. Never invent a platform policy |
| Legal advice boundary | State that the tool is not legal advice |
| Content work caps platform count | Fixed registry size, chosen up front |

## First-week plan

| Day | Work |
|---|---|
| 1 | Reuse the monorepo, steering and hooks. Write requirements and design for discovery and registry |
| 2 | Mail export parser and account discovery with property tests |
| 3 | Registry schema and the first 10 platform entries with citations |
| 4 | Request drafting and approval gate |
| 5 | Tracker and demo data. Record a rough demo |

## Decision pending

Whether to reuse this repository or start a new one is decision pending, owner T-018 (gate review).
