import { z } from "zod";
import { CAST_MAX_NAMES, MAX_UPLOAD_BYTES, UPLOAD_CONTENT_TYPES } from "./projects";

/** Body of `POST /api/projects` (booth design 6.2: 4 KB, title 1 to 120 characters). */
export const createProjectSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    cast: z.array(z.string().max(200)).max(CAST_MAX_NAMES).optional(),
  })
  .strict();

/** Body of `POST /api/projects/[id]/upload-url` (booth design 6.2: 1 KB). */
export const uploadUrlSchema = z
  .object({
    contentType: z.enum(UPLOAD_CONTENT_TYPES),
    sizeBytes: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
  })
  .strict();

/** Body of `POST analyze` (booth design 6.2: 8 KB, shotIds at most 500 entries of 64 characters). */
export const analyzeSchema = z
  .object({
    retry: z.boolean().optional(),
    shotIds: z.array(z.string().min(1).max(64)).max(500).optional(),
    cardIds: z.array(z.string().min(1).max(64)).max(500).optional(),
  })
  .strict();

export const ANALYZE_MAX_BYTES = 8 * 1024;

export const CREATE_PROJECT_MAX_BYTES = 4 * 1024;
export const UPLOAD_URL_MAX_BYTES = 1024;

/** Body of the transition route (booth design 6.1 and 6.2: 4 KB). Unknown fields, including `actor`, are refused. */
export const transitionSchema = z
  .object({
    action: z.enum(["approve", "reject", "edit", "extend", "restore"]),
    version: z.number().int().min(0),
    idempotencyKey: z.string().min(1).max(64),
    text: z.string().min(1).max(500).optional(),
    note: z.string().max(280).optional(),
    currentMeasureHash: z.string().max(128).optional(),
  })
  .strict();

/** Body of `PATCH /api/projects/[id]` (booth design 6.2: 4 KB). At least one field is required. */
export const patchProjectSchema = z
  .object({
    voiceId: z.string().min(1).max(64).optional(),
    speakingRate: z.number().min(0.5).max(2).optional(),
    cast: z.array(z.string().max(200)).max(CAST_MAX_NAMES).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one setting is required." });

/** Body of `POST schedule`: `{}` only (booth design 6.2). */
export const scheduleSchema = z.object({}).strict();

/**
 * Body of `PATCH speech` (booth design 6.2: 16 KB, at most 500 spans, integer milliseconds). A span
 * with an id is an existing span. A span without one is new.
 */
export const speechSchema = z
  .object({
    version: z.number().int().min(0),
    spans: z
      .array(
        z
          .object({
            id: z.string().min(1).max(64).optional(),
            start: z.number().int().min(0),
            end: z.number().int().min(0),
          })
          .strict()
          .refine((s) => s.end > s.start, { message: "end must be after start" }),
      )
      .max(500),
  })
  .strict();

/**
 * Body of `POST export` (booth design 6.2: 1 KB). `idempotencyKey` is optional: a retry with the same
 * key returns the first result instead of writing the objects again (F13).
 */
export const exportSchema = z
  .object({
    includeMix: z.boolean(),
    idempotencyKey: z.string().min(1).max(64).optional(),
  })
  .strict();

/** Body of `POST flag` (booth design 6.2: 1 KB). */
export const flagSchema = z.object({ idempotencyKey: z.string().min(1).max(64) }).strict();
