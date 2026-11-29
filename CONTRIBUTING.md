# Contributing

Ghost Narrator is pre-alpha. Read `README.md` for status and `.kiro/steering/product.md` before changing anything.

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
npm run ui:contrast
```

### Node on Windows

The repository needs Node 22 or newer (.nvmrc and engines). Under Node 20, usher:lint and alidate:vtt stop with a message that names the Node version, because they need the type-stripping flag that only Node 22 has. Some dev dependencies (jsdom 31) ask for Node 22.22.2 or newer. npm prints a warning on older 22.x releases, and the suite still ran on 22.20.0.

nvm-windows fails with 'C:\Users\<name>' is not recognized when its root folder has a space in the path. Reinstall it with root C:\nvm and symlink C:\nodejs, or install Node 22 from nodejs.org and remove the older Node from PATH.

## Ground rules

1. **Tell the truth.** Do not invent results, tests, metrics or feedback. Work that is not done is labeled `Planned` with an owner task id, or `Decision pending` with a task id (REQ-PRD-006).
2. **No conformance claims.** Say "supports a WCAG 1.2.5 workflow". Never say a video or page conforms.
3. **Use the honest claim exactly.** See `README.md`. Do not state a stronger guarantee.
4. **Label numbers.** Every price, statistic and date is Verified (with a source) or Assumption.
5. **Keep `.kiro/` tracked.** Never add it to `.gitignore`. `npm run kiro:check` enforces this.
6. **No secrets.** No keys, credentials or personal data. `.env.example` holds names only; the account labels already published in the status docs are not secrets.
7. **Writing style.** No em dashes, no en dashes used as dashes, no filler phrases, no emoji in docs or UI. `npm run style:check` enforces the list. Details in `.kiro/steering/writing-style.md`.

## Specs first

Behavior is defined in `.kiro/specs/`. Find the REQ id for your change. If none fits, propose a requirement in the same pull request. Tasks are in `tasks.md` files and use ids such as T-020 or PC-T05.

## Commits

Conventional subject (`feat`, `fix`, `docs`, `chore`, `test`, `build`, `ci`, `refactor`), imperative mood, under 72 characters. One concern per commit. Stage files by name. See `.kiro/steering/git-workflow.md`.

## Pull requests

- Fill in the pull request template.
- Keep the change focused.
- Tests that pass trivially will be rejected. A skipped test must state why.
- `.github/workflows/ci.yml` and `.github/dependabot.yml` are tracked on `main`. Whether they stay there is open: Assumption A-26 in `.kiro/specs/ghost-narrator/requirements.md` section 20 needs an owner decision.

## Accessibility

Contributors may be blind or low-vision. Do not rely on color or images alone in docs or UI. Give images alt text. Report barriers with the accessibility issue template.

## Conduct and security

Follow `CODE_OF_CONDUCT.md`. Report vulnerabilities as described in `SECURITY.md`.
