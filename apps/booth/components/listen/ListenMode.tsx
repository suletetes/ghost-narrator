"use client";

import { useRef } from "react";
import { announceAlert } from "../../src/announce";
import { Player } from "../player/Player";
import type { DescriptionPlayer, PlayableCue } from "../player/player-logic";
import { Button } from "../ui/Button";
import { nextCue, previousCue } from "./listen-logic";

/**
 * Listen mode: the described video with captions and a transcript (REQ-STU-015, REQ-A11Y-009), and
 * keyboard controls for play, pause and skip to the previous or next cue (REQ-STU-016). A cue can be
 * flagged for review. The flag writes an audit record and leaves the cue status unchanged (REQ-STU-011,
 * REQ-STU-017).
 */
export function ListenMode({
  videoUrl,
  cues,
  missing,
  onFlag,
}: {
  videoUrl: string | null;
  cues: PlayableCue[];
  /** How many approved or extended cues have no audio in storage, so they are not played. */
  missing: number;
  onFlag: (cueId: string) => void;
}) {
  const media = useRef<HTMLVideoElement | null>(null);
  const described = useRef<DescriptionPlayer | null>(null);

  /** Play and Pause act on the cue audio too, so narration stops and starts with the video. */
  function play() {
    const attempt = described.current ? described.current.resume() : media.current?.play();
    Promise.resolve(attempt).catch(() =>
      announceAlert("The video could not start. Use the video controls."),
    );
  }

  function pause() {
    if (described.current) described.current.pause();
    else media.current?.pause();
  }

  function skipTo(cue: PlayableCue | null) {
    if (media.current && cue) media.current.currentTime = cue.start / 1000;
  }

  function positionMs(): number {
    return Math.round((media.current?.currentTime ?? 0) * 1000);
  }

  return (
    <>
      {missing > 0 && (
        <p role="alert">Audio is not in storage for {missing} cue(s), so they are skipped.</p>
      )}
      {videoUrl ? (
        <>
          <div className="gn-row" role="group" aria-label="Listen mode controls">
            <Button onClick={play}>Play</Button>
            <Button onClick={pause}>Pause</Button>
            <Button onClick={() => skipTo(previousCue(cues, positionMs()))}>Previous cue</Button>
            <Button onClick={() => skipTo(nextCue(cues, positionMs()))}>Next cue</Button>
          </div>
          <Player videoUrl={videoUrl} cues={cues} mediaRef={media} playerRef={described} />
        </>
      ) : (
        <p>No video is stored for this project yet.</p>
      )}
      <h3 className="gn-subtitle">Flag a cue for review</h3>
      <ul>
        {cues.map((c) => (
          <li key={c.id}>
            <Button size="sm" onClick={() => onFlag(c.id)}>
              Flag {c.text}
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
