import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/**
 * Hand-written button over the `gn-button` classes in globals.css (ADR 0013, no Tailwind).
 * It defaults to `type="button"` so a button inside a form never submits by accident.
 */
export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  const classes = [
    "gn-button",
    `gn-button--${variant}`,
    size === "sm" ? "gn-button--sm" : "",
    className ?? "",
  ]
    .filter((c) => c !== "")
    .join(" ");
  return <button type={type} className={classes} {...rest} />;
}
