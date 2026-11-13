import { z } from "zod";

/**
 * Draft output from the model (design 3.2). `status` and `source` are not in the schema, so the
 * model cannot set them: the system fills them (REQ-DRF-005). Unknown keys are dropped.
 */
export const draftedCueSchema = z.object({
  text: z
    .string()
    .min(1)
    .max(500)
    .refine((text) => text.trim().length > 0, "Text must not be blank."),
  confidence: z.number().min(0).max(1),
});

export type DraftedCue = z.infer<typeof draftedCueSchema>;

/** OCR output. Empty text is valid: the card had no readable text (REQ-TIT-006). */
export const ocrOutputSchema = z.object({
  text: z.string().max(500),
});

export type OcrOutput = z.infer<typeof ocrOutputSchema>;
