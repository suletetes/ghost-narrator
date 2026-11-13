import { normalizeCueText } from "@ghost-narrator/core";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

/**
 * Measurement hash for client code. It is SHA-256 in lowercase hex over the same input as the
 * Worker's `hashMeasurement` (worker/src/measure/hash.ts), so a hash made here matches one made on
 * the server. `@noble/hashes` runs in the browser and returns synchronously. `node:crypto` does not
 * run in the browser. Parity is tested in test/measure-hash.test.ts.
 */
export function measureHash(text: string, voiceId: string, speakingRate: number): string {
  const input = `v1|${voiceId}|${speakingRate.toFixed(3)}|${normalizeCueText(text)}`;
  return bytesToHex(sha256(utf8ToBytes(input)));
}
