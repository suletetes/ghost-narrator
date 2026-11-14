/**
 * Package entry point for the Usher library surface. The command line tool is src/cli.ts, the bin
 * entry in package.json.
 */
export { classifyAlternative } from "./alternative.ts";
export type {
  AlternativeKind,
  AlternativeResult,
  AlternativeSeverity,
  VideoAttributes,
} from "./alternative.ts";
export { lintSource } from "./lint.ts";
export { exitCodeFor, formatJson, formatText } from "./report.ts";
export type { Finding, Severity } from "./types.ts";
