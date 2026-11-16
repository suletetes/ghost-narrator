"use client";

import { useState } from "react";

/**
 * A looping picture of the scheduler. A cue starts on top of speech, the scheduler moves it into
 * the gap, and it stays there. The text below says the same thing, so the picture is optional.
 * Motion can be paused (WCAG 2.2.2) and is off when the visitor prefers reduced motion.
 */
export function HeroTimeline() {
  const [paused, setPaused] = useState(false);
  return (
    <figure className="gn-hero-tl" data-paused={paused ? "true" : "false"}>
      <div className="gn-hero-tl__frame" aria-hidden="true">
        <div className="gn-hero-tl__lane">
          <span className="gn-hero-tl__label gn-mono">Speech</span>
          <span
            className="gn-hero-tl__block gn-hero-tl__block--speech"
            style={{ left: "4%", width: "24%" }}
          />
          <span
            className="gn-hero-tl__block gn-hero-tl__block--speech"
            style={{ left: "66%", width: "28%" }}
          />
        </div>
        <div className="gn-hero-tl__lane">
          <span className="gn-hero-tl__label gn-mono">Title card</span>
          <span
            className="gn-hero-tl__block gn-hero-tl__block--card"
            style={{ left: "30%", width: "12%" }}
          />
        </div>
        <div className="gn-hero-tl__lane">
          <span className="gn-hero-tl__label gn-mono">Description</span>
          <span className="gn-hero-tl__block gn-hero-tl__cue" />
        </div>
        <span className="gn-hero-tl__playhead" />
      </div>
      <figcaption className="gn-hero-tl__caption">
        <span>
          A description starts on top of speech. The scheduler moves it into the gap between speech
          and the title card, and keeps it there.
        </span>
        <button
          type="button"
          className="gn-button gn-button--sm"
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? "Play animation" : "Pause animation"}
        </button>
      </figcaption>
    </figure>
  );
}
