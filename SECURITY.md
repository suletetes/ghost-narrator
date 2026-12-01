# Security policy

## Deployed security posture

Ghost Narrator is deployed at `https://ghost-narrator.vercel.app`. The repository holds no secrets by design.

- No long-lived access key exists in the repository or its 900+ commit history. Verified with secret scanning before the repo was made public.
- The Booth uses a Vercel OIDC role scoped to its DynamoDB table, bucket prefixes and worker function only.
- Deployment uses GitHub OIDC. No `AWS_ACCESS_KEY_ID` or `AWS_SECRET_ACCESS_KEY` appears in any workflow file.
- Model instructions go in the Bedrock `system` field. User messages carry only escaped data blocks and images.
- Model output is validated with strict Zod schemas. Unexpected fields cause rejection, not repair.
- The invite code and Bedrock API key live only in Vercel and Lambda environment settings.
- Supported versions: `main` branch only.

Full threat model and mitigations: [`docs/SECURITY-MODEL.md`](docs/SECURITY-MODEL.md).

## Reporting a vulnerability

Report privately through [GitHub private vulnerability reporting](https://github.com/suletetes/ghost-narrator/security/advisories/new). Do not open a public issue for a vulnerability.

Include:

- What you found and where
- Steps to reproduce
- The commit hash you tested against
