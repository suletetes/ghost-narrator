# npm audit after the global minimatch override

Date (UTC): 2026-11-15. Branch: audit/full-system-audit. Node 22.20.0, npm 10.9.3. Run by hand in a shell, not by a Kiro hook.

Change: root overrides set to { "minimatch": "^11.0.8" } and package-lock.json regenerated with npm install --package-lock-only.

Before (same day, earlier): 4 moderate (minimatch, @eslint/config-array, aws-cdk-lib, eslint).
After: 2 moderate (minimatch, aws-cdk-lib). Both are the copy bundled inside aws-cdk-lib.

npm audit --json, vulnerabilities by severity and names:

{"info":0,"low":0,"moderate":2,"high":0,"critical":0,"total":2}
aws-cdk-lib,minimatch

npm audit --omit=dev --audit-level=high: exit 0
