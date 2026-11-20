import ts from "typescript";
import { isSuppressionComment } from "../rules/videoDescriptionTrack.ts";
import type { AttrValue, ParseResult, TrackFacts, VideoFacts } from "../types.ts";

type Position = { line: number; column: number };
type OpeningLike = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

/**
 * Finds every `<video>` element in a `.jsx` or `.tsx` file with the TypeScript compiler API. The
 * file is parsed, never executed. A file with syntax errors returns a failure that the caller
 * reports as a `parse-error` finding (AC-USH-12).
 */
export function parseJsx(source: string, fileName: string): ParseResult {
  const syntaxErrors = ts.transpileModule(source, {
    fileName,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ES2022 },
  }).diagnostics;
  const first = syntaxErrors?.[0];
  if (first !== undefined) {
    const at =
      first.file !== undefined && first.start !== undefined
        ? first.file.getLineAndCharacterOfPosition(first.start)
        : { line: 0, character: 0 };
    return {
      ok: false,
      line: at.line + 1,
      column: at.character + 1,
      message: ts.flattenDiagnosticMessageText(first.messageText, " "),
    };
  }

  const scriptKind = fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.JSX;
  const sourceFile = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    scriptKind,
  );
  const videos: VideoFacts[] = [];
  const positionOf = (node: ts.Node): Position => {
    const at = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    return { line: at.line + 1, column: at.character + 1 };
  };

  const visit = (node: ts.Node): void => {
    if (ts.isJsxElement(node)) {
      if (tagName(node.openingElement) === "video") {
        videos.push(videoFacts(node.openingElement, positionOf(node), node.children));
      }
    } else if (ts.isJsxSelfClosingElement(node) && tagName(node) === "video") {
      videos.push(videoFacts(node, positionOf(node), []));
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return { ok: true, videos, suppressionLines: realSuppressionLines(source, sourceFile) };
}

/** True when `[start, end)` is the only non-whitespace content on its line. */
function aloneOnLine(source: string, start: number, end: number): boolean {
  const lineStart = source.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = source.indexOf("\n", end);
  const stop = lineEnd === -1 ? source.length : lineEnd;
  return source.slice(lineStart, start).trim() === "" && source.slice(end, stop).trim() === "";
}

/**
 * Lines of genuine JSX suppression comments, from the TypeScript scanner rather than raw source
 * text. A string literal or template containing the directive is not a comment token and cannot
 * suppress a finding (BUG-040).
 */
function realSuppressionLines(source: string, sourceFile: ts.SourceFile): number[] {
  const lines: number[] = [];
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.JSX, source);
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (
      token !== ts.SyntaxKind.SingleLineCommentTrivia &&
      token !== ts.SyntaxKind.MultiLineCommentTrivia
    ) {
      continue;
    }
    const start = scanner.getTokenPos();
    const end = scanner.getTextPos();
    // Include the JSX expression braces in the "own line" check: `{/* ... */}`.
    const ownStart = source[start - 1] === "{" ? start - 1 : start;
    const ownEnd = source[end] === "}" ? end + 1 : end;
    // Only a comment on a line of its own suppresses, as in the previous whole-line check.
    if (!aloneOnLine(source, ownStart, ownEnd)) continue;
    // The scanner token is just `/* ... */`; the JSX directive form includes the braces.
    const text = `{${source.slice(start, end)}}`;
    if (!isSuppressionComment(text, "jsx")) continue;
    lines.push(sourceFile.getLineAndCharacterOfPosition(start).line + 1);
  }
  return lines;
}

function tagName(opening: OpeningLike): string | undefined {
  return ts.isIdentifier(opening.tagName) ? opening.tagName.text : undefined;
}

/** Intrinsic HTML elements start lower-case; a capitalised tag is a component that may render a track. */
function isIntrinsic(name: string): boolean {
  return /^[a-z]/.test(name);
}

function hasSpread(attributes: ts.JsxAttributes): boolean {
  return attributes.properties.some((prop) => ts.isJsxSpreadAttribute(prop));
}

