import ts from "typescript";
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
  return { ok: true, videos };
}

function tagName(opening: OpeningLike): string | undefined {
  return ts.isIdentifier(opening.tagName) ? opening.tagName.text : undefined;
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

function videoFacts(
  opening: OpeningLike,
  at: Position,
  children: readonly ts.JsxChild[],
): VideoFacts {
  const tracks: TrackFacts[] = [];
  for (const child of children) {
    if (ts.isJsxElement(child) && tagName(child.openingElement) === "track") {
      tracks.push(trackFacts(child.openingElement));
    } else if (ts.isJsxSelfClosingElement(child) && tagName(child) === "track") {
      tracks.push(trackFacts(child));
    }
  }
  return {
    line: at.line,
    column: at.column,
    dataUsherAlt: attributeValue(opening.attributes, "data-usher-alt"),
    ariaDescribedBy: attributeValue(opening.attributes, "aria-describedby"),
    spread: hasSpread(opening.attributes),
    tracks,
  };
}
