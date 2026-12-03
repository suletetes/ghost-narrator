---
inclusion: always
---

# Writing style steering

This applies to every word written in this repository: Markdown, code comments, commit messages, UI copy, specs, and generated text. The owner does not want AI-sounding text.

## Hard bans

1. No em dash (Unicode U+2014). Ever.
2. No en dash (Unicode U+2013) used as a dash. Write numeric ranges with "to" ("3 to 5 seconds"), not with a dash.
3. No filler phrases. The enforced list lives in `scripts/check-style.mjs` (`BANNED_PHRASES`). Do not copy the list into prose.
4. No emoji in product UI or docs.
5. No rule-of-three padding, inflated symbolism, or vague attributions ("experts say").

Hyphens inside compound words (read-aloud, title-card) are fine.

## Replacements

In the examples below, `<EM-DASH>` stands for the forbidden character. Never type the real one.

| Before | After |
| --- | --- |
| The scheduler is strict<EM-DASH>it never overlaps speech. | The scheduler is strict. It never overlaps speech. |
| Cues fit the gap<EM-DASH>or become a pause. | Cues fit the gap, or become a pause. |
| Two options<EM-DASH>shift or shorten. | Two options: shift or shorten. |
| Timing was measured (a quick check<EM-DASH>not a study). | Timing was measured (a quick check, not a study). |
| 3 <EN-DASH> 5 seconds | 3 to 5 seconds |

Rewrite rules:

- Prefer a period. Short concrete sentences.
- Use a colon to introduce a list or an explanation.
- Use parentheses for an aside.
- Use sentence case for headings.
- Say what the thing does. Cut adjectives that only praise.

## Enforcement

- `npm run style:check` fails on forbidden characters and banned phrases. It must pass after every commit.
- Hook `style-check` in `.kiro/hooks/` asks the agent to run it when text files change.
- Exempt: `kiroween.md` (verbatim official text) and quoted third-party text recorded in `.stylecheckignore` with a justification.
- When adapting text from another repository, remove its dashes without changing meaning.

## Commit messages

Imperative, conventional prefix, under 72 characters, no Co-authored-by line.
