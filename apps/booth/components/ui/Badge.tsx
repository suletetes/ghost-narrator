import type { ReactNode } from "react";

export type BadgeTone = "draft" | "approved" | "rejected" | "extended" | "unplaced" | "placed";

export interface BadgeProps {
  tone: BadgeTone;
  children: ReactNode;
}

/** A status label. The text carries the meaning, color only reinforces it. */
export function Badge({ tone, children }: BadgeProps) {
  return <span className={`gn-badge gn-badge--${tone}`}>{children}</span>;
}
