# @ghost-narrator/booth

The Booth: the studio where a describer reviews, edits and approves every description line.

Status: pre-alpha app shell. One static page renders; the studio itself is Planned.

## Run

```
npm run dev --workspace @ghost-narrator/booth
npm run build --workspace @ghost-narrator/booth
```

The shell was generated with `npx create-next-app@latest booth --ts --app --eslint --no-tailwind --use-npm --no-git --no-src-dir --yes` (Next.js 16, React 19) and then trimmed: the sample page, the fonts fetched from Google at build time, and the experimental flags were removed. Tailwind and shadcn/ui are not installed yet. Set `XDG_CONFIG_HOME` to a writable directory if the generator fails creating its config folder.

## Planned

| Item | Status | Owner |
| --- | --- | --- |
| Tailwind v4, shadcn/ui with @base-ui/react on top of the Next.js 16 shell | Planned | `.kiro/specs/booth-studio` |
| Timeline with speech, read-aloud blocks and cues | Planned | `.kiro/specs/booth-studio` |
| Human approval gate and audit log view | Planned | `.kiro/specs/booth-studio` |
| Deployment on Vercel | Decision pending | `.kiro/specs/booth-studio` |

The visual system is defined in `ghost-narrator-ui/`.
