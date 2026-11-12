import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  checkDefinitions,
  checkCompound,
  checkEars,
  CLAIM,
  PITCH,
  checkClaim,
  checkContracts,
  checkProperties,
  checkLifecycle,
  checkRepo,
  checkTaskReqs,
  expandReqs,
  normalizeDecls,
  checkTaskGraph,
  checkTaskGraphDiagram,
  checkVerifyScripts,
  parseTasks,
  checkTraceability,
  findDecisionRefs,
  findErrorCodeRefs,
  parseErrorCodes,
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

const TASKS = `
## T-001 First
- **Depends on:** none
- **Files:** \`package.json\` (script \`check:x\`)
- **Verify:** \`npm run check:x\`

## T-002 Second
- **Depends on:** T-001
- **Files:** \`b.ts\`
- **Verify:** \`npm run check:x\`
`;

describe("task graph", () => {
  const graph = (md: string) => [["tasks.md", parseTasks(md)]];
  it("accepts an ordered graph", () => {
    expect(checkTaskGraph(graph(TASKS))).toEqual([]);
  });
  it("reports an unknown dependency", () => {
    expect(
      checkTaskGraph(
        graph(TASKS.replace("T-001\n- **Files:** `b", "T-009\n- **Files:** `b")),
      ).join(),
    ).toMatch(/unknown task T-009/);
  });
  it("reports a dependency listed later in the same file", () => {
    const md = TASKS.replace("Depends on:** none", "Depends on:** T-002");
    expect(checkTaskGraph(graph(md)).join("\n")).toMatch(/listed later/);
    expect(checkTaskGraph(graph(md)).join("\n")).toMatch(/cycle/);
  });
  it("reports a missing Depends on line", () => {
    expect(checkTaskGraph(graph(TASKS + "\n## T-003 Third\n")).join()).toMatch(
      /T-003 has no Depends on/,
    );
  });
  it("requires a verify script to exist or be created by a dependency", () => {
    expect(checkVerifyScripts(graph(TASKS), {})).toEqual([]);
    expect(checkVerifyScripts(graph(TASKS), { "check:x": "node x" })).toEqual([]);
    const orphan = TASKS.replace("(script `check:x`)", "");
    expect(checkVerifyScripts(graph(orphan), {}).join("\n")).toMatch(
      /T-001 verifies with npm run check:x/,
    );
  });
  it("compares the diagram with Depends on lines", () => {
    const tasks = parseTasks(TASKS);
    expect(checkTaskGraphDiagram("T001[a] --> T002[b]\n", tasks)).toEqual([]);
    expect(checkTaskGraphDiagram("T001 --> T002\nT002 --> T001\n", tasks).join()).toMatch(
      /no Depends on/,
    );
    expect(checkTaskGraphDiagram("T002[b]\n", tasks).join()).toMatch(/missing edge T-001 -> T-002/);
  });
});

describe("task REQ lines", () => {
  const tasks = (req: string) => [
    ["t.md", parseTasks(`## T-001 One\n- **Depends on:** none\n- **REQ:** ${req}\n`)],
  ];
  it("expands ranges", () => {
    expect([...expandReqs("REQ-ABC-001 to REQ-ABC-003, REQ-XYZ-001")].sort()).toEqual([
      "REQ-ABC-001",
      "REQ-ABC-002",
      "REQ-ABC-003",
      "REQ-XYZ-001",
    ]);
  });
  it("accepts a task that lists what traceability maps to it", () => {
    expect(checkTaskReqs(TRACE, tasks("REQ-ABC-001 to REQ-ABC-002"))).toEqual([]);
  });
  it("reports a requirement the task does not list", () => {
    expect(checkTaskReqs(TRACE, tasks("REQ-ABC-001")).join()).toMatch(/T-001 has no REQ-ABC-002/);
  });
});

