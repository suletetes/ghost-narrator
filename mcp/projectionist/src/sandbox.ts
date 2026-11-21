import { constants as fsConstants, createWriteStream } from "node:fs";
import { lstat, open, realpath, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { err, ok, type Result } from "@ghost-narrator/core";

/** True when `candidate` is `root` or a path below it. Both must be absolute and normalised. */
export function isInside(root: string, candidate: string): boolean {
  const prefix = root.endsWith(sep) ? root : root + sep;
  return candidate === root || candidate.startsWith(prefix);
}

/**
 * Resolves an input path to a real file inside `root` (REQ-MCP-002, REQ-SEC-009, AC-MCP-10).
 * The path is first checked as text, so an outside path reads nothing. Then `realpath` follows any
 * symbolic link, and the real path is checked again. The messages never repeat the path.
 */
export async function resolveInside(
  root: string,
  input: string,
  scratchDir?: string | undefined,
): Promise<Result<string>> {
  if (input.includes("\0")) return err("E_VALIDATION", "The path is not valid.");
  const lexical = resolve(root, input);
  if (!isInside(root, lexical)) {
    return err("E_VALIDATION", "The path is outside the working directory.");
  }
  let real: string;
  try {
    real = await realpath(lexical);
  } catch {
    return err("E_NOT_FOUND", "The file was not found.");
  }
  if (!isInside(root, real)) {
    return err("E_VALIDATION", "The path is outside the working directory.");
  }
  let info;
  try {
    info = await stat(real);
  } catch {
    return err("E_NOT_FOUND", "The file was not found.");
  }
  if (!info.isFile()) return err("E_VALIDATION", "The path is not a file.");

  // Re-resolve immediately before handing the path back: if the file was swapped for a symlink
  // pointing outside `root` between the first realpath and the stat above, this catches it.
  let final: string;
  try {
    final = await realpath(real);
  } catch {
    return err("E_NOT_FOUND", "The file was not found.");
  }
  if (!isInside(root, final)) {
    return err("E_VALIDATION", "The path is outside the working directory.");
  }

  // BUG-038: pin the validated file instead of returning a path string that can be swapped before
  // ffmpeg opens it. Open with O_NOFOLLOW so a symlink substituted after validation is not followed,
  // compare the opened descriptor's device/inode with the validated one, then copy through that
  // descriptor into the caller's private scratch directory. ffmpeg reads only the private copy,
  // which an untrusted writer cannot predict or replace.
  // `undefined` is the explicit opt-out used by direct/internal callers that do not pin. An empty
  // string can only come from a failed scratch creation, which guardCall now treats as fatal, so
  // refuse it here too instead of silently downgrading to an unpinned path (audit #4).
  if (scratchDir === undefined) return ok(final);
  if (scratchDir === "") {
    return err("E_INTERNAL", "The private working directory is unavailable.");
  }
  let identity;
  try {
    identity = await stat(final);
  } catch {
    return err("E_NOT_FOUND", "The file was not found.");
  }
  if (!identity.isFile()) return err("E_VALIDATION", "The path is not a file.");
  // O_NOFOLLOW is not defined on Windows. `O_NOFOLLOW ?? 0` silently degraded to an unpinned open
  // there (audit #3). Fail closed instead: when the flag is unavailable, refuse a symbolic link with
  // an explicit lstat immediately before *and* after the open, and keep the device/inode check in
  // both cases so a swapped file is never read even if the platform follows a link.
  const noFollow = fsConstants.O_NOFOLLOW;
  const flags = noFollow === undefined ? fsConstants.O_RDONLY : fsConstants.O_RDONLY | noFollow;
  const changed = err("E_VALIDATION", "The path changed while it was being checked.");
  if (noFollow === undefined) {
    let before;
    try {
      before = await lstat(final);
    } catch {
      return changed;
    }
    if (before.isSymbolicLink() || before.dev !== identity.dev || before.ino !== identity.ino) {
      return changed;
    }
  }
  let handle;
  try {
    handle = await open(final, flags);
  } catch {
    return changed;
  }
  try {
    const opened = await handle.stat();
    if (opened.dev !== identity.dev || opened.ino !== identity.ino) {
      return changed;
    }
    if (noFollow === undefined) {
      // Windows has no O_NOFOLLOW and no reliable way to bind a path to an inode for the whole read.
      // Re-check after opening: if the name became a link (or another file), refuse to copy it.
      let after;
      try {
        after = await lstat(final);
      } catch {
        return changed;
      }
      if (after.isSymbolicLink() || after.dev !== identity.dev || after.ino !== identity.ino) {
        return changed;
      }
    }
    const pinned = join(scratchDir, randomUUID());
    await pipeline(handle.createReadStream(), createWriteStream(pinned, { flags: "wx" }));
    return ok(pinned);
  } catch {
    return err("E_INTERNAL", "The validated file could not be pinned.");
  } finally {
    try {
      await handle.close();
    } catch {
      // The stream may already have closed it.
    }
  }
}
