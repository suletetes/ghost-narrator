# Third-party notices

Ghost Narrator is MIT licensed (see `LICENSE`). The fonts below are bundled into the Booth build through npm packages from [Fontsource](https://fontsource.org). They are self-hosted: the browser loads them from the Booth origin, not from a font CDN.

All three families are licensed under the SIL Open Font License, Version 1.1 ([text](https://openfontlicense.org)). The OFL allows use, embedding and redistribution with an application. The fonts are not sold on their own and are not renamed. Each package ships its full license text as `LICENSE` in `node_modules/@fontsource/<package>/`.

| Family | npm package | Used for | Subset and weight loaded | Copyright |
| --- | --- | --- | --- | --- |
| IBM Plex Sans | `@fontsource/ibm-plex-sans` | Interface text | Latin, 400 | Copyright 2019 IBM Corp. |
| IBM Plex Mono | `@fontsource/ibm-plex-mono` | Timecodes and code, with tabular numerals | Latin, 400 | Copyright 2017 IBM Corp. |
| Newsreader | `@fontsource/newsreader` | Display headings only | Latin, 500 | Copyright 2020 The Newsreader Project Authors |

The choice of families is recorded in `docs/adr/0009-visual-identity.md`. Add a weight or subset by importing its stylesheet in `apps/booth/app/layout.tsx` and updating the table above.

## AWS Architecture Icons (embedded in docs/diagrams/svg)

The icons embedded in the diagrams under docs/diagrams/svg are the official AWS Architecture Icons, copied from the Python diagrams package (site-packages/resources), resized to 128 pixels. They depict architecture in the diagrams under docs/diagrams/svg only. AWS owns the icons. Check AWS's usage terms before reusing them outside this repository.
