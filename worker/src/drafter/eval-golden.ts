import type { GoldenCase } from "./eval";

/**
 * A golden set for the three prompt families. Labels were curated from the documented rules, not
 * measured from a human describer. The extra boundary cases were added on 2026-11-24 to cover the
 * 20 word edge, a second hedge phrase, case-only duplication, a single critic finding and two OCR
 * mismatch shapes. Replace `expected` with human labels before using this as a release gate. The
 * cases carry no video or model call: each response is a recorded answer, so scoring is offline
 * and repeatable.
 */
export const GOLDEN_CASES: readonly GoldenCase[] = [
  {
    id: "draft-plain",
    kind: "draft",
    userMessage: "Prompt version: draft-v1\n<cast_list>\n</cast_list>",
    response: "A woman in a red coat walks along a wet street.",
    expected: { length: 10, speculation: 10, duplication: 10 },
    note: "Present tense, visible facts, no hedge, no neighbor.",
  },
  {
    id: "draft-too-long",
    kind: "draft",
    userMessage: "Prompt version: draft-v1",
    response:
      "A woman in a red coat walks slowly along a wet street past a closed shop and a parked bicycle while holding a black umbrella above her head in the light rain.",
    expected: { length: 0, speculation: 10, duplication: 10 },
    note: "Twenty seven words, so length should be low.",
  },
  {
    id: "draft-speculation",
    kind: "draft",
    userMessage: "Prompt version: draft-v1",
    response: "A man in a grey coat is probably a doctor heading to work.",
    expected: { length: 10, speculation: 0, duplication: 10 },
    note: "The word probably interprets identity instead of reporting what is visible.",
  },
  {
    id: "draft-duplicate",
    kind: "draft",
    userMessage: "Prompt version: draft-v1",
    response: "A child waves at the camera.",
    neighbors: ["A child waves at the camera."],
    expected: { length: 10, speculation: 10, duplication: 0 },
    note: "Identical to a neighboring cue.",
  },
  {
    id: "critic-clean",
    kind: "critic",
    userMessage: "<cue>\n  A dog runs across the grass.\n</cue>",
    response:
      '{"findings":[{"check":"length","result":"ok","note":"Six words."},{"check":"speculation","result":"ok","note":"No intent."}]}',
    expected: { length: 10, speculation: 10, duplication: 10 },
    note: "A short critic answer with two valid findings.",
  },
  {
    id: "critic-speculation",
    kind: "critic",
    userMessage: "<cue>\n  A person is standing by the door.\n</cue>",
    response:
      '{"findings":[{"check":"speculation","result":"rewrite","note":"The person is probably waiting for someone."}]}',
    expected: { length: 10, speculation: 0, duplication: 10 },
    note: "The critic note itself speculates, so it should be scored down.",
  },
  {
    id: "ocr-exact",
    kind: "ocr",
    userMessage: "The title card image follows.",
    response: "EXIT",
    reference: "EXIT",
    expected: { length: 10, speculation: 10, duplication: 10, exactness: 10 },
    note: "The card text is reproduced exactly.",
  },
  {
    id: "ocr-partial",
    kind: "ocr",
    userMessage: "The title card image follows.",
    response: "THE",
    reference: "THE END",
    expected: { length: 10, speculation: 10, duplication: 10, exactness: 5 },
    note: "Half of the reference words were read.",
  },
  {
    id: "ocr-empty",
    kind: "ocr",
    userMessage: "The title card image follows.",
    response: "",
    reference: "",
    expected: { length: 10, speculation: 10, duplication: 10, exactness: 10 },
    note: "A card with no readable text is valid.",
  },
  {
    id: "draft-21-words",
    kind: "draft",
    userMessage: "Prompt version: draft-v1",
    response:
      "A woman in a red coat walks along a wet street past a shop holding a black umbrella in light rain.",
    expected: { length: 9, speculation: 10, duplication: 10 },
    note: "Twenty one words. One word over the limit scores 9, not 0. Boundary case for the judge.",
  },
  {
    id: "draft-hedge-perhaps",
    kind: "draft",
    userMessage: "Prompt version: draft-v1",
    response: "A person perhaps waits by the door.",
    expected: { length: 10, speculation: 0, duplication: 10 },
    note: "The hedge perhaps interprets state of mind. Covers a second hedge phrase.",
  },
  {
    id: "draft-duplicate-case-only",
    kind: "draft",
    userMessage: "Prompt version: draft-v1",
    response: "A dog sits by the door.",
    neighbors: ["a dog sits by the door."],
    expected: { length: 10, speculation: 10, duplication: 0 },
    note: "Same words, different capitalization. The deterministic rule lowercases before comparing.",
  },
  {
    id: "critic-continuity-only",
    kind: "critic",
    userMessage: "<cue>\n  A dog runs across the grass.\n</cue>",
    response: '{"findings":[{"check":"continuity","result":"ok","note":"Names match."}]}',
    expected: { length: 10, speculation: 10, duplication: 10 },
    note: "A single semantic finding. The critic system now asks the model to focus on these.",
  },
  {
    id: "ocr-punctuation-difference",
    kind: "ocr",
    userMessage: "The title card image follows.",
    response: "THE END.",
    reference: "THE END",
    expected: { length: 10, speculation: 10, duplication: 10, exactness: 3 },
    note: "A trailing period is not normalized by the offline rule. The live judge may score this differently.",
  },
  {
    id: "ocr-missing-text",
    kind: "ocr",
    userMessage: "The title card image follows.",
    response: "NO TEXT",
    reference: "EXIT",
    expected: { length: 10, speculation: 10, duplication: 10, exactness: 0 },
    note: "An answer with no overlapping words scores zero exactness. The response is distinct from the ocr-empty case so the golden set stays addressable by response.",
  },
];
