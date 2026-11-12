# Script run: npm run ui:contrast

This is a script run in a shell. It is not a Kiro hook run.

| Field | Value |
|---|---|
| Command | `npm run ui:contrast` |
| Git SHA (HEAD when run, clean tree) | a4b5e54 |
| Node | v22.23.4 |
| npm | 11.4.2 |
| Run at (UTC) | 2026-11-12 01:26 |
| Exit code | 0 |

## Output

```text
[trimmed: first 15 and last 20 of 63 lines]

> ghost-narrator@0.1.0 ui:contrast
> node scripts/check-contrast.mjs

ok   text-primary on surface-0: dark 15.1, light 16.3 (min 4.5, text)
ok   text-primary on surface-1: dark 14.7, light 15.3 (min 4.5, text)
ok   text-primary on surface-2: dark 14.0, light 14.3 (min 4.5, text)
ok   text-primary on surface-3: dark 12.8, light 13.0 (min 4.5, text)
ok   text-primary on surface-4: dark 11.7, light 17.3 (min 4.5, text)
ok   text-secondary on surface-0: dark 8.4, light 8.5 (min 4.5, text)
ok   text-secondary on surface-1: dark 8.2, light 7.9 (min 4.5, text)
ok   text-secondary on surface-2: dark 7.8, light 7.4 (min 4.5, text)
ok   text-secondary on surface-3: dark 7.1, light 6.7 (min 4.5, text)
ok   text-secondary on surface-4: dark 6.5, light 9.0 (min 4.5, text)
ok   text-tertiary on surface-0: dark 5.6, light 5.5 (min 4.5, text)
[...]
ok   border-strong on surface-3: dark 3.3, light 3.1 (min 3.0, boundary)
ok   focus-color on surface-0: dark 8.6, light 6.4 (min 3.0, focus)
ok   focus-color on surface-1: dark 8.4, light 6.0 (min 3.0, focus)
ok   focus-color on surface-2: dark 8.0, light 5.6 (min 3.0, focus)
ok   focus-color on surface-3: dark 7.3, light 5.1 (min 3.0, focus)
ok   focus-color on surface-4: dark 6.7, light 6.8 (min 3.0, focus)
ok   accent on surface-0: dark 8.6, light 5.3 (min 3.0, boundary)
ok   accent on surface-1: dark 8.4, light 5.0 (min 3.0, boundary)
ok   accent on surface-2: dark 8.0, light 4.6 (min 3.0, boundary)
ok   playhead on surface-0: dark 8.6, light 6.4 (min 3.0, graphic)
ok   playhead on surface-1: dark 8.4, light 6.0 (min 3.0, graphic)
ok   lane-speech on surface-1: dark 7.0, light 6.7 (min 3.0, graphic)
ok   lane-speech on surface-2: dark 6.7, light 6.2 (min 3.0, graphic)
ok   lane-readaloud on surface-1: dark 8.2, light 7.9 (min 3.0, graphic)
ok   lane-readaloud on surface-2: dark 7.8, light 7.4 (min 3.0, graphic)
ok   lane-cue on surface-1: dark 7.7, light 5.6 (min 3.0, graphic)
ok   lane-cue on surface-2: dark 7.4, light 5.2 (min 3.0, graphic)
ok   lane-pause on surface-1: dark 8.4, light 6.0 (min 3.0, graphic)
ok   lane-pause on surface-2: dark 8.0, light 5.6 (min 3.0, graphic)
58 pairs checked, 0 failing, 0 structural problems
```
