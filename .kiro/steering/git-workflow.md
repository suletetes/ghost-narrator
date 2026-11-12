---
inclusion: always
---

# Git workflow steering

## Identity

All commits are authored and committed by the repository owner:

- name: `suletetes`
- email: `sulea841@gmail.com`

Pass identity per command (`git -c user.name=... -c user.email=...`) and set `GIT_AUTHOR_*` and `GIT_COMMITTER_*`. Never edit git config. Never add a Co-authored-by trailer.

## Commits

- Atomic: one concern per commit.
- Conventional subject: `feat`, `fix`, `docs`, `chore`, `test`, `build`, `ci`, `refactor`.
- Imperative mood, under 72 characters, short body when the why is not obvious.
- Stage files by name. Never `git add -A`.
- `npm run style:check` must pass after every commit.
- Never commit `.agents/`, `.env*` (except `.env.example`), or build output.

## Protected rules

- `.kiro/` is part of the submission. It must never appear in `.gitignore`. Run `npm run kiro:check`.
- `.github/workflows/ci.yml` and `.github/dependabot.yml` are tracked on `main`. The earlier rule that kept them on a local branch `chore/ci-workflow` no longer matches the repository (GAP-036). Owner confirmation needed: either keep them on `main` and keep this text, or move them off and restore the old rule.
- A workflow file must never print the environment, secrets or tokens (no `env`, `printenv`, `set` or `echo` of a secret).
- Issue templates, the PR template and CODEOWNERS (`@suletetes`) are fine on `main`.

## Branches

`main` is the submission branch. Short-lived branches use `feat/`, `fix/`, `docs/` prefixes.
