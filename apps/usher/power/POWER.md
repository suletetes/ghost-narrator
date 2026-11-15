# Usher: video description track lint

Usher finds `<video>` elements in HTML, JSX and TSX files that have no `<track kind="descriptions">` and no documented alternative. It checks markup only.

## What it checks

- Each `<video>` must have a child `<track kind="descriptions">`, or a non-empty `data-usher-alt` attribute that points to an alternative.
- `aria-describedby` is hint text. It does not count as an alternative.
- A video with a spread prop, or with a computed `kind`, is reported as unknown. Usher cannot tell what the prop sets, so it does not guess.
- A file that does not parse is skipped and reported as `parse-error`. The run still succeeds unless another video fails.

## What it does not check

- It does not judge whether a description is accurate, complete or useful.
- A present descriptions track does not prove the description is good.
- A clean run is a markup check only. It is not a conformance result, and no output from Usher claims conformance with any standard.
- It does not run the page, load the video or read the media file.

## Install

Usher lives in this repository. From the repository root, run `npm install` once. No extra package is needed.

## Run

From the repository root:

```text
npm run usher:lint -- <path> [<path> ...]
npm run usher:lint -- apps/booth --json
npm run usher:lint -- src --ext tsx --ignore "**/*.test.tsx"
```

Options:

- `--json` prints an array of findings instead of text.
- `--ext html,jsx,tsx` selects the file types. The default is all three.
- `--ignore <glob>` skips files that match one glob. It is matched against the path and the file name. Only one `--ignore` is accepted.

Default ignored directories: `node_modules`, `.next`, `dist` and `.git`. When a directory is walked, symbolic links inside it are not followed. A symbolic link given as a path on the command line is read.

## Read the output

Each finding is one line:

```text
path:line:column  severity  rule  message
  hint: ...
```

- `error`: the video has no descriptions track and no alternative. The run exits 1.
- `note`: a `data-usher-alt` value is present. Usher prints the value and does not check it. The run does not fail.
- `info`: Usher could not decide, or the file did not parse. The run does not fail.

Exit codes: 0 when there are no `error` findings, 1 when at least one `error` finding exists, and 2 for a usage error or a path that cannot be read.

Suppress one video by putting this comment on the line above it:

- HTML: `<!-- usher-disable-next-line video-description-track -->`
- JSX and TSX: `{/* usher-disable-next-line video-description-track */}`

Browsers do not natively support `<track kind="descriptions">`. The hint in the output says so. Add a playback fallback, and Ghost Narrator can produce the WebVTT file.

## Limits

- Only `.html`, `.jsx` and `.tsx` files are read. Markdown, Vue, Svelte and template languages are not scanned.
- Usher only reads files. It never writes to a scanned file.
- Usher does not run scanned code. Dynamic markup is reported as unknown, not checked.
- Findings depend on the markup written in the file. A video rendered from data in another file is not seen.
