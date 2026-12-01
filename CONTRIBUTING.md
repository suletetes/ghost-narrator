# Contributing

Read `README.md` and `.kiro/steering/product.md` before changing anything.

## Setup

```bash
nvm use            # Node 22, from .nvmrc
npm install
npm run typecheck
npm test
npm run style:check
npm run kiro:check
npm run spec:check
npm run links:check
```

## Before every pull request

All of these must exit 0:

```bash
npm run typecheck && npm test && npm run style:check && npm run kiro:check && npm run spec:check && npm run links:check && npm run format:check
```

## Writing rules

The `.kiro/steering/writing-style.md` file bans em dashes (U+2014), en dashes used as dashes (U+2013), and a list of filler phrases. `npm run style:check` enforces it. The check runs automatically on every commit via `.githooks/pre-commit`.

## Ground rules

1. **The human decides.** No agent approves a cue, applies a change to live data, or publishes an export. That is a hard rule in `.kiro/crew.md` and `.kiro/steering/product.md`.
2. **The scheduling guarantee is inviolable.** The ten property tests in `core/test/properties.test.ts` express it. No test is weakened, skipped or deleted to make the suite pass.
3. **No WCAG conformance claim.** The correct phrasing is "supports a WCAG 1.2.5 workflow". Using stronger language is a build failure through `spec:check`.
4. **No invented statistics.** Every number has a source. Sources are in `.kiro/specs/ghost-narrator/requirements.md` section 0.2 and in `docs/COST.md`.
5. **No secrets in the repository.** `.env.example` holds variable names only. See `SECURITY.md`.

## Commit conventions

- Conventional prefix: `feat`, `fix`, `docs`, `chore`, `test`, `build`, `ci`, `refactor`
- Imperative mood, under 72 characters
- Stage files by name. Never `git add -A`
- Do not add a `Co-authored-by` trailer
