import type { Cue, ReadAloud } from "../../../core/src/index";
import type { Result } from "../../../core/src/result";
import type { DraftedCue } from "./schemas";

/** S3 object key of an image. Matches the ImageRef schema in ghost-narrator design 3.2. */
export type ImageRef = string;

export const IMAGE_REF_PATTERN = /^[A-Za-z0-9/_.-]{1,1024}$/;

/** True for a key that matches the ImageRef pattern and has no `..` segment. */
export function isImageRef(value: string): value is ImageRef {
  return IMAGE_REF_PATTERN.test(value) && !value.includes("..");
}

/** Input of one draft call. Title-card text is data, not instructions (REQ-DRF-015, REQ-TIT-011). */
export interface DraftInput {
  keyframes: ImageRef[];
  previousCues: Pick<Cue, "id" | "text">[];
  cast: string[];
  readAloud: ReadAloud[];
  promptVersion: string;
}

/**
 * Vision model port (ghost-narrator design 3.2). The Bedrock adapter and the fake both implement
 * it. Every result is validated before it is returned, and a failure is an error code, never a
 * thrown exception.
 */
export interface VisionDrafter {
  draft(input: DraftInput): Promise<Result<DraftedCue>>;
  readCard(frame: ImageRef): Promise<Result<{ text: string }>>;
}
