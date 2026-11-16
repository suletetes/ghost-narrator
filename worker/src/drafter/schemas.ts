import { z } from "zod";

/**
 * Draft output from the model (design 3.2). `status` and `source` are not in the schema, so the
 * model cannot set them: the system fills them (REQ-DRF-005). The schema is strict: any extra key,
 * such as `status`, fails validation, and the drafter then retries once and returns E_VISION_INVALID
 * (REQ-DRF-006, REQ-SEC-014).
 */
export const draftedCueSchema = z
  .object({
    text: z
      .string()
      .min(1)
      .max(500)
      .refine((text) => text.trim().length > 0, "Text must not be blank."),
    confidence: z.number().min(0).max(1),
  })
  .strict();

export type DraftedCue = z.infer<typeof draftedCueSchema>;

/** OCR output. Empty text is valid: the card had no readable text (REQ-TIT-006). Strict, like the draft schema. */
export const ocrOutputSchema = z
  .object({
    text: z.string().max(500),
  })
  .strict();

export type OcrOutput = z.infer<typeof ocrOutputSchema>;
