import type { ButtonHTMLAttributes, AnchorHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Small second line under the label, for example "Sample clip, no sign-in". */
  sublabel?: string;
  /** Shows a busy state. The button stays focusable and reports aria-busy. */
  loading?: boolean;
  /** Draws a right arrow after the label. */
  arrow?: boolean;
  children?: ReactNode;
}

export type ButtonProps = Common & ButtonHTMLAttributes<HTMLButtonElement>;
export type LinkButtonProps = Common & AnchorHTMLAttributes<HTMLAnchorElement>;

function classesFor(
  variant: ButtonVariant,
  size: ButtonSize,
  sublabel: string | undefined,
  loading: boolean | undefined,
  className: string | undefined,
): string {
  return [
    "gn-button",
    `gn-button--${variant}`,
    size === "sm" ? "gn-button--sm" : size === "lg" ? "gn-button--lg" : "",
    sublabel ? "gn-button--stacked" : "",
    loading ? "gn-button--loading" : "",
    className ?? "",
  ]
    .filter((c) => c !== "")
    .join(" ");
}

function Arrow() {
  return (
    <svg className="gn-button__arrow" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function Inner({
  children,
  sublabel,
  arrow,
}: {
  children?: ReactNode;
  sublabel?: string | undefined;
  arrow?: boolean | undefined;
}) {
  return (
    <>
      <span className="gn-button__text">
        <span className="gn-button__label">{children}</span>
        {sublabel ? <span className="gn-button__sub">{sublabel}</span> : null}
      </span>
      {arrow ? <Arrow /> : null}
    </>
  );
}

/**
 * Hand-written button over the `gn-button` classes in globals.css (ADR 0013, no Tailwind).
 * It defaults to `type="button"` so a button inside a form never submits by accident.
 */
export function Button({
  variant = "secondary",
  size = "md",
  sublabel,
  loading,
  arrow,
  className,
  type = "button",
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={classesFor(variant, size, sublabel, loading, className)}
      aria-busy={loading ? true : undefined}
      disabled={disabled}
      {...rest}
    >
      <Inner sublabel={sublabel} arrow={arrow}>
        {children}
      </Inner>
    </button>
  );
}

/** A link that looks like a button. Use it for navigation. */
export function LinkButton({
  variant = "secondary",
  size = "md",
  sublabel,
  loading,
  arrow,
  className,
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <a className={classesFor(variant, size, sublabel, loading, className)} {...rest}>
      <Inner sublabel={sublabel} arrow={arrow}>
        {children}
      </Inner>
    </a>
  );
}