describe("lifecycle table and diagram", () => {
  const table = [
    "| From | To | Trigger | Actor | Guard | Side effects |",
    "|---|---|---|---|---|---|",
    "| (none) | draft | create | system | ok | audit |",
    "| draft | approved | approve | human | ok | record |",
  ].join("\n");
  const diagram =
    "```mermaid\nstateDiagram-v2\n  [*] --> draft: system creates\n  draft --> approved: approve (human)\n```";
  it("accepts matching sets", () => {
    expect(checkLifecycle(`${table}\n${diagram}`)).toEqual([]);
  });
  it("reports an edge only in the diagram", () => {
    const extra = diagram.replace("```\n", "") + "\n  approved --> draft: edit\n```";
    expect(checkLifecycle(`${table}\n${extra}`).join()).toMatch(
      /diagram has approved -> draft but the table does not/,
    );
  });
  it("reports a row only in the table", () => {
    const row = "\n| approved | rejected | reject | human | ok | record |";
    expect(checkLifecycle(`${table}${row}\n${diagram}`).join()).toMatch(
      /table has approved -> rejected but the diagram does not/,
    );
  });
});

describe("contracts", () => {
  const core =
    '/** doc */\nexport interface Gap {\n  start: number; // ms\n  end: number;\n}\nexport type Kind = "a" | "b";\n';
  const design = (body: string) => "## 3. Data contracts\n\n```ts\n" + body + "\n```\n";
  it("ignores comments, layout and export", () => {
    expect(normalizeDecls(core).get("Gap")).toBe(
      normalizeDecls("interface Gap { start: number; end: number }").get("Gap"),
    );
    expect(
      checkContracts(
        design('interface Gap { start: number; end: number }\ntype Kind = "a" | "b";'),
        core,
      ),
    ).toEqual([]);
  });
  it("reports a changed field, a missing type and an extra type", () => {
    const errors = checkContracts(
      design("interface Gap { start: number; stop: number }\ntype Extra = string;"),
      core,
    ).join("\n");
    expect(errors).toMatch(/type Gap differs/);
    expect(errors).toMatch(/lacks type Kind/);
    expect(errors).toMatch(/lists Extra/);
  });
});

describe("claim and pitch", () => {
  it("accepts the exact claim and pitch", () => {
    const pkg = JSON.stringify({ description: PITCH });
    expect(
      checkClaim([
        ["a.md", `> ${CLAIM}\n\n${PITCH}\n`],
        ["package.json", pkg],
      ]),
    ).toEqual([]);
  });
  it("accepts the pitch with the Ghost Narrator is a prefix", () => {
    expect(
      checkClaim([["a.md", PITCH.replace("A studio", "Ghost Narrator is a studio") + " More.\n"]]),
    ).toEqual([]);
  });
  it("rejects a drifted claim, pitch, package description and the silent-film slogan", () => {
    expect(checkClaim([["a.md", `> ${CLAIM.replace("ever ", "")}\n`]]).join()).toMatch(
      /honest claim differs/,
    );
    expect(checkClaim([["a.md", PITCH.replace("every line", "each line") + "\n"]]).join()).toMatch(
      /pitch differs/,
    );
    expect(checkClaim([["package.json", JSON.stringify({ description: "short" })]]).join()).toMatch(
      /not the pitch/,
    );
    expect(
      checkClaim([["a.md", "The tests prove it never talks over the actors."]]).join(),
    ).toMatch(/talks over/);
  });
});

describe("properties", () => {
  const row = (n: number, name: string, req = "REQ-SCH-002") =>
    `| P${n} | ${name} | ${req} | plan |`;
  const table = (name10 = "Ten.") =>
    Array.from({ length: 10 }, (_, i) => row(i + 1, i === 9 ? name10 : `Name ${i + 1}.`)).join(
      "\n",
    );
  const list = (name10 = "Ten.") =>
    Array.from(
      { length: 10 },
      (_, i) => `${i + 1}. ${i === 9 ? name10 : `Name ${i + 1}.`} (REQ-SCH-002)`,
    ).join("\n");
  const designs = (second = table()) => [
    ["a.md", table()],
    ["b.md", second],
  ];
  it("accepts identical tables and lists", () => {
    expect(checkProperties(designs(), [["t.md", list()]])).toEqual([]);
  });
  it("reports table drift, list drift and a missing REQ id", () => {
    expect(checkProperties(designs(table("Other.")), []).join()).toMatch(
      /b.md: property table differs/,
    );
    expect(checkProperties(designs(), [["t.md", list("Other.")]]).join()).toMatch(
      /property 10 wording differs/,
    );
    expect(
      checkProperties(designs(), [
        ["t.md", list().replace("(REQ-SCH-002)", "(REQ-SCH-003)")],
      ]).join(),
    ).toMatch(/REQ ids differ/);
    const bare = Array.from({ length: 10 }, (_, i) => row(i + 1, `N${i}`, "none")).join("\n");
    expect(checkProperties([["a.md", bare]], []).join()).toMatch(/cites no REQ id/);
  });
  it("reports a list that is not numbered with REQ ids", () => {
    expect(checkProperties(designs(), [["t.md", "1. No ids here.\n"]]).join()).toMatch(
      /expected ten numbered/,
    );
  });
});

