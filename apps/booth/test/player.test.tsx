// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DescriptionPlayer, captionAt } from "../components/player/player-logic";
import type { AudioLike, PlayableCue, VideoLike } from "../components/player/player-logic";

/** Fake media elements. They record each call so the test can check the order of actions. */
function fakes(options: { rejectPlay?: boolean } = {}) {
  const calls: string[] = [];
  const video: VideoLike = {
    pause: () => calls.push("video.pause"),
    play: () => {
      calls.push("video.play");
    },
  };
  const audio: AudioLike & { played: string[] } = {
    src: "",
    played: [],
    play: () => {
      audio.played.push(audio.src);
      calls.push(`audio.play ${audio.src}`);
      return options.rejectPlay ? Promise.reject(new Error("link expired")) : undefined;
    },
    pause: () => calls.push("audio.pause"),
  };
  return { calls, video, audio };
}

const normal: PlayableCue = {
  id: "n1",
  text: "A door opens.",
  start: 2000,
  duration: 900,
  extended: false,
  audioUrl: "https://cdn.test/n1.mp3",
};
const extended: PlayableCue = {
  id: "e1",
  text: "The letter is read aloud.",
  start: 6000,
  duration: 2500,
  extended: true,
  audioUrl: "https://cdn.test/e1.mp3",
};

describe("DescriptionPlayer (REQ-STU-014)", () => {
  it("starts a normal cue at its scheduled start, 250 ms early, without pausing the video", () => {
    const f = fakes();
    const p = new DescriptionPlayer([normal], f.video, f.audio);
    p.tick(1000);
    expect(f.calls).toEqual([]);
    p.tick(1750);
    expect(f.calls).toEqual(["audio.play https://cdn.test/n1.mp3"]);
  });

  it("plays each cue once, even when time updates repeat", () => {
    const f = fakes();
    const p = new DescriptionPlayer([normal], f.video, f.audio);
    p.tick(2000);
    p.tick(2100);
    p.tick(2200);
    expect(f.audio.played).toEqual(["https://cdn.test/n1.mp3"]);
  });

  it("pauses the video for an extended cue, plays it, and resumes when the audio ends", () => {
    const f = fakes();
    const p = new DescriptionPlayer([extended], f.video, f.audio);
    p.tick(6000);
    expect(f.calls).toEqual(["video.pause", "audio.play https://cdn.test/e1.mp3"]);
    p.audioEnded();
    expect(f.calls.at(-1)).toBe("video.play");
  });

  it("resumes the video when the audio of an extended cue cannot play", async () => {
    const f = fakes({ rejectPlay: true });
    const p = new DescriptionPlayer([extended], f.video, f.audio);
    p.tick(6000);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(f.calls).toEqual(["video.pause", "audio.play https://cdn.test/e1.mp3", "video.play"]);
  });

  it("does not pause the video for an extended cue before its pause time", () => {
    const f = fakes();
    const p = new DescriptionPlayer([extended], f.video, f.audio);
    p.tick(5900);
    expect(f.calls).toEqual([]);
    p.tick(6000);
    expect(f.calls).toEqual(["video.pause", "audio.play https://cdn.test/e1.mp3"]);
  });

  it("does not resume the video when a normal cue's audio ends", () => {
    const f = fakes();
    const p = new DescriptionPlayer([normal], f.video, f.audio);
    p.tick(2000);
    const before = f.calls.length;
    p.audioEnded();
    expect(f.calls.length).toBe(before);
  });

  it("plays cues again after a seek back before their start", () => {
    const f = fakes();
    const p = new DescriptionPlayer([normal], f.video, f.audio);
    p.tick(2000);
    p.seek(1000);
    p.tick(2000);
    expect(f.audio.played).toHaveLength(2);
  });

  it("stops the playing audio on a seek", () => {
    const f = fakes();
    const p = new DescriptionPlayer([extended], f.video, f.audio);
    p.tick(6000);
    p.seek(0);
    expect(f.calls).toContain("audio.pause");
  });
});

describe("captions", () => {
  it("returns the cue whose spoken span covers the time", () => {
    expect(captionAt([normal, extended], 2500)?.id).toBe("n1");
    expect(captionAt([normal, extended], 2900)).toBeNull();
    expect(captionAt([normal, extended], 7000)?.id).toBe("e1");
  });
});
