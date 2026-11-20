import { parse, type DefaultTreeAdapterMap } from "parse5";
import { isSuppressionComment } from "../rules/videoDescriptionTrack.ts";
import type { AttrValue, ParseResult, TrackFacts, VideoFacts } from "../types.ts";

type Node = DefaultTreeAdapterMap["node"];
type Element = DefaultTreeAdapterMap["element"];

/**
 * Finds every `<video>` element in an HTML document with parse5, using source locations. The parser
 * does not run any script in the file. parse5 recovers from markup errors, so every HTML file yields
 * a result.
 */
/** True when `[start, end)` is the only non-whitespace content on its line. */
function aloneOnLine(source: string, start: number, end: number): boolean {
  const lineStart = source.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = source.indexOf("\n", end);
  const stop = lineEnd === -1 ? source.length : lineEnd;
  return source.slice(lineStart, start).trim() === "" && source.slice(end, stop).trim() === "";
}

export function parseHtml(source: string): ParseResult {
  const document = parse(source, { sourceCodeLocationInfo: true });
  const videos: VideoFacts[] = [];
  const suppressionLines: number[] = [];
  visit(document, videos, suppressionLines, source);
  return { ok: true, videos, suppressionLines };
}

function visit(node: Node, out: VideoFacts[], suppressions: number[], source: string): void {
  if ("tagName" in node) {
    if (node.tagName === "video") out.push(videoFacts(node));
    if (node.tagName === "template" && "content" in node) {
      for (const child of node.content.childNodes) visit(child, out, suppressions, source);
    }
  }
  // Parse5 emits real comment nodes only. A comment-like string inside a `<script>` or an
  // attribute stays text and cannot become a suppression (BUG-041).
  if ("data" in node && node.nodeName === "#comment") {
    const location = node.sourceCodeLocation;
    if (
      location !== undefined &&
      location !== null &&
      aloneOnLine(source, location.startOffset, location.endOffset)
    ) {
      const text = `<!-- ${node.data.trim()} -->`;
      // parse5's startLine is already 1-based, and lint.ts compares against `video.line - 1`.
      // A comment on line N suppresses the video on line N+1, so store N (not N+1).
      if (isSuppressionComment(text, "html")) suppressions.push(location.startLine);
    }
  }
  if ("childNodes" in node) {
    for (const child of node.childNodes) visit(child, out, suppressions, source);
  }
}

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function attribute(element: Element, name: string): AttrValue {
  const found = element.attrs.find((attr) => attr.name === name);
  return found === undefined ? { kind: "absent" } : { kind: "literal", value: found.value };
}

function trackFacts(element: Element): TrackFacts {
  return { kind: attribute(element, "kind"), spread: false };
}

function videoFacts(element: Element): VideoFacts {
  const location = element.sourceCodeLocation;
  const tracks = element.childNodes
    .filter(isElement)
    .filter((child) => child.tagName === "track")
    .map(trackFacts);
  return {
    line: location?.startLine ?? 1,
    column: location?.startCol ?? 1,
    dataUsherAlt: attribute(element, "data-usher-alt"),
    ariaDescribedBy: attribute(element, "aria-describedby"),
    spread: false,
    tracks,
  };
}
