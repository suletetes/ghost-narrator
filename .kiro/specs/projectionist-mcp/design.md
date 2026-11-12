# Design: Projectionist MCP server

**Version:** 0.1
**Status:** Pre-alpha. Design only.
**Parent design:** `.kiro/specs/ghost-narrator/design.md`. Shared logic: `.kiro/specs/projectionist-core/design.md` section 7.

## 1. Layout (planned)

```text
mcp/projectionist/
  src/
    index.ts          stdio server, tool registration
    sandbox.ts        resolve and check paths against WORKDIR
    catalog.ts        map catalog ids to files under published/
    tools/
      detectShots.ts
      detectSpeech.ts
      extractFrames.ts
      readTitleCards.ts
    errors.ts         map failures to taxonomy codes
  test/
```

## 2. Reuse

The tools call the same ffmpeg wrappers as the worker (`worker/src/ffmpeg/*`) and the same pure functions as `core/` (`mergeCuts`, `buildShots`, `deriveGaps`, `readingTimeMs`). The MCP package imports them as workspace dependencies. If the worker package is not importable from here, the wrappers move to a small shared package. That move is a separate commit (decision recorded in PM-T01).

## 3. Path sandbox

- `WORKDIR` environment variable, default the process working directory.
- `sandbox.resolve(p)` resolves symlinks with `realpath`, then checks the result starts with `WORKDIR` plus a path separator. Anything else returns `E_VALIDATION`.
- Output files (frames) are written under `WORKDIR/.projectionist/out/<hash>/`. Directory is created with default permissions and is git-ignored in a later chore commit.

## 4. Tool schemas

Input schemas are JSON Schema with `additionalProperties: false`, bounded strings and numbers. Example for `detect_shots`:

```json
{
  "type": "object",
  "properties": {
    "path": { "type": "string", "maxLength": 1024 },
    "catalogId": { "type": "string", "pattern": "^[a-z0-9-]{1,64}$" },
    "threshold": { "type": "number", "minimum": 0.05, "maximum": 0.9 },
    "mergeWindowMs": { "type": "integer", "minimum": 0, "maximum": 10000 }
  },
  "oneOf": [{ "required": ["path"] }, { "required": ["catalogId"] }],
  "additionalProperties": false
}
```

Results are JSON text content with a `schemaVersion` field. Errors use `{ "error": { "code", "message" } }`.

## 5. OCR provider

`read_title_cards` detects candidates with `blackdetect` plus a luma check, then reads text only if configured:

| Setting | Behavior |
|---|---|
| `BEDROCK_MODEL_ID` and AWS credentials from the environment role | Calls the vision model through the shared `VisionDrafter.readCard` |
| Not set | Returns candidates with empty text and `status: "ocr not configured"` |

The server never reads credentials from files in the repo. The tool description names the provider and says a call may cost money (REQ-MCP-006, REQ-MCP-011).

## 6. Kiro configuration

`.kiro/settings/mcp.json` already holds a Planned `projectionist` entry (`node mcp/projectionist/dist/index.js`). PM-T08 changes its description from Planned to active in the same commit that makes the build output exist.

## 7. Testing

| Layer | Approach |
|---|---|
| Sandbox | Table tests: relative paths, `..`, absolute paths, symlink escape |
| Schemas | Reject unknown properties and out-of-range values |
| Tools | Use fake ffmpeg runner returning recorded stderr text. Real ffmpeg tests run only when the binary exists, and are skipped with a reason otherwise |
| Errors | Timeouts and non-zero exit map to `E_FFMPEG` |
| Untrusted text | A card whose OCR text is an instruction is returned verbatim with `textIsUntrusted: true` and triggers no other behavior |

## 8. Risks

| Risk | Mitigation |
|---|---|
| Path escape through symlinks | `realpath` check (AC-MCP-10) |
| Runaway ffmpeg | Timeout, frame cap, size cap |
| Unexpected paid calls | OCR off unless configured (AC-MCP-13) |
