import { LANE_LABELS, formatMs } from "./model";
import type { TimelineBlock } from "./model";

/**
 * The text equivalent of the timeline (REQ-A11Y-005). It holds the same blocks in the same order,
 * It is visually hidden unless `visible` is set ("Show as list" in S05), and is always in the
 * accessibility tree.
 */
export function TimelineList({
  blocks,
  visible = false,
}: {
  blocks: readonly TimelineBlock[];
  visible?: boolean;
}) {
  return (
    <ol className={visible ? "gn-tl-list" : "gn-visually-hidden"} aria-label="Timeline as text">
      {blocks.map((block) => (
        <li key={block.id}>
          {LANE_LABELS[block.lane]}: {block.label}, from {formatMs(block.start)} to{" "}
          {formatMs(block.end)}
        </li>
      ))}
    </ol>
  );
}
