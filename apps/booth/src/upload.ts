/** Defaults shown on the New project screen. The server limits are Planned. */
export const UPLOAD_LIMITS = {
  maxBytes: 500 * 1024 * 1024,
  maxSeconds: 300,
  extensions: ["mp4", "webm", "mov"],
} as const;

export type UploadCheck = { ok: true; size: number } | { ok: false; reason: string; size: number };

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

/** Check name and size only. Length needs the analysis stage, so it is not claimed here. */
export function checkUpload(file: { name: string; size: number; type: string }): UploadCheck {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!(UPLOAD_LIMITS.extensions as readonly string[]).includes(ext)) {
    return { ok: false, size: file.size, reason: "Use an MP4, WebM or MOV file." };
  }
  if (file.size === 0) return { ok: false, size: file.size, reason: "The file is empty." };
  if (file.size > UPLOAD_LIMITS.maxBytes) {
    return {
      ok: false,
      size: file.size,
      reason: `The file is ${formatBytes(file.size)}. The limit is ${formatBytes(UPLOAD_LIMITS.maxBytes)}.`,
    };
  }
  return { ok: true, size: file.size };
}
