"use client";

import { useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

export interface TabItem {
  id: string;
  label: string;
  panel: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  /** Accessible name for the tab list. */
  label: string;
  /** Called when the selected tab changes. */
  onChange?: (id: string) => void;
}

/**
 * Tabs with automatic activation (ARIA tabs pattern). Arrow keys move and select, Home and End
 * jump to the first and last tab. Only the selected tab is in the tab order.
 */
export function Tabs({ items, label, onChange }: TabsProps) {
  const base = useId();
  const [active, setActive] = useState(items[0]?.id ?? "");
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function select(id: string) {
    setActive(id);
    onChange?.(id);
    refs.current[id]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = items.length - 1;
    let next = -1;
    if (e.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next < 0) return;
    e.preventDefault();
    const target = items[next];
    if (target) select(target.id);
  }

  return (
    <div className="gn-tabs">
      <div role="tablist" aria-label={label} className="gn-tabs__list">
        {items.map((item, i) => (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${item.id}`}
            aria-selected={active === item.id}
            aria-controls={`${base}-panel-${item.id}`}
            tabIndex={active === item.id ? 0 : -1}
            className="gn-tabs__tab"
            onClick={() => select(item.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${base}-panel-${item.id}`}
          aria-labelledby={`${base}-tab-${item.id}`}
          hidden={active !== item.id}
          tabIndex={0}
          className="gn-tabs__panel"
        >
          {active === item.id ? item.panel : null}
        </div>
      ))}
    </div>
  );
}
