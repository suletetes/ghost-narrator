import type { Cue, Decision } from "@ghost-narrator/core";
import { KEY_PREFIX } from "./storage";
import type { KeyValueStore } from "./storage";
import type { StoredBundle } from "./fixture-bundle";
import { initialReview } from "./review";
import type { ReviewState } from "./review";

export const STUDIO_SESSION_KEY = `${KEY_PREFIX}session:studio`;
export const DEMO_SESSION_KEY = `${KEY_PREFIX}session:demo`;

const STATUSES = new Set(["draft", "approved", "rejected", "extended"]);

/** Serialize the review so Export and Audit read what the Studio did. Stays on this device. */
export function serializeSession(state: ReviewState): string {
  return JSON.stringify({ v: 1, cues: state.cues, decisions: state.decisions });
}

function isCue(value: unknown): value is Cue {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.id === "string" &&
    typeof c.text === "string" &&
    typeof c.anchor === "number" &&
    typeof c.duration === "number" &&
    typeof c.status === "string" &&
    STATUSES.has(c.status)
  );
}

function isDecision(value: unknown): value is Decision {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Record<string, unknown>;
  return (
    typeof d.id === "string" &&
    typeof d.cueId === "string" &&
    typeof d.action === "string" &&
    typeof d.at === "string" &&
    typeof d.from === "string" &&
    typeof d.to === "string"
  );
}

/**
 * Rebuild a review from stored text. Anything that does not match the bundle (unknown cue
 * ids, wrong count, bad shape) is discarded and the initial review is returned.
 */
export function parseSession(raw: string | null, bundle: StoredBundle): ReviewState {
  const fresh = initialReview(bundle);
  if (!raw) return fresh;
  try {
    const data = JSON.parse(raw) as { cues?: unknown; decisions?: unknown };
    if (!Array.isArray(data.cues) || !Array.isArray(data.decisions)) return fresh;
    if (!data.cues.every(isCue) || !data.decisions.every(isDecision)) return fresh;
    const ids = new Set(bundle.cues.map((c) => c.id));
    if (data.cues.length !== ids.size || !data.cues.every((c) => ids.has(c.id))) return fresh;
    if (!data.decisions.every((d) => ids.has(d.cueId))) return fresh;
    if (new Set(data.decisions.map((d) => d.id)).size !== data.decisions.length) return fresh;
    // A stored status must be backed by the decision log: the last decision for a cue must
    // end in that status, and a cue with no decisions must still have its bundle status.
    const original = new Map(bundle.cues.map((c) => [c.id, c.status]));
    for (const cue of data.cues) {
      const last = data.decisions.filter((d) => d.cueId === cue.id).at(-1);
      if (last ? last.to !== cue.status : cue.status !== original.get(cue.id)) return fresh;
    }
    return { bundle, cues: data.cues, decisions: data.decisions };
  } catch {
    return fresh;
  }
}

export function loadSession(store: KeyValueStore, key: string, bundle: StoredBundle): ReviewState {
  return parseSession(store.getItem(key), bundle);
}

export function saveSession(store: KeyValueStore, key: string, state: ReviewState): boolean {
  try {
    store.setItem(key, serializeSession(state));
    return true;
  } catch {
    return false;
  }
}
