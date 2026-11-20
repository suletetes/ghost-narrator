import { normalizeCueText } from "@ghost-narrator/core";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

/**
 * Measurement hash for client code. It is SHA-256 in lowercase hex over the same input as the
 * Worker's `hashMeasurement` (worker/src/measure/hash.ts), so a hash made here matches one made on
 * the server. `@noble/hashes` runs in the browser and returns synchronously. `node:crypto` does not
 * run in the browser. Parity is tested in test/measure-hash.test.ts.
 *
 * Deviation from FEAT-003 step 11, which asked the Booth to import `hashMeasurement`. The worker
 * copy imports `node:crypto`, so the browser keeps this copy and the parity test is the control.
 */
export function measureHash(text: string, voiceId: string, speakingRate: number): string {
  // Keep parity with the worker's `hashMeasurement`: hash the integer percent that Polly actually
  // renders (BUG-017), not a higher-resolution value that can collide with a different SSML rate.
  const ratePercent = Math.round(speakingRate * 100);
  const input = `v1|${voiceId}|${ratePercent}|${normalizeCueText(text)}`;
  return bytesToHex(sha256(utf8ToBytes(input)));
}
