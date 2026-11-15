import { parse, type DefaultTreeAdapterMap } from "parse5";
import type { AttrValue, ParseResult, TrackFacts, VideoFacts } from "../types.ts";

type Node = DefaultTreeAdapterMap["node"];
type Element = DefaultTreeAdapterMap["element"];

/**
 * Finds every `<video>` element in an HTML document with parse5, using source locations. The parser
 * does not run any script in the file. parse5 recovers from markup errors, so every HTML file yields
 * a result.
 */
export function parseHtml(source: string): ParseResult {
  const document = parse(source, { sourceCodeLocationInfo: true });
  const videos: VideoFacts[] = [];
  visit(document, videos);
  return { ok: true, videos };
}

function visit(node: Node, out: VideoFacts[]): void {
  if ("tagName" in node) {
    if (node.tagName === "video") out.push(videoFacts(node));
    if (node.tagName === "template" && "content" in node) {
      for (const child of node.content.childNodes) visit(child, out);
    }
  }
  if ("childNodes" in node) {
    for (const child of node.childNodes) visit(child, out);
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
