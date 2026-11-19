# ADR 0013: Defer Tailwind, shadcn and base-ui; style with the token variables

- **Status:** Accepted on 2026-11-18
- **Date:** 2026-11-12
- **Owner:** suletetes
- **Related:** GAP-035, deferred D2, `.kiro/steering/frontend.md`, ADR 0009

## Context

`.kiro/steering/frontend.md` requires Tailwind CSS v4, shadcn/ui and `@base-ui/react`. None of them is installed in `apps/booth`. The app depends on next, react, react-dom and three Fontsource packages, and it reads the `--gn-*` variables from a synced copy of the token file (`apps/booth/app/tokens.css`). The Vercel build root is the app folder, so the relative import of the removed `ghost-narrator-ui/tokens.css` that `DESIGN.md` section 11 and the end of `tokens.css` described cannot work; the token source is now `tokens.css` at the repository root. The Booth shell and the Studio review already ship with plain CSS that uses the variables.

## Decision

1. Do not install Tailwind, shadcn or base-ui now. The audit step that reconciles documents does not change dependencies.
2. Until the owner decides otherwise, Booth components use the `--gn-*` variables through CSS. The steering text says so, and it still bans hex values in components.
3. `DESIGN.md` section 11 and the comment in `tokens.css` describe the synced copy, and the `@theme inline` mapping is described as not yet used by Booth.
4. If the owner chooses Tailwind and base-ui later, that change installs them, switches the sync from the copy to the full mapping, and adds a build check that fails when a utility from the theme block is missing. It needs its own commit and a new ADR that supersedes this one.

## Consequences

- The steering file no longer asks for a stack that the app does not have.
- Utility class names such as `bg-surface-2` do not exist in Booth today.
- Accessible primitives (dialog focus trap, menu) must be written and tested by hand until a primitives library is chosen. The accessibility pass covers them.
- Nothing here is a claim that the current CSS meets any standard.

## Owner confirmation needed

Confirm this deferral, or choose to install the stack in the next Booth task.
