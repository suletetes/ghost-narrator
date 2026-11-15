export interface SkeletonProps {
  /** Width as a CSS length. Defaults to full width. */
  width?: string;
  height?: string;
  /** Accessible name. Defaults to "Loading". */
  label?: string;
}

/** A placeholder block. It is a status region so assistive technology hears the loading state. */
export function Skeleton({ width = "100%", height = "1rem", label = "Loading" }: SkeletonProps) {
  return (
    <span
      className="gn-skeleton"
      role="status"
      aria-label={label}
      style={{ width, height, display: "block" }}
    />
  );
}
