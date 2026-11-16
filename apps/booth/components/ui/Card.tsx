import type { ReactNode } from "react";

export interface CardProps {
  title?: string;
  /** Heading level for the title. Defaults to 3. */
  level?: 2 | 3 | 4;
  children: ReactNode;
  /** Adds a hover lift and border change. Use only when the whole card is a link target. */
  interactive?: boolean;
}

export function Card({ title, level = 3, children, interactive }: CardProps) {
  const Heading = `h${level}` as "h2" | "h3" | "h4";
  return (
    <div className={interactive ? "gn-card gn-card--interactive" : "gn-card"}>
      {title ? <Heading className="gn-card__title">{title}</Heading> : null}
      {children}
    </div>
  );
}
