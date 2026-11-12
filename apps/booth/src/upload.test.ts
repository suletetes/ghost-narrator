import { describe, expect, it } from "vitest";
import { checkUpload, formatBytes, UPLOAD_LIMITS } from "./upload";

describe("checkUpload", () => {
  it("accepts a small mp4", () => {
    expect(checkUpload({ name: "a.MP4", size: 10, type: "video/mp4" }).ok).toBe(true);
  });
  it("refuses other formats, empty and oversized files with a reason", () => {
    expect(checkUpload({ name: "a.avi", size: 10, type: "" })).toMatchObject({ ok: false });
    expect(checkUpload({ name: "a", size: 10, type: "" }).ok).toBe(false);
    expect(checkUpload({ name: "a.webm", size: 0, type: "" }).ok).toBe(false);
    const big = checkUpload({ name: "a.mov", size: UPLOAD_LIMITS.maxBytes + 1, type: "" });
    expect(big.ok).toBe(false);
    expect(!big.ok && big.reason).toMatch(/limit is 500.0 MB/);
  });
  it("formats sizes", () => {
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatBytes(12)).toBe("12 B");
  });
});
