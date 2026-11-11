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
- `.github/workflows/**` and `.github/dependabot.yml` stay off `main`. They live on the local branch `chore/ci-workflow` until the owner chooses to publish them.
- Issue templates, the PR template and CODEOWNERS (`@suletetes`) are fine on `main`.

## Branches

`main` is the submission branch. Short-lived branches use `feat/`, `fix/`, `docs/` prefixes.
