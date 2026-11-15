/**
 * Playback control for described audio (REQ-STU-014). It has no DOM code, so a fake media element can
 * test it. A normal cue plays over the video at its scheduled start. An extended cue pauses the
 * video, plays its audio, and resumes the video when the audio ends.
 */

export interface PlayableCue {
  id: string;
  text: string;
  /** Scheduled start in milliseconds from the start of the video. */
  start: number;
  /** Spoken length in milliseconds. */
  duration: number;
  /** An extended cue stops the video (REQ-STU-014). */
  extended: boolean;
  audioUrl: string;
}

export interface VideoLike {
  pause(): void;
  play(): Promise<void> | void;
}

export interface AudioLike {
  src: string;
  play(): Promise<void> | void;
  pause(): void;
}

/**
 * How far ahead of a start the player begins a standard cue, so the audio is ready on time. Extended
 * cues have no lead: the video pauses at their pause time.
 */
export const LOOK_AHEAD_MS = 250;

export class DescriptionPlayer {
  private started = new Set<string>();
  private playing: PlayableCue | null = null;
  /** True after the listener pauses. The end of an extended cue's audio then keeps the video paused. */
  private userPaused = false;

  constructor(
    private readonly cues: readonly PlayableCue[],
    private readonly video: VideoLike,
    private readonly audio: AudioLike,
  ) {}

  /** The listener's Pause: stops the video and the cue audio that is playing. */
  pause(): void {
    this.userPaused = true;
    this.video.pause();
    if (this.playing) this.audio.pause();
  }

  /**
   * The listener's Play. A playing cue resumes its audio, and a standard cue also resumes the video.
   * An extended cue keeps the video paused until its audio ends. Without a playing cue the video plays.
   */
  resume(): Promise<unknown> {
    this.userPaused = false;
    const cue = this.playing;
    if (cue) {
      Promise.resolve(this.audio.play()).catch(() => this.audioFailed(cue.id));
      if (cue.extended) return Promise.resolve();
    }
    return Promise.resolve(this.video.play());
  }

  /** Call on every time update with the video position in milliseconds. */
  tick(timeMs: number): void {
    for (const cue of this.cues) {
      if (this.started.has(cue.id)) continue;
      const lead = cue.extended ? 0 : LOOK_AHEAD_MS;
      if (timeMs + lead < cue.start) continue;
      this.started.add(cue.id);
      this.start(cue);
    }
  }

  /** Call when the audio of the playing cue ends. */
  audioEnded(): void {
    const cue = this.playing;
    this.playing = null;
    if (cue?.extended && !this.userPaused) void this.video.play();
  }

  /**
   * Call when the audio of a cue cannot play, for example after its link expires. An extended cue then
   * resumes the video, so the video does not stay paused. With `cueId`, a failure for an earlier cue is ignored.
   */
  audioFailed(cueId?: string): void {
    if (!this.playing || (cueId !== undefined && this.playing.id !== cueId)) return;
    this.audioEnded();
  }

  /**
   * Call after a seek. A cue that starts before the new position counts as passed, so a forward seek
   * does not play the cues it skipped. A cue that starts at or after the new position plays again.
   */
  seek(timeMs: number): void {
    for (const cue of this.cues) {
      if (cue.start < timeMs) this.started.add(cue.id);
      else this.started.delete(cue.id);
    }
    if (this.playing) {
      this.audio.pause();
      this.playing = null;
    }
  }

  private start(cue: PlayableCue): void {
    // A cue that starts on its own after a pause is not a user pause, so the flag is cleared here.
    this.userPaused = false;
    if (cue.extended) this.video.pause();
    this.audio.src = cue.audioUrl;
    this.playing = cue;
    Promise.resolve(this.audio.play()).catch(() => this.audioFailed(cue.id));
  }
}

/** The cue whose spoken span covers `timeMs`, for captions. */
export function captionAt(cues: readonly PlayableCue[], timeMs: number): PlayableCue | null {
  return cues.find((c) => timeMs >= c.start && timeMs < c.start + c.duration) ?? null;
}
