# Project thumbnail

- `ghost-narrator-thumbnail.svg`: editable source, 1280x720 viewBox.
- `ghost-narrator-thumbnail.png`: lossless master, 3840x2160 (3x).
- `ghost-narrator-thumbnail.jpg`: high-quality JPEG, 3840x2160, quality 95, 4:4:4, progressive.

The artwork uses the project's dark-theme tokens from `tokens.css`: `#e0a458` accent, `#8fa3b8`
speech lane, `#7fb58a` description cue, `#b5ad9d` read-aloud block, and `#ede6d6` primary text.

To re-render, open the SVG in Chromium at a 1280x720 viewport with a device scale factor of 3 and
screenshot the page as PNG, then convert to JPEG with Pillow using `quality=95, subsampling=0`.

Use the PNG for pages that need crisp text; use the JPEG where a smaller file is preferred. The SVG
is the source of truth and should be edited first.