describe("error codes", () => {
  it("reads the taxonomy and finds whole code citations only", () => {
    expect(parseErrorCodes("| `E_VALIDATION` | any |\n| `E_FFMPEG` | x |\n")).toEqual(
      new Set(["E_VALIDATION", "E_FFMPEG"]),
    );
    expect(
      findErrorCodeRefs("E_VALIDATION and E_INGEST_* and E_VISION_ and E_NOPE.").map(
        (r: { id: string }) => r.id,
      ),
    ).toEqual(["E_VALIDATION", "E_NOPE"]);
  });
  it("reports a code missing from the taxonomy", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "codes-"));
    try {
      const spec = path.join(dir, ".kiro/specs/ghost-narrator");
      mkdirSync(spec, { recursive: true });
      writeFileSync(path.join(spec, "requirements.md"), REQ);
      writeFileSync(path.join(spec, "design.md"), "| `E_KNOWN` | any |\n");
      writeFileSync(path.join(dir, "NOTES.md"), "Returns E_KNOWN or E_MADE_UP.\n");
      const errors = checkRepo(dir).join("\n");
      expect(errors).toMatch(/NOTES.md:1: E_MADE_UP is not in the error taxonomy/);
      expect(errors).not.toMatch(/E_KNOWN is not/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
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
    writeFileSync(
      path.join(spec, "tasks.md"),
      "## T-001 One\n- **Depends on:** none\n- **REQ:** REQ-ABC-001, REQ-ABC-002\n- **Verify:** manual\n\n## PC-T01 Two\n- **Depends on:** T-001\n- **REQ:** REQ-XYZ-001\n- **Verify:** manual\n\nT001 --> PC1\n",
    );
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("passes on a consistent tree", () => {
    expect(checkRepo(dir)).toEqual([]);
  });
  it("reports a traceability row that cites an unknown task", () => {
    const spec = path.join(dir, ".kiro/specs/ghost-narrator");
    writeFileSync(path.join(spec, "traceability.md"), TRACE.replace("PC-T01", "PC-T77"));
    expect(checkRepo(dir).join("\n")).toMatch(/unknown task PC-T77/);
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

describe("checkCompound", () => {
  const compound = `**REQ-ABC-001** The system SHALL do one thing and SHALL NOT do another.\n`;
  const why = "Restates one obligation in the negative.";

  it("flags a requirement with more than one SHALL", () => {
    const errors = checkCompound(parseDefinitions(compound), {}).join("\n");
    expect(errors).toMatch(/REQ-ABC-001 line 1: 2 SHALL clauses/);
  });

  it("accepts a single SHALL and ignores SHOULD and MAY", () => {
    const defs = parseDefinitions(
      "**REQ-ABC-001** The system SHALL do it and MAY log it, and SHOULD warn.\n",
    );
    expect(checkCompound(defs, {})).toEqual([]);
  });

  it("accepts an allowlisted compound requirement that has a rationale", () => {
    expect(checkCompound(parseDefinitions(compound), { "REQ-ABC-001": why })).toEqual([]);
  });

  it("rejects an allowlist entry without a real rationale", () => {
    const errors = checkCompound(parseDefinitions(compound), { "REQ-ABC-001": "ok" }).join("\n");
    expect(errors).toMatch(/needs a rationale/);
  });

  it("rejects a stale allowlist entry for a requirement that is no longer compound", () => {
    const defs = parseDefinitions("**REQ-ABC-001** The system SHALL do one thing.\n");
    expect(checkCompound(defs, { "REQ-ABC-001": why }).join("\n")).toMatch(/no longer compound/);
  });

  it("rejects an allowlist entry for an unknown id", () => {
    expect(checkCompound([], { "REQ-ABC-009": why }).join("\n")).toMatch(/not a defined/);
  });
});
