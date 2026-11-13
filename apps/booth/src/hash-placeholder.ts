/**
 * Prototype copy of the placeholder measurement hash that core used to export. The prototype
 * (review, fixture bundle and demo studio) keeps it until BS-T17 switches to hashMeasurement.
 * Not a cryptographic hash. It only has to differ when the text, voice or rate differ.
 */
export function measureHash(text: string, voiceId: string, speakingRate: number): string {
  const input = [text, voiceId, String(speakingRate)].map((f) => `${f.length}:${f}`).join("|");
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}
