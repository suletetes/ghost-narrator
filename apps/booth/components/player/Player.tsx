"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { captionAt, DescriptionPlayer } from "./player-logic";
import type { PlayableCue } from "./player-logic";

/**
 * The Booth player for described video (REQ-EXP-007, decision D-004). It plays each cue at its
 * scheduled start, pauses the video for extended cues, and shows captions and a full transcript
 * (REQ-A11Y-009). The transcript is a list, so it can be read without the video. A parent that
 * needs the video element or the cue audio controls (Listen mode) passes `mediaRef` and `playerRef`.
 */
export function Player({
  videoUrl,
  cues,
  mediaRef,
  playerRef,
}: {
  videoUrl: string;
  cues: PlayableCue[];
  mediaRef?: RefObject<HTMLVideoElement | null>;
  playerRef?: RefObject<DescriptionPlayer | null>;
}) {
  const ownRef = useRef<HTMLVideoElement | null>(null);
  const video = mediaRef ?? ownRef;
  const [timeMs, setTimeMs] = useState(0);
  const controller = useMemo(() => {
    if (typeof Audio === "undefined") return null;
    const audio = new Audio();
    return { audio, cues };
  }, [cues]);
  const player = useRef<DescriptionPlayer | null>(null);
  useEffect(() => {
    const el = video.current;
    if (!el || !controller) return;
    const described = new DescriptionPlayer(cues, el, controller.audio);
    player.current = described;
    if (playerRef) playerRef.current = described;
    controller.audio.onended = () => described.audioEnded();
    controller.audio.onerror = () => described.audioFailed();
    return () => {
      // Drop the ref as well: a time update after unmount must not reach the old DescriptionPlayer.
      player.current = null;
      if (playerRef) playerRef.current = null;
      controller.audio.onended = null;
      controller.audio.onerror = null;
      controller.audio.pause();
      // Release the media resource so a removed player cannot keep streaming in the background.
      controller.audio.removeAttribute("src");
      controller.audio.load();
    };
  }, [cues, controller, playerRef]);

  const caption = captionAt(cues, timeMs);

  return (
    <div className="gn-stack">
      <video
        ref={video}
        src={videoUrl}
        controls
        data-usher-alt="#transcript-heading"
        onTimeUpdate={(e) => {
          const ms = Math.round(e.currentTarget.currentTime * 1000);
          setTimeMs(ms);
          player.current?.tick(ms);
        }}
        onSeeked={(e) => player.current?.seek(Math.round(e.currentTarget.currentTime * 1000))}
        style={{ width: "100%" }}
      ></video>
      <p className="gn-hint" aria-live="off" data-testid="caption">
        {caption ? caption.text : ""}
      </p>
      <section aria-labelledby="transcript-heading" className="gn-stack">
        <h2 id="transcript-heading" className="gn-headline" style={{ margin: 0 }}>
          Transcript of descriptions
        </h2>
        <ol>
          {cues.map((c) => (
            <li key={c.id}>
              {Math.round(c.start / 1000)} s: {c.text}
              {c.extended ? " (extended: the video pauses)" : ""}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
