import { LANE_LABELS, formatMs } from "./model";
import type { TimelineBlock } from "./model";

/**
 * The text equivalent of the timeline (REQ-A11Y-005). It holds the same blocks in the same order,
 * and is visually hidden so screen readers and keyboard users get one list without a second view.
 */
export function TimelineList({ blocks }: { blocks: readonly TimelineBlock[] }) {
  return (
    <ol className="gn-visually-hidden" aria-label="Timeline as text">
      {blocks.map((block) => (
        <li key={block.id}>
          {LANE_LABELS[block.lane]}: {block.label}, from {formatMs(block.start)} to{" "}
          {formatMs(block.end)}
        </li>
      ))}
    </ol>
  );
}