function valueOf(initializer: ts.JsxAttributeValue | undefined): AttrValue {
  if (initializer === undefined) return { kind: "literal", value: "" };
  if (ts.isStringLiteral(initializer)) return { kind: "literal", value: initializer.text };
  if (ts.isJsxExpression(initializer)) {
    const expression = initializer.expression;
    if (
      expression !== undefined &&
      (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression))
    ) {
      return { kind: "literal", value: expression.text };
    }
  }
  return { kind: "dynamic" };
}

/** The last explicit value of the named attribute wins, as it does in React. */
function attributeValue(attributes: ts.JsxAttributes, name: string): AttrValue {
  let result: AttrValue = { kind: "absent" };
  for (const prop of attributes.properties) {
    if (ts.isJsxAttribute(prop) && ts.isIdentifier(prop.name) && prop.name.text === name) {
      result = valueOf(prop.initializer);
    }
  }
  return result;
}

function trackFacts(opening: OpeningLike): TrackFacts {
  return {
    kind: attributeValue(opening.attributes, "kind"),
    spread: hasSpread(opening.attributes),
  };
}

/** Mutable marker for children whose contents cannot be resolved statically. */
interface Opacity {
  value: boolean;
}

/**
 * Visits a JSX expression looking for track elements. A statically visible `<track>` is recorded;
 * a reference, call or other computed value is marked opaque so the rule reports `info` instead of
 * a false `error` (BUG-042).
 */
function collectExpressionTracks(node: ts.Node, tracks: TrackFacts[], opaque: Opacity): void {
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) {
    collectTracks([node], tracks, opaque);
    return;
  }
  if (
    ts.isBinaryExpression(node) &&
    (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
      node.operatorToken.kind === ts.SyntaxKind.BarBarToken)
  ) {
    collectExpressionTracks(node.right, tracks, opaque);
    return;
  }
  if (ts.isConditionalExpression(node)) {
    collectExpressionTracks(node.whenTrue, tracks, opaque);
    collectExpressionTracks(node.whenFalse, tracks, opaque);
    return;
  }
  if (ts.isArrayLiteralExpression(node)) {
    for (const element of node.elements) collectExpressionTracks(element, tracks, opaque);
    return;
  }
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isNonNullExpression(node)
  ) {
    collectExpressionTracks(node.expression, tracks, opaque);
    return;
  }
  if (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isNumericLiteral(node)
  ) {
    return;
  }
  opaque.value = true;
  ts.forEachChild(node, (child) => collectExpressionTracks(child, tracks, opaque));
}

/**
 * Recursively collects `<track>` children through nested intrinsic elements, fragments and
 * expression containers. A nested `<video>` owns its own tracks and is not descended into.
 */
function collectTracks(nodes: readonly ts.Node[], tracks: TrackFacts[], opaque: Opacity): void {
  for (const node of nodes) {
    if (ts.isJsxElement(node)) {
      const name = tagName(node.openingElement);
      if (name === "track") {
        tracks.push(trackFacts(node.openingElement));
      } else if (name !== "video") {
        if (name !== undefined && !isIntrinsic(name)) opaque.value = true;
        collectTracks([...node.children], tracks, opaque);
      }
    } else if (ts.isJsxSelfClosingElement(node)) {
      const name = tagName(node);
      if (name === "track") {
        tracks.push(trackFacts(node));
      } else if (name !== undefined && !isIntrinsic(name)) {
        opaque.value = true;
      }
    } else if (ts.isJsxFragment(node)) {
      collectTracks([...node.children], tracks, opaque);
    } else if (ts.isJsxExpression(node)) {
      const expression = node.expression;
      // A comment-only expression container cannot hide a track.
      if (expression === undefined) continue;
      collectExpressionTracks(expression, tracks, opaque);
    }
  }
}

function videoFacts(
  opening: OpeningLike,
  at: Position,
  children: readonly ts.JsxChild[],
): VideoFacts {
  const tracks: TrackFacts[] = [];
  const opaque: Opacity = { value: false };
  collectTracks(children, tracks, opaque);
  return {
    line: at.line,
    column: at.column,
    dataUsherAlt: attributeValue(opening.attributes, "data-usher-alt"),
    ariaDescribedBy: attributeValue(opening.attributes, "aria-describedby"),
    spread: hasSpread(opening.attributes),
    tracks,
    opaqueChildren: opaque.value,
  };
}
