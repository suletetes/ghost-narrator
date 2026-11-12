export const STAGES = [
  "Probe",
  "Shots",
  "Title cards",
  "Speech map",
  "Drafts",
  "Critic",
  "Measure",
  "Schedule",
] as const;

export type StageState = "done" | "running" | "waiting";

/** `current` is the 1-based running stage. Above the last stage, every stage is done. */
export function stageStates(current: number): { name: string; state: StageState }[] {
  return STAGES.map((name, i) => ({
    name,
    state: i + 1 < current ? "done" : i + 1 === current ? "running" : "waiting",
  }));
}

export function stageSummary(current: number): string {
  if (current > STAGES.length) return `All ${STAGES.length} stages finished.`;
  return `Stage ${current} of ${STAGES.length}, ${STAGES[current - 1]}, running.`;
}

/** Drafts start at stage 5 (Drafts). Before that the list is empty and says why. */
export function draftsVisible(current: number): boolean {
  return current >= 5;
}
