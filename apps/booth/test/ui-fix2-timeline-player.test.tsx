// @vitest-environment jsdom
import { createRef } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TimelineBlock } from "../components/timeline/model";
import { Timeline } from "../components/timeline/Timeline";
import { Player } from "../components/player/Player";
import { DescriptionPlayer } from "../components/player/player-logic";
import type { PlayableCue } from "../components/player/player-logic";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const BLOCKS: TimelineBlock[] = [
  { id: "sp1", lane: "speech", start: 0, end: 2000, label: "Speech 1" },
  { id: "cue1", lane: "cues", start: 2500, end: 3300, label: "Cue 1, approved" },
];

describe("F09: Enter selects a timeline block once", () => {
  it("handles selection in the key handler and cancels the native button click", () => {
    const onSelect = vi.fn();
    render(
      <Timeline
        durationMs={6000}
        rate={{ numerator: 30, denominator: 1 }}
        blocks={BLOCKS}
        shotStarts={[0, 3000]}
        onSelect={onSelect}
      />,
    );

    const cue = screen.getByRole("button", { name: /Cue 1, approved/ });
    cue.focus();
    expect(fireEvent.keyDown(cue, { key: "Enter" })).toBe(false);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "cue1" }));

    // Enter on a non-block button in the same tree must not select a block.
    const showList = screen.getByRole("button", { name: "Show as list" });
    showList.focus();
    fireEvent.keyDown(showList, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

interface FakeAudioLike {
  src: string;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  pause: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  removeAttribute: ReturnType<typeof vi.fn>;
}

function installFakeAudio(): () => FakeAudioLike {
  let current: FakeAudioLike | null = null;
  class FakeAudio {
    src = "";
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    pause = vi.fn();
    load = vi.fn();
    removeAttribute = vi.fn((name: string) => {
      if (name === "src") this.src = "";
    });
    constructor() {
      current = this as unknown as FakeAudioLike;
    }
  }
  vi.stubGlobal("Audio", FakeAudio);
  return () => current as unknown as FakeAudioLike;
}

describe("F11: the player releases its DescriptionPlayer on unmount", () => {
  it("nulls the internal ref and pauses and releases the audio element", () => {
    const audio = installFakeAudio();
    const playerRef = createRef<DescriptionPlayer | null>();
    const cues: PlayableCue[] = [
      {
        id: "n1",
        text: "A door opens.",
        start: 1000,
        duration: 900,
        extended: false,
        audioUrl: "https://cdn.test/n1.mp3",
      },
    ];

    const { container, unmount } = render(
      <Player videoUrl="https://cdn.test/clip.mp4" cues={cues} playerRef={playerRef} />,
    );
    expect(playerRef.current).toBeInstanceOf(DescriptionPlayer);
    const video = container.querySelector("video") as HTMLVideoElement;
    const tick = vi.spyOn(DescriptionPlayer.prototype, "tick");

    unmount();

    expect(playerRef.current).toBeNull();
    const element = audio();
    expect(element.pause).toHaveBeenCalled();
    expect(element.load).toHaveBeenCalled();
    expect(element.src).toBe("");
    fireEvent.timeUpdate(video);
    expect(tick).not.toHaveBeenCalled();
  });
});
