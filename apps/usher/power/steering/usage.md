# Usher usage for agents

Use this file when a task asks whether a page or component has audio descriptions.

## Rules

1. Run `npm run usher:lint -- <path>` from the repository root before you say a page has a descriptions track or a documented alternative. Use the path of the page or component you checked.
2. Report the command output verbatim, with its exit code. Do not summarize it as a pass.
3. Say what the result covers. A clean run means no `<video>` in the scanned files lacks a descriptions track or a documented alternative. It is a markup check only.
4. A present descriptions track does not prove that the description is accurate or useful. Say so when you report a clean run.
5. Never use the words "compliant", "conformant" or "passes WCAG" about the output. Usher makes no conformance claim, and neither should you.
6. Report `info` findings as items Usher could not check, and name them. Do not treat them as passing.
7. Browsers do not natively support `<track kind="descriptions">`. When a video has a descriptions track, mention that a playback fallback is still needed.
8. Do not edit the scanned file to make the lint pass. Add the track or the alternative only when the task asks for it.

## Examples

- Task: "Does the booth page have descriptions?" Run `npm run usher:lint -- apps/booth`, then report each `error` line. If the exit code is 0, say that the markup check found no failing video.
- Task: "Check this component." Run `npm run usher:lint -- path/to/Component.tsx`. A spread prop gives an `info` line. Name the prop and say that it was not checked.
