"use client";

import { useMemo } from "react";
import { schedule } from "@ghost-narrator/core";
import type { Result, Schedule, SchedulerInput } from "@ghost-narrator/core";

/**
 * The schedule the browser shows while a describer edits (REQ-STU-003). It is the same core
 * function the server runs. The server result is the one that is saved.
 */
export function scheduleForClient(input: SchedulerInput): Result<Schedule> {
  return schedule(input);
}

export function useSchedule(input: SchedulerInput | null): Result<Schedule> | null {
  return useMemo(() => (input ? scheduleForClient(input) : null), [input]);
}
