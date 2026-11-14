#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { basename, extname, matchesGlob, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { lintSource } from "./lint.ts";
import { EXIT_USAGE, exitCodeFor, formatJson, formatText } from "./report.ts";
import type { Finding } from "./types.ts";

/** File extensions the lint reads. Anything else is not scanned (REQ-USH-001, AC-USH-13). */
export const LINT_EXTENSIONS = ["html", "jsx", "tsx"] as const;
export type LintExtension = (typeof LINT_EXTENSIONS)[number];

/** Directories never walked when a directory is given (usher design 4). */
export const DEFAULT_IGNORED_DIRS: readonly string[] = ["node_modules", ".next", "dist", ".git"];

export const USAGE = "usage: usher lint [paths...] [--json] [--ext html,jsx,tsx] [--ignore <glob>]";

const MAX_GLOB_LENGTH = 256;

export interface LintOptions {
  paths: string[];
  json: boolean;
  extensions: LintExtension[];
  ignore: string | undefined;
}

export type ParsedCommand =
  | { kind: "lint"; options: LintOptions }
  | { kind: "help" }
  | { kind: "usage-error"; message: string };

function usageError(message: string): ParsedCommand {
  return { kind: "usage-error", message };
}

/**
 * True for a glob this CLI accepts: 1 to 256 characters, no NUL, and balanced brackets and braces.
 * An invalid glob is a usage error (AC-USH-13).
 */
export function isValidGlob(pattern: string): boolean {
  if (pattern.length === 0 || pattern.length > MAX_GLOB_LENGTH || pattern.includes("\0")) {
    return false;
  }
  let brackets = 0;
  let braces = 0;
  for (const ch of pattern) {
    if (ch === "[") brackets++;
    else if (ch === "]") brackets--;
    else if (ch === "{") braces++;
    else if (ch === "}") braces--;
    if (brackets < 0 || braces < 0) return false;
  }
  return brackets === 0 && braces === 0;
}

function parseExtensions(value: string): LintExtension[] | string {
  const out: LintExtension[] = [];
  for (const raw of value.split(",")) {
    const name = raw.trim();
    const known = LINT_EXTENSIONS.find((ext) => ext === name);
    if (known === undefined) {
      return `unsupported extension "${name}": use html, jsx or tsx`;
    }
    if (!out.includes(known)) out.push(known);
  }
  return out;
}

/**
 * Parses the arguments after the program name. `lint` is the only command. Option values may be
 * given as `--ext html` or `--ext=html`. Each option may appear once.
 */
export function parseArgs(argv: readonly string[]): ParsedCommand {
  const [command, ...rest] = argv;
  if (command === undefined) return usageError("missing command");
  if (command === "--help" || command === "-h") return { kind: "help" };
  if (command !== "lint") return usageError(`unknown command "${command}"`);

  const paths: string[] = [];
  let json = false;
  let extensions: LintExtension[] | undefined;
  let ignore: string | undefined;

  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i] ?? "";
    if (arg === "--help" || arg === "-h") return { kind: "help" };
    if (arg === "--json") {
      if (json) return usageError("--json may be given once");
      json = true;
      continue;
    }

    const eq = arg.indexOf("=");
    const name = arg.startsWith("--") && eq !== -1 ? arg.slice(0, eq) : arg;
    if (name === "--ext" || name === "--ignore") {
      let value: string | undefined;
      if (name !== arg) {
        value = arg.slice(eq + 1);
      } else {
        value = rest[i + 1];
        i++;
      }
      if (value === undefined || value.startsWith("--")) {
        return usageError(`${name} needs a value`);
      }
      if (name === "--ext") {
        if (extensions !== undefined) return usageError("--ext may be given once");
        const parsed = parseExtensions(value);
        if (typeof parsed === "string") return usageError(parsed);
        extensions = parsed;
      } else {
        if (ignore !== undefined) return usageError("--ignore takes one glob");
        if (!isValidGlob(value)) return usageError(`invalid --ignore glob "${value}"`);
        ignore = value;
      }
      continue;
    }

    if (arg.startsWith("-")) return usageError(`unknown option "${arg}"`);
    paths.push(arg);
  }

  return {
    kind: "lint",
    options: {
      paths: paths.length > 0 ? paths : ["."],
      json,
      extensions: extensions ?? [...LINT_EXTENSIONS],
      ignore,
    },
  };
}

