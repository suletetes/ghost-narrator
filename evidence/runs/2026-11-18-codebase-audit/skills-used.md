# Skills used in the 2026-11-18 codebase audit

This file logs which skills were loaded and how each was applied. No file outside this evidence run
was changed by the audit itself.

| Skill | How it was used |
|---|---|
| `@senior-prompt-engineer` | Requested explicitly. Ran `scripts/prompt_optimizer.py --analyze` on the three system prompts in `worker/src/drafter/prompt.ts`. Read `references/llm_evaluation_frameworks.md` for metric and LLM-as-judge guidance and `references/prompt_engineering_patterns.md` headings for pattern selection. |
| `@security-audit` | Applied phases 1 and 2 locally: mapped the attack surface, ran a tracked-file secret scan, checked strict schemas, session cookies, IAM grants and presigned link lifetime. No active penetration testing or external scanning was run. |
| `@production-audit` | Loaded for the production-readiness lens. Its engine was **not executed**: the skill requires explicit user approval before `npx commitshow@0.3.23 audit .` downloads and runs external code. Recorded as not run rather than faked. |
| `@brooks-audit` | Applied the architecture lens: built a relative-import graph over 359 source files and checked for cycles and oversized modules. |
| `@code-review-and-quality` | Used the five-axis review and its severity labels (Critical, Required, Optional, Nit, FYI) to categorize every finding. |

## Commands that produced evidence

- `python <skill>/scripts/prompt_optimizer.py <prompt>.txt --analyze` for each of the three prompts.
- `python evidence/runs/2026-11-18-codebase-audit/scan_repo.py` for the structural scan.
- `npm audit --omit=dev --audit-level=high`.
- `git grep` for secrets, prompt evaluation references and rate limiting.
- Repository gates: typecheck, lint, format:check, style:check, links:check, spec:check, kiro:check.
