"use client";

import { useId, useState } from "react";
import type { ReactNode } from "react";

export interface AccordionItem {
  id: string;
  title: string;
  content: ReactNode;
}

export interface AccordionProps {
  items: AccordionItem[];
  /** Allow more than one open item. Defaults to true. */
  multiple?: boolean;
  /** Heading level for item titles. Defaults to 3. */
  level?: 2 | 3 | 4;
}

/** Disclosure list. Each header is a real button with aria-expanded and aria-controls. */
export function Accordion({ items, multiple = true, level = 3 }: AccordionProps) {
  const base = useId();
  const [open, setOpen] = useState<string[]>([]);
  const Heading = `h${level}` as "h2" | "h3" | "h4";

  function toggle(id: string) {
    setOpen((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : multiple ? [...cur, id] : [id],
    );
  }

  return (
    <div className="gn-accordion">
      {items.map((item) => {
        const isOpen = open.includes(item.id);
        return (
          <div key={item.id} className="gn-accordion__item">
            <Heading className="gn-accordion__heading">
              <button
                type="button"
                className="gn-accordion__button"
                aria-expanded={isOpen}
                aria-controls={`${base}-${item.id}`}
                onClick={() => toggle(item.id)}
              >
                <span>{item.title}</span>
                <svg
                  className="gn-accordion__chevron"
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                >
                  <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </button>
            </Heading>
            <div
              id={`${base}-${item.id}`}
              role="region"
              aria-label={item.title}
              hidden={!isOpen}
              className="gn-accordion__panel"
            >
              {item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
}
