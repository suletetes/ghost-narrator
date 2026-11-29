# Security policy

## Status

Ghost Narrator is pre-alpha and deployed at `https://ghost-narrator.vercel.app`. The repository holds no secrets by design: the Bedrock key and the judge invite code live only in Vercel and Lambda environment settings. Supported versions: only the `main` branch.

## Reporting a vulnerability

Report privately through [GitHub private vulnerability reporting](https://github.com/suletetes/ghost-narrator/security/advisories/new). Do not open a public issue for a vulnerability.

Include:

- What you found and where
- Steps to reproduce
- The commit hash you tested
- What you think the impact is

Do not include real secrets or personal data. If you find a credential in the repository or its history, say where, but do not use it.

## What to expect

This is a one-person project. The maintainer will aim to reply within 7 days. This is a goal, not a guarantee. Fixes are recorded in `CHANGELOG.md` once released.

## Scope

In scope: code and configuration in this repository, and the deployed public app at `https://ghost-narrator.vercel.app`.

Out of scope: third-party services (AWS, Vercel), denial of service by volume, social engineering.

## Design notes

The threat model is in `docs/SECURITY-MODEL.md`. Short version: video content, OCR text, file names and model output are untrusted data, secrets stay out of the repository, and cloud access uses IAM roles with OIDC.
