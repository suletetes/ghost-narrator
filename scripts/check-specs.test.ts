import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  checkDefinitions,
  checkEars,
  checkRepo,
  checkTraceability,
  findDecisionRefs,
  findReferences,
  parseDecisions,
  parseAreas,
  parseDefinitions,
  // @ts-expect-error plain ESM script without type declarations
} from "./check-specs.mjs";

const REQ = `
| Prefix | Area |
|---|---|
| ABC | First area |
| XYZ | Second area |

**REQ-ABC-001** The system SHALL do one thing.

**REQ-ABC-002** WHEN a thing happens, the system SHALL do another thing.

**REQ-XYZ-001** The system SHOULD allow a third thing.
`;

const TRACE = `
| REQ ids | Tasks | Planned code | Planned test | Status |
|---|---|---|---|---|
| REQ-ABC-001, REQ-ABC-002 | T-001 | \`a.ts\` | \`a.test.ts\` | Not started |
| REQ-XYZ-001 | PC-T01 | \`b.ts\` | \`b.test.ts\` | Not started |
`;

describe("parseDefinitions", () => {
  it("reads ids, areas and line numbers", () => {
    const defs = parseDefinitions(REQ);
    expect(defs.map((d: { id: string }) => d.id)).toEqual([
      "REQ-ABC-001",
      "REQ-ABC-002",
      "REQ-XYZ-001",
    ]);
    expect(parseAreas(REQ)).toEqual(new Set(["ABC", "XYZ"]));
  });
  it("ignores ids that are only cited", () => {
    expect(parseDefinitions("See REQ-ABC-001 for details.")).toEqual([]);
  });
});

describe("checkDefinitions", () => {
  it("accepts a clean set", () => {
    expect(checkDefinitions(parseDefinitions(REQ), parseAreas(REQ))).toEqual([]);
  });
  it("reports a duplicate id", () => {
    const defs = parseDefinitions(REQ + "\n**REQ-ABC-001** The system SHALL repeat.\n");
    expect(checkDefinitions(defs, parseAreas(REQ)).join("\n")).toMatch(/defined twice/);
  });
  it("reports a gap in numbering", () => {
    const defs = parseDefinitions(REQ.replace("REQ-ABC-002", "REQ-ABC-004"));
    expect(checkDefinitions(defs, parseAreas(REQ)).join("\n")).toMatch(/not contiguous/);
  });
  it("reports an unknown area and an empty area", () => {
    const defs = parseDefinitions(REQ + "\n**REQ-QQQ-001** The system SHALL exist.\n");
    const errors = checkDefinitions(defs, parseAreas(REQ + "| EMPTY | Nothing |\n")).join("\n");
    expect(errors).toMatch(/QQQ is not in the area table/);
    expect(errors).toMatch(/EMPTY is in the table but has no requirements/);
  });
});

describe("checkEars", () => {
  it("requires a normative keyword", () => {
    const defs = parseDefinitions("**REQ-ABC-001** The system does a thing.\n");
    expect(checkEars(defs).join("\n")).toMatch(/no SHALL/);
  });
  it("flags weasel words", () => {
    const defs = parseDefinitions(
      "**REQ-ABC-001** The system SHALL respond quickly and handle errors as needed.\n",
    );
    const errors = checkEars(defs).join("\n");
    expect(errors).toMatch(/quickly/);
    expect(errors).toMatch(/as needed/);
  });
  it("passes plain measurable text", () => {
    expect(checkEars(parseDefinitions(REQ))).toEqual([]);
  });
});

describe("checkTraceability", () => {
  it("passes when every id has a row with task, code and test", () => {
    expect(checkTraceability(parseDefinitions(REQ), TRACE)).toEqual([]);
  });
  it("reports an id that has no row", () => {
    const errors = checkTraceability(parseDefinitions(REQ), TRACE.replace(", REQ-ABC-002", ""));
    expect(errors).toEqual(["REQ-ABC-002 is not in traceability.md"]);
  });
  it("reports a row without a planned test", () => {
    const errors = checkTraceability(parseDefinitions(REQ), TRACE.replace("`b.test.ts`", " "));
    expect(errors.join("\n")).toMatch(/no planned test/);
  });
});

describe("findReferences", () => {
  it("finds ids with line numbers", () => {
    expect(findReferences("a\nsee REQ-ABC-001 and REQ-XYZ-009")).toEqual([
      { id: "REQ-ABC-001", line: 2 },
      { id: "REQ-XYZ-009", line: 2 },
    ]);
  });
});

describe("decision ids", () => {
  it("reads the table and finds citations", () => {
    const ids = parseDecisions(
      "| Id | Decision |\n|---|---|\n| D-001 | Keep. |\n| D-002 | Move. |\n",
    );
    expect(ids).toEqual(new Set(["D-001", "D-002"]));
    expect(findDecisionRefs("see D-001 and UD-004 and D-009")).toEqual([
      { id: "D-001", line: 1 },
      { id: "D-009", line: 1 },
    ]);
  });
});

describe("checkRepo", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), "specs-"));
    const spec = path.join(dir, ".kiro/specs/ghost-narrator");
    mkdirSync(spec, { recursive: true });
    writeFileSync(path.join(spec, "requirements.md"), REQ);
    writeFileSync(path.join(spec, "traceability.md"), TRACE);
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("passes on a consistent tree", () => {
    expect(checkRepo(dir)).toEqual([]);
  });
  it("reports a reference to an undefined id in any file", () => {
    writeFileSync(path.join(dir, "README.md"), "Covers REQ-ABC-099.\n");
    expect(checkRepo(dir).join("\n")).toMatch(/README.md:1: REQ-ABC-099 is not defined/);
  });
  it("reports a decision id that the design table does not define", () => {
    writeFileSync(path.join(dir, ".kiro/specs/ghost-narrator/design.md"), "| D-001 | Keep. |\n");
    writeFileSync(path.join(dir, "NOTES.md"), "Uses D-001 and D-008.\n");
    const errors = checkRepo(dir).join("\n");
    expect(errors).toMatch(/NOTES.md:1: D-008 is not in the design.md decisions table/);
    expect(errors).not.toMatch(/D-001 is not/);
  });
  it("reports a focused spec that redefines an id", () => {
    const sub = path.join(dir, ".kiro/specs/other");
    mkdirSync(sub, { recursive: true });
    writeFileSync(path.join(sub, "requirements.md"), "**REQ-ABC-001** The system SHALL fork.\n");
    expect(checkRepo(dir).join("\n")).toMatch(/redefines a requirement id/);
  });
});
