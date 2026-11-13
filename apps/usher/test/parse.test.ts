import { describe, expect, it } from "vitest";
import { parseHtml } from "../src/parse/html.ts";
import { parseJsx } from "../src/parse/jsx.ts";

// REQ-USH-001, REQ-USH-002, REQ-SEC-003, REQ-SEC-013, REQ-USH-008. AC-USH-5, AC-USH-10, AC-USH-12.

function videosOf(result: ReturnType<typeof parseHtml>) {
  if (!result.ok) throw new Error(`expected a parse, got: ${result.message}`);
  return result.videos;
}

describe("parseHtml", () => {
  it("finds a video and its descriptions track with 1-based positions", () => {
    const html = '<main>\n  <video src="a.mp4"><track kind="descriptions" src="a.vtt"></video>\n</main>';
    const [video] = videosOf(parseHtml(html));
    expect(video?.line).toBe(2);
    expect(video?.column).toBe(3);
    expect(video?.tracks).toEqual([{ kind: { kind: "literal", value: "descriptions" }, spread: false }]);
  });

  it("reports a missing data-usher-alt as absent and an empty one as a literal empty value", () => {
    const [absent, empty] = videosOf(
      parseHtml('<video src="a.mp4"></video><video data-usher-alt=""></video>'),
    );
    expect(absent?.dataUsherAlt).toEqual({ kind: "absent" });
    expect(empty?.dataUsherAlt).toEqual({ kind: "literal", value: "" });
  });

  it("reads a captions track as a track whose kind is not descriptions", () => {
    const [video] = videosOf(parseHtml('<video><track kind="captions" src="c.vtt"></video>'));
    expect(video?.tracks).toEqual([{ kind: { kind: "literal", value: "captions" }, spread: false }]);
  });

  it("finds videos inside template content", () => {
    const videos = videosOf(parseHtml("<template><video></video></template>"));
    expect(videos).toHaveLength(1);
  });

  it("treats the file as data: a script in the markup is not run", () => {
    const html = "<script>throw new Error('must not run')</script><video></video>";
    expect(videosOf(parseHtml(html))).toHaveLength(1);
  });
});

describe("parseJsx", () => {
  it("finds a self-closing video and a self-closing descriptions track in a TSX file", () => {
    const tsx = 'export const A = () => <video src="a.mp4"><track kind="descriptions" src="a.vtt" /></video>;';
    const result = parseJsx(tsx, "a.tsx");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.videos).toHaveLength(1);
    expect(result.videos[0]?.tracks[0]?.kind).toEqual({ kind: "literal", value: "descriptions" });
    expect(result.videos[0]?.line).toBe(1);
    expect(result.videos[0]?.column).toBe(24);
  });

  it("parses a .jsx file with a video that has no children", () => {
    const result = parseJsx('const a = <video src="a.mp4" />;\n', "a.jsx");
    expect(result.ok && result.videos.length).toBe(1);
    expect(result.ok && result.videos[0]?.tracks).toEqual([]);
  });

  it("reports a spread prop on the video or the track as spread, not as a guess", () => {
    const result = parseJsx(
      "const a = (p) => <video {...p}><track {...p} /></video>;",
      "a.tsx",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.videos[0]?.spread).toBe(true);
    expect(result.videos[0]?.tracks[0]?.spread).toBe(true);
  });

  it("reports a non-literal kind as dynamic", () => {
    const result = parseJsx(
      "const a = (k) => <video><track kind={k} /></video>;",
      "a.tsx",
    );
    expect(result.ok && result.videos[0]?.tracks[0]?.kind).toEqual({ kind: "dynamic" });
  });

  it("reads a string literal inside a JSX expression as a literal kind", () => {
    const result = parseJsx(
      "const a = () => <video><track kind={'descriptions'} /></video>;",
      "a.tsx",
    );
    expect(result.ok && result.videos[0]?.tracks[0]?.kind).toEqual({
      kind: "literal",
      value: "descriptions",
    });
  });

  it("finds a video nested inside another element", () => {
    const result = parseJsx(
      "const a = () => <section><div><video /></div></section>;",
      "a.tsx",
    );
    expect(result.ok && result.videos).toHaveLength(1);
  });

  it("returns a parse failure with a position for a file with syntax errors (AC-USH-12)", () => {
    const result = parseJsx("const a = () => <video>\n  <track\n", "broken.tsx");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.line).toBeGreaterThanOrEqual(1);
    expect(result.column).toBeGreaterThanOrEqual(1);
    expect(result.message.length).toBeGreaterThan(0);
  });
});
