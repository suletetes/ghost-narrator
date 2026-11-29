# Submission checklist

Source of truth: `kiroween.md` (official text, verbatim). Submission period: 2026-10-30 9:00 AM PT to 2026-12-04 2:00 PM PT (shown on Devpost as 2026-12-04 22:00 GMT). No extensions. The plan is to submit on 2026-12-03. Judging period: 2026-12-16 to 2027-01-29 1:00 PM PT. Boxes are checked only by the maintainer, after verifying the item. Last compared with `kiroween.md` on 2026-11-12.

Status note 2026-11-29: the Booth is deployed at `https://ghost-narrator.vercel.app` and its public routes are verified. The full suite passes under Node 22. The repository is still private, and the demo video, bonus post URLs, judge invite field and G1 to G3 human evidence are still open. See `docs/KIROWEEN-2026-COMPLIANCE.md` and `decision.md` at the repository root.

## Before the deadline

- [ ] Kiro credit request submitted by 2026-12-01 12:00 PM PT (task T-039, planned for 2026-11-30). Codes must be redeemed by 2026-12-04 (rules section 4)
- [ ] Eligibility read in rules section 3: age of majority, country not excluded, team of at most 3 with one Representative

## Hard requirements

- [ ] Working application at a public URL that opens logged out (REQ-DEM-001). Any login details for judges go in the private Devpost field, not in the repository
- [ ] Project is new: built after 2026-10-30. Check `git log --reverse` shows the first commit on or after that date, and disclose any pre-existing code (templates and libraries are fine)
- [ ] Public GitHub repository (not GitLab or Bitbucket) with all source, assets and instructions needed to run the project
- [ ] OSI-approved license file at the repository root (MIT), detected by GitHub and visible in the About section
- [ ] `/.kiro` at the repository root, not in `.gitignore` (`npm run kiro:check`, `git check-ignore -v .kiro` prints nothing)
- [ ] Category chosen on the Devpost form as Frankenstein. The owner changed the choice on 2026-11-25 (ADR 0016, D-013); ADR 0011 had recorded Resurrection on 2026-11-18 and is superseded on this point. T-036 copies the choice into README and submission text. Skeleton Crew would need two separate app folders and is not entered
- [ ] Bonus categories chosen on the form, if any
- [ ] Demo video on YouTube, public, under 3 minutes (REQ-DEM-005), showing the project running on the device it was built for
- [ ] Video has no third-party trademarks and no copyrighted music or other material without permission
- [ ] Text description of features and functionality
- [ ] Submission materials in English
- [ ] Kiro usage write-up answering the official questions (`KIRO_USAGE.md`, REQ-DEM-004)
- [ ] Project stays online and free to use, without restriction, through the end of the judging period, 2027-01-29 (REQ-CST-006)

## Kiro usage questions

- [ ] Kiro IDE, CLI, Web, Crew
- [ ] Custom agents
- [ ] Agent hooks
- [ ] Spec-driven development compared with vibe coding
- [ ] Steering docs
- [ ] MCP
- [ ] Property-based testing
- [ ] Kiro powers

## Optional prizes

Each needs an item on the submission form. None is claimed yet.

- [ ] Best Kiro Crew App: separate public repository `night-projectionist`, created during the submission period, with a description. Planned, not created (task T-040, optional, ADR 0011)
- [ ] Social Blitz: a public post during the submission period that starts with `#KiroweenHackathon26`, shares a favorite thing about Kiro and how it changed the approach, with its URL in the form. Not posted (task T-041, optional, ADR 0011)
- [ ] Bonus Blog: a public post on a third-party blog during the submission period that says it is written for the Kiroween 2026 hackathon, with its URL in the form. Not written (task T-042, optional, ADR 0011)
- [ ] Best Demo: no extra steps
- [ ] Best Startup, Best Student, Ghost of Kiroween Past: apply only if true. The maintainer has not confirmed any of them

## Quality checks

- [ ] `npm run typecheck`, `npm test`, `npm run style:check`, `npm run kiro:check`, `npm run spec:check`, `npm run links:check` all pass on a fresh clone
- [ ] README states pre-alpha status honestly until the product is ready
- [ ] Honest claim appears verbatim and no stronger claim appears anywhere
- [ ] No WCAG conformance claim anywhere
- [ ] Every statistic and price is Verified or Assumption (`docs/COST.md`)
- [ ] No secrets in the repository or its history
- [ ] Evidence folders contain only real, redacted records (`evidence/README.md`)
- [ ] Gate results filled in from real runs (`docs/GATE.md`)
- [ ] All commits authored by the maintainer

## Submit

- [ ] Devpost form submitted before 2026-12-04 2:00 PM PT, by the maintainer
- [ ] Deployed URL and video re-checked while logged out after submission
