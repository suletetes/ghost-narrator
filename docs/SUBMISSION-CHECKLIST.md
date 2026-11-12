# Submission checklist

Source of truth: `kiroween.md` (official text, verbatim). Deadline: Friday 2026-12-04 at 2:00 PM PT. The plan is to submit on 2026-12-03. Boxes are checked only by the maintainer, after verifying the item.

## Hard requirements

- [ ] Working application at a public URL that opens logged out (REQ-DEM-001)
- [ ] Public GitHub repository
- [ ] OSI-approved license file at the repository root (MIT)
- [ ] `/.kiro` at the repository root, not in `.gitignore` (`npm run kiro:check`, `git check-ignore -v .kiro` prints nothing)
- [ ] Category chosen on the Devpost form. Decision pending, owner T-036
- [ ] Demo video on YouTube, public, under 3 minutes (REQ-DEM-005)
- [ ] Text description of features and functionality
- [ ] Kiro usage write-up answering the official questions (`KIRO_USAGE.md`, REQ-DEM-004)
- [ ] Project stays online and free to use through 2027-01-29 (REQ-CST-006)

## Kiro usage questions

- [ ] Kiro IDE, CLI, Web, Crew
- [ ] Custom agents
- [ ] Agent hooks
- [ ] Spec-driven development compared with vibe coding
- [ ] Steering docs
- [ ] MCP
- [ ] Property-based testing
- [ ] Kiro powers

## Optional prize

- [ ] Best Kiro Crew App: separate public repository `night-projectionist` with a description. Planned, not created

## Quality checks

- [ ] `npm run typecheck`, `npm test`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check` all pass on a fresh clone
- [ ] README states pre-alpha status honestly until the product is ready
- [ ] Honest claim appears verbatim and no stronger claim appears anywhere
- [ ] No WCAG conformance claim anywhere
- [ ] Every statistic and price is Verified or Assumed (`docs/COST.md`)
- [ ] No secrets in the repository or its history
- [ ] Evidence folders contain only real, redacted records (`evidence/README.md`)
- [ ] Gate results filled in from real runs (`docs/GATE.md`)
- [ ] All commits authored by the maintainer

## Submit

- [ ] Devpost form submitted before 2026-12-04 2:00 PM PT, by the maintainer
- [ ] Deployed URL and video re-checked while logged out after submission