export type CollectResult = { ok: true; files: string[] } | { ok: false; message: string };

/**
 * Lists the files to lint, as absolute paths in sorted order. Directories are walked without
 * following symbolic links. The default ignored directories are skipped. `--ignore` applies to
 * files, matched against the path relative to the working directory and against the file name.
 * An explicit file must have one of the selected extensions.
 */
export function collectFiles(
  paths: readonly string[],
  cwd: string,
  options: { extensions: readonly LintExtension[]; ignore: string | undefined },
): CollectResult {
  const found = new Set<string>();
  const ignored = (abs: string): boolean => {
    if (options.ignore === undefined) return false;
    const rel = relative(cwd, abs).split(sep).join("/");
    return matchesGlob(rel, options.ignore) || matchesGlob(basename(abs), options.ignore);
  };
  const extensionOf = (file: string): string => extname(file).slice(1);

  const walk = (dir: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = resolve(dir, entry.name);
      if (entry.isDirectory()) {
        if (!DEFAULT_IGNORED_DIRS.includes(entry.name)) walk(full);
      } else if (entry.isFile()) {
        const ext = extensionOf(entry.name);
        if (options.extensions.some((known) => known === ext) && !ignored(full)) {
          found.add(full);
        }
      }
    }
  };

  try {
    for (const p of paths) {
      const abs = resolve(cwd, p);
      if (!existsSync(abs)) return { ok: false, message: `cannot read "${p}": no such path` };
      const stat = statSync(abs);
      if (stat.isDirectory()) {
        walk(abs);
      } else if (stat.isFile()) {
        const ext = extensionOf(abs);
        if (!options.extensions.some((known) => known === ext)) {
          return {
            ok: false,
            message: `"${p}" is not a file with one of these extensions: ${options.extensions.join(", ")}`,
          };
        }
        if (!ignored(abs)) found.add(abs);
      } else {
        return { ok: false, message: `cannot read "${p}": not a file or directory` };
      }
    }
  } catch {
    return { ok: false, message: "cannot read a path: permission or I/O error" };
  }
  return { ok: true, files: [...found].sort() };
}

/**
 * Shows a file name as text that cannot change the terminal. Control characters become `\xNN`
 * escapes. File names are untrusted (REQ-SEC-003), so a newline or an escape sequence in one must
 * not forge or hide a line of output.
 */
export function printable(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    out += code < 0x20 || code === 0x7f ? `\\x${code.toString(16).padStart(2, "0")}` : ch;
  }
  return out;
}

export interface Output {
  stdout(text: string): void;
  stderr(text: string): void;
}

/**
 * Runs the CLI and returns the exit code: 0 clean, 1 when a video fails, 2 for a usage error or an
 * unreadable path. The only file operation is a read (AC-USH-8).
 */
export function main(argv: readonly string[], cwd: string, output: Output): number {
  const parsed = parseArgs(argv);
  if (parsed.kind === "help") {
    output.stdout(`${USAGE}\n`);
    return 0;
  }
  if (parsed.kind === "usage-error") {
    output.stderr(`usher: ${parsed.message}\n${USAGE}\n`);
    return EXIT_USAGE;
  }

  const collected = collectFiles(parsed.options.paths, cwd, parsed.options);
  if (!collected.ok) {
    output.stderr(`usher: ${collected.message}\n`);
    return EXIT_USAGE;
  }

  const findings: Finding[] = [];
  for (const file of collected.files) {
    let source: string;
    try {
      source = readFileSync(file, "utf8");
    } catch {
      output.stderr(`usher: cannot read "${printable(relative(cwd, file))}"\n`);
      return EXIT_USAGE;
    }
    const displayPath = printable(relative(cwd, file).split(sep).join("/"));
    findings.push(...lintSource(displayPath, source, extname(file).slice(1) as LintExtension));
  }

  const text = parsed.options.json
    ? formatJson(findings)
    : formatText(findings, collected.files.length);
  output.stdout(text);
  return exitCodeFor(findings);
}

// Run as a program only when this file is the entry point. Imports from tests do not start it.
const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(realpathSync(entry)).href) {
  process.exitCode = main(process.argv.slice(2), process.cwd(), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
}
