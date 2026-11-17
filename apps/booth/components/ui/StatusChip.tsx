import type { ReactElement } from "react";

export type ChipStatus = "draft" | "approved" | "rejected" | "extended" | "unplaced" | "placed";

const LABEL: Record<ChipStatus, string> = {
  draft: "Draft",
  approved: "Approved",
  rejected: "Rejected",
  extended: "Extended",
  unplaced: "Unplaced",
  placed: "Placed",
};

/** Status icons from the Stitch sprite (S05). Each one is decorative: the text carries the meaning. */
const ICON: Record<ChipStatus, ReactElement> = {
  draft: <circle cx="12" cy="12" r="8" strokeDasharray="3 3" />,
  approved: <path d="M5 12.5l4.5 4.5L19 7" />,
  placed: <path d="M5 12.5l4.5 4.5L19 7" />,
  rejected: <path d="M6 6l12 12M18 6L6 18" />,
  extended: <path d="M8 5v14M16 5v14" />,
  unplaced: (
    <>
      <path d="M12 3.5L22 20H2z" />
      <path d="M12 10v5M12 17.5v.5" />
    </>
  ),
};

/** A status chip with an icon and a text label (REQ-A11Y-003). */
export function StatusChip({ status, label }: { status: ChipStatus; label?: string }) {
  return (
    <span className={`gn-badge gn-badge--${status}`}>
      <svg
        className="gn-chip-icon"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        {ICON[status]}
      </svg>
      {label ?? LABEL[status]}
    </span>
  );
}
