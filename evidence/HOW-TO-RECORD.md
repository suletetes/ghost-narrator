# How to record real Kiro evidence

Only the maintainer can produce this evidence, because it needs the Kiro IDE, CLI, Web or Crew running with a signed-in account. An agent working in a plain shell cannot fire a Kiro hook or run Crew, and must not write a log that claims it did.

The logs in `evidence/runs/` are script runs. A script run is a command typed in a shell. It is not a Kiro hook run. Do not move script runs into `evidence/hooks/`.

## Rules for every record

1. Record only a run that happened. If a run failed, record the failure.
2. Put at the top: date and time in UTC, git SHA of the checked-out commit, Kiro app and version, the hook or agent name, and what you did to trigger it.
3. Paste the output unchanged. Do not tidy results, timings or error text.
4. Redact as described in `evidence/README.md`. Replace each removed value with `[redacted]`.
5. Commit the record in its own commit, for example `docs: record style-check hook run`.
6. Then fill the Proof cell in `KIRO_USAGE.md` with the path or commit SHA, and update `docs/PROOF-MAP.md`.

## Triggering the eleven hooks in Kiro

Open the repository as a workspace in the Kiro IDE. Open the Agent Hooks view and check that the hook shows as enabled. All eleven are `fileEdited` hooks that ask the agent to do something. Edit and save a matching file, then watch the chat for the agent's reply. Revert the edit afterwards unless it is a real change.

| Hook | Save a file matching | What the run should show | Save the record as |
|---|---|---|---|
| style-check | any `*.md`, `*.ts`, `*.tsx`, `*.json`, `*.css`, `*.mjs` | `npm run style:check` ran, result reported | `evidence/hooks/style-check/<timestamp>.md` |
| typecheck | any `*.ts` or `*.tsx` | `npm run typecheck` ran, result reported | `evidence/hooks/typecheck/<timestamp>.md` |
| pbt-on-core-change | `core/src/**/*.ts` or `core/test/**/*.ts` | `npm test` ran and its result was reported. The ten properties are in `core/test/properties.test.ts` | `evidence/hooks/pbt-on-core-change/<timestamp>.md` |
| a11y-on-ui-change | `apps/booth/**/*.tsx`, `apps/booth/**/*.css`, `ghost-narrator-ui/**/*.css` or `*.md` | accessibility-reviewer report in `evidence/accessibility-reviewer/` | `evidence/hooks/a11y-on-ui-change/<timestamp>.md` |
| kiro-ignore-guard | `.gitignore` or any file under `.kiro/` | `npm run kiro:check` ran | `evidence/hooks/kiro-ignore-guard/<timestamp>.md` |
| prompt-injection-review | `core/src/**/*.ts`, `worker/src/**/*.ts`, `mcp/**/*.ts`, `apps/usher/src/**/*.ts` | security-reviewer report in `evidence/security-reviewer/` | `evidence/hooks/prompt-injection-review/<timestamp>.md` |
| spec-integrity | `.kiro/specs/**/*.md`, `docs/**/*.md`, `ghost-narrator-ui/**/*.md`, `README.md` | `npm run spec:check` ran | `evidence/hooks/spec-integrity/<timestamp>.md` |
| link-check | any `*.md` | `npm run links:check` ran | `evidence/hooks/link-check/<timestamp>.md` |
| validate-vtt | any `*.vtt` or `core/src/webvtt/**/*.ts` | `npm run validate:vtt` ran on the file and its exit status was reported | `evidence/hooks/validate-vtt/<timestamp>.md` |
| video-without-descriptions-lint | any `*.html`, `*.tsx`, `*.jsx`, `*.md` | The Usher CLI runs (`npm run usher:lint -- <paths>` exists in `apps/usher`) and its exit status is reported. Check the hook file for the prompt it currently gives | `evidence/hooks/video-without-descriptions-lint/<timestamp>.md` |
| integrate-new-agent | any `.kiro/agents/*.md` | The agent lists the files it changed and `npm run kiro:check` and `npm run typecheck` ran | `evidence/hooks/integrate-new-agent/<timestamp>.md` |

The exact trigger patterns live in `.kiro/hooks/*.kiro.hook`. If a table row and a hook file disagree, the hook file is right.

### Copying the output

- In the IDE chat, use the copy control on the agent's reply, or select the text and copy it. Include the tool call lines that show the command and its exit status.
- If the hook did not fire, record that too. A hook that never fires is a finding.
- One file per run. Use the template below.

```text
# Hook run: <hook name>

Kiro app and version: <for example IDE 0.x>
Git SHA: <short sha>
Run at (UTC): <YYYY-MM-DD HH:MM>
Triggered by: saved <path>
Result: <passed, failed, did not fire>

## Output

<pasted, redacted output>
```

## Exporting real Kiro conversation history

Only you can do this. The history lives in your Kiro account and local Kiro data, and an agent cannot read it for you.

1. In the Kiro IDE, open the chat that generated a spec or used steering. Use the chat's export or copy option to save the conversation. If your version has no export, select the messages and copy them into a text file.
2. Keep the parts that show the spec being generated (requirements, design and tasks steps) and any message where a steering file was included.
3. Redact the same way as for hook logs. Chat history often contains local paths and account details.
4. Save it as `evidence/kiro-ide/<YYYY-MM-DD>-<topic>.md`. For Kiro CLI sessions use `evidence/kiro-cli/`, and for Kiro Web use `evidence/kiro-web/`.
5. Add a header with the date, Kiro app and version, the spec or steering file involved, and the git SHA.
6. Do not paste a summary written from memory. If you cannot export it, leave the record out and say so in the entry.

Only then can `KIRO_USAGE.md` section 1, 4 and 5 claim what Kiro did.

## Recording Crew runs

The workflow is defined in `.kiro/crew.md`. Run it from Kiro Crew with a real video clip you have the right to use.

1. Start the run and note the date, Kiro version and git SHA.
2. For each phase, save the agent's output under the folder named in `.kiro/crew.md`, for example `evidence/describer-critic/` and `evidence/continuity-keeper/`.
3. Save a run summary at `evidence/crew/<YYYY-MM-DD>-run.md` with the phases that ran, the human checkpoints and what you approved or rejected.
4. Redact, then commit. Do not record a phase that did not run.
5. Update `KIRO_USAGE.md` section 1 and 2 and `docs/PROOF-MAP.md`.

## Property test runs

The property tests are in `core/test/properties.test.ts`. Record each run of them under `evidence/pbt/` with the command, date, seed, git SHA and any shrunk counterexample, as the hook prompt says. Never write a run that did not happen.
