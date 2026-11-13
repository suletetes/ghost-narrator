// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ListenMode } from "../components/listen/ListenMode";
import { nextCue, previousCue } from "../components/listen/listen-logic";
import type { PlayableCue } from "../components/player/player-logic";

afterEach(() => {
  cleanup();
});

function cue(id: string, start: number): PlayableCue {
  return {
    id,
    text: `Description ${id}.`,
    start,
    duration: 800,
    extended: false,
    audioUrl: `https://cdn.test/${id}.mp3`,
  };
}

const cues = [cue("b", 5000), cue("a", 1000), cue("c", 9000)];

describe("Listen mode cue navigation (REQ-STU-016)", () => {
  it("skips to the cue that starts soonest after the position", () => {
    expect(nextCue(cues, 1000)?.id).toBe("b");
    expect(nextCue(cues, 0)?.id).toBe("a");
  });

  it("skips to the cue that started most recently before the position", () => {
    expect(previousCue(cues, 6000)?.id).toBe("b");
    expect(previousCue(cues, 1000)).toBeNull();
  });

  it("returns null past the last cue or before the first", () => {
    expect(nextCue(cues, 9000)).toBeNull();
    expect(previousCue(cues, 0)).toBeNull();
  });
});

describe("Listen mode controls (AC-STU-7, AC-STU-8)", () => {
  it("offers play, pause, previous cue and next cue as buttons", () => {
    render(
      <ListenMode videoUrl="https://cdn.test/clip.mp4" cues={cues} missing={0} onFlag={() => {}} />,
    );
    for (const name of ["Play", "Pause", "Previous cue", "Next cue"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
  });

  it("passes the cue id to onFlag when a cue is flagged", () => {
    const onFlag = vi.fn();
    render(
      <ListenMode videoUrl="https://cdn.test/clip.mp4" cues={cues} missing={0} onFlag={onFlag} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Flag Description a." }));
    expect(onFlag).toHaveBeenCalledWith("a");
  });

  it("Pause stops the cue audio that is playing, not only the video", () => {
    const play = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockImplementation(() => Promise.resolve());
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    try {
      const { container } = render(
        <ListenMode
          videoUrl="https://cdn.test/clip.mp4"
          cues={cues}
          missing={0}
          onFlag={() => {}}
        />,
      );
      const video = container.querySelector("video") as HTMLVideoElement;
      fireEvent.timeUpdate(video, { target: { currentTime: 1.5 } });
      const audio = play.mock.contexts.find((el) => el !== video);
      expect((audio as HTMLMediaElement | undefined)?.src).toBe("https://cdn.test/a.mp3");
      fireEvent.click(screen.getByRole("button", { name: "Pause" }));
      expect(pause.mock.contexts).toContain(audio);
      expect(pause.mock.contexts).toContain(video);
    } finally {
      play.mockRestore();
      pause.mockRestore();
    }
  });

  it("says when no video is stored and offers no playback controls", () => {
    render(<ListenMode videoUrl={null} cues={cues} missing={0} onFlag={() => {}} />);
    expect(screen.getByText("No video is stored for this project yet.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  });

  it("names the cues whose audio is missing", () => {
    render(
      <ListenMode videoUrl="https://cdn.test/clip.mp4" cues={cues} missing={2} onFlag={() => {}} />,
    );
    expect(screen.getByRole("alert").textContent).toContain("2 cue(s)");
  });
});
