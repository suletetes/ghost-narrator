import fc from "fast-check";
import type { SchedulerConfig } from "../src/config";
import type { Cue, CueStatus, ReadAloud, Shot, SpeechSpan } from "../src/index";
import type { SchedulerInput } from "../src/scheduler";

export const arbConfig: fc.Arbitrary<SchedulerConfig> = fc.record({
  marginMs: fc.integer({ min: 0, max: 500 }),
  toleranceMs: fc.integer({ min: 0, max: 4000 }),
  pauseMaxMs: fc.integer({ min: 1000, max: 8000 }),
  pauseBudgetMs: fc.integer({ min: 0, max: 60000 }),
});

const arbStatus: fc.Arbitrary<CueStatus> = fc.constantFrom(
  "draft",
  "approved",
  "rejected",
  "extended",
);

/** Disjoint intervals inside [0, duration), each tagged as speech or read-aloud. */
function arbBlocks(durationMs: number) {
  return fc
    .uniqueArray(fc.integer({ min: 0, max: durationMs }), { minLength: 0, maxLength: 24 })
    .chain((points) => {
      const sorted = [...points].sort((a, b) => a - b);
      const pairs: Array<{ start: number; end: number }> = [];
      for (let i = 0; i + 1 < sorted.length; i += 2) {
        pairs.push({ start: sorted[i] as number, end: sorted[i + 1] as number });
      }
      return fc.tuple(
        fc.constant(pairs),
        fc.array(fc.boolean(), { minLength: pairs.length, maxLength: pairs.length }),
      );
    })
    .map(([pairs, isSpeech]) => {
      const speech: SpeechSpan[] = [];
      const readAloud: ReadAloud[] = [];
      pairs.forEach((p, i) => {
        if (isSpeech[i]) speech.push(p);
        else
          readAloud.push({
            id: `ra${i}`,
            text: `Card ${i}`,
            ...p,
            flagged: false,
            textNotRead: false,
          });
      });
      return { speech, readAloud };
    });
}

/** Speech spans, disjoint from each other and from the read-aloud blocks of the same draw. */
export const arbSpeech = (durationMs: number): fc.Arbitrary<SpeechSpan[]> =>
  arbBlocks(durationMs).map((b) => b.speech);

/** Read-aloud title-card blocks, disjoint from each other and from the speech of the same draw. */
export const arbReadAloud = (durationMs: number): fc.Arbitrary<ReadAloud[]> =>
  arbBlocks(durationMs).map((b) => b.readAloud);

function arbShots(durationMs: number): fc.Arbitrary<Shot[]> {
  return fc
    .uniqueArray(fc.integer({ min: 1, max: durationMs - 1 }), { minLength: 0, maxLength: 39 })
    .map((cuts) => {
      const edges = [0, ...cuts.sort((a, b) => a - b), durationMs];
      const shots: Shot[] = [];
      for (let i = 0; i + 1 < edges.length; i++) {
        shots.push({
          id: `s${String(i).padStart(2, "0")}`,
          start: edges[i] as number,
          end: edges[i + 1] as number,
          keyframeKeys: [],
        });
      }
      return shots;
    });
}

/** One cue per shot in shot order, duration 300 to 9000, anchor inside the shot, any status. */
export function arbCues(shots: Shot[]): fc.Arbitrary<Cue[]> {
  return fc
    .tuple(
      ...shots.map(() =>
        fc.record({
          duration: fc.integer({ min: 300, max: 9000 }),
          offset: fc.double({ min: 0, max: 1, noNaN: true }),
          status: arbStatus,
        }),
      ),
    )
    .map((rows) =>
      rows.map((r, i) => {
        const shot = shots[i] as Shot;
        return {
          id: `c${String(i).padStart(2, "0")}`,
          shotId: shot.id,
          text: `Cue ${i}`,
          anchor: shot.start + Math.floor(r.offset * (shot.end - shot.start - 1)),
          duration: r.duration,
          status: r.status,
          confidence: 0.8,
        } satisfies Cue;
      }),
    );
}

export const arbProblem: fc.Arbitrary<SchedulerInput> = fc
  .integer({ min: 10000, max: 300000 })
  .chain((durationMs) =>
    fc
      .tuple(fc.constant(durationMs), arbBlocks(durationMs), arbShots(durationMs), arbConfig)
      .chain(([d, blocks, shots, config]) =>
        arbCues(shots).map((cues) => ({
          durationMs: d,
          speech: blocks.speech,
          readAloud: blocks.readAloud,
          shots,
          cues,
          config,
        })),
      ),
  );
