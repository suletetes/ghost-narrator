import type { Decision, Project } from "@ghost-narrator/core";
import type { StageRecord } from "@ghost-narrator/worker";
import {
  DuplicateDecisionError,
  IdempotencyConflictError,
  VersionConflictError,
  compareDecisions,
  generationCounterKeys,
} from "./types";
import type {
  BoothRepository,
  CueWrite,
  GenerationScopes,
  IdempotencyRecord,
  RunRecord,
  SessionRecord,
  FlagRecord,
  StoredCue,
  Timeline,
  TransitionCommit,
} from "./types";

/**
 * In-memory repository for tests and the demo bundle. Values are copied on the way in and out, so a
 * caller that changes an object it read does not change the store.
 */
export class MemoryRepository implements BoothRepository {
  private readonly projects = new Map<string, Project>();
  private readonly cues = new Map<string, Map<string, StoredCue>>();
  private readonly counters = new Map<string, number>();
  private readonly timelines = new Map<string, Timeline>();
  private readonly flags = new Map<string, FlagRecord[]>();
  private readonly idempotency = new Map<string, IdempotencyRecord>();
  private readonly decisions = new Map<string, Decision[]>();
  private readonly decisionIds = new Set<string>();
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly runs = new Map<string, RunRecord>();
  private readonly stages = new Map<string, Map<string, StageRecord>>();

  async putProject(project: Project): Promise<void> {
    this.projects.set(project.id, structuredClone(project));
  }

  async writeProject(project: Project, seen: Project): Promise<void> {
    const stored = this.projects.get(project.id);
    if (!stored || JSON.stringify(stored) !== JSON.stringify(seen)) {
      throw new VersionConflictError();
    }
    this.projects.set(project.id, structuredClone(project));
  }

  async getProject(id: string): Promise<Project | null> {
    const found = this.projects.get(id);
    return found ? structuredClone(found) : null;
  }

  async listProjects(): Promise<Project[]> {
    return [...this.projects.values()].map((p) => structuredClone(p));
  }

  async deleteProject(id: string): Promise<void> {
    this.projects.delete(id);
    this.cues.delete(id);
    for (const d of this.decisions.get(id) ?? []) this.decisionIds.delete(d.id);
    this.decisions.delete(id);
    this.runs.delete(id);
    this.stages.delete(id);
    this.timelines.delete(id);
    this.flags.delete(id);
    // Scopes carry an explicit project marker so dev/test memory mode matches DynamoDB's
    // eventual TTL cleanup instead of keeping replayable responses for a deleted project (BUG-014).
    const marker = `|p:${id}|`;
    for (const scope of [...this.idempotency.keys()]) {
      if (scope.includes(marker)) this.idempotency.delete(scope);
    }
  }

  async putCue(projectId: string, cue: StoredCue): Promise<void> {
    let byId = this.cues.get(projectId);
    if (!byId) {
      byId = new Map<string, StoredCue>();
      this.cues.set(projectId, byId);
    }
    byId.set(cue.id, structuredClone(cue));
  }

  async writeCues(projectId: string, writes: CueWrite[]): Promise<void> {
    let byId = this.cues.get(projectId);
    if (!byId) {
      byId = new Map<string, StoredCue>();
      this.cues.set(projectId, byId);
    }
    for (const w of writes) {
      if (byId.get(w.cue.id)?.version !== w.expectedVersion) throw new VersionConflictError();
    }
    for (const w of writes) byId.set(w.cue.id, structuredClone(w.cue));
  }

  async commitTransition(projectId: string, commit: TransitionCommit): Promise<void> {
    const byId = this.cues.get(projectId) ?? new Map<string, StoredCue>();
    for (const w of commit.cues) {
      if (byId.get(w.cue.id)?.version !== w.expectedVersion) throw new VersionConflictError();
    }
    for (const d of commit.decisions) {
      if (this.decisionIds.has(d.id)) throw new DuplicateDecisionError(d.id);
    }
    const idempotency = this.idempotency.get(commit.idempotency.scope);
    if (idempotency !== undefined && idempotency.pending !== true) {
      throw new IdempotencyConflictError(commit.idempotency.scope);
    }
    // Every check passed, so nothing below can fail part way.
    this.cues.set(projectId, byId);
    for (const w of commit.cues) byId.set(w.cue.id, structuredClone(w.cue));
    for (const d of commit.decisions) await this.appendDecision(projectId, d);
    for (const f of commit.flags) await this.appendFlag(projectId, f);
    this.idempotency.set(commit.idempotency.scope, structuredClone(commit.idempotency.record));
  }

  async listCues(projectId: string): Promise<StoredCue[]> {
    return [...(this.cues.get(projectId)?.values() ?? [])].map((c) => structuredClone(c));
  }

  async appendDecision(projectId: string, decision: Decision): Promise<void> {
    if (this.decisionIds.has(decision.id)) throw new DuplicateDecisionError(decision.id);
    this.decisionIds.add(decision.id);
    const list = this.decisions.get(projectId) ?? [];
    list.push(structuredClone(decision));
    this.decisions.set(projectId, list);
  }

  async listDecisions(projectId: string): Promise<Decision[]> {
    return [...(this.decisions.get(projectId) ?? [])]
      .sort(compareDecisions)
      .map((d) => structuredClone(d));
  }

  async getSession(idHash: string): Promise<SessionRecord | null> {
    const found = this.sessions.get(idHash);
    return found ? { ...found } : null;
  }

  async putSession(record: SessionRecord): Promise<void> {
    this.sessions.set(record.idHash, { ...record });
  }

  async rotateSessionToken(
    oldKey: string,
    oldRecord: SessionRecord,
    newRecord: SessionRecord,
    expiredRecord: SessionRecord,
  ): Promise<boolean> {
    const stored = this.sessions.get(oldKey);
    if (!stored || JSON.stringify(stored) !== JSON.stringify(oldRecord)) return false;
    if (this.sessions.has(newRecord.idHash)) return false;
    // Checks first, then the two writes: nothing between them can fail, so the swap is atomic here.
    this.sessions.set(newRecord.idHash, { ...newRecord });
    this.sessions.set(oldKey, { ...expiredRecord });
    return true;
  }

  async getRun(projectId: string): Promise<RunRecord | null> {
    const found = this.runs.get(projectId);
    return found ? { ...found } : null;
  }

  async putRun(projectId: string, run: RunRecord): Promise<void> {
    this.runs.set(projectId, { ...run });
  }

  async putRunIfUnchanged(
    projectId: string,
    run: RunRecord,
    expected: RunRecord,
  ): Promise<boolean> {
    const stored = this.runs.get(projectId);
    if (!stored || JSON.stringify(stored) !== JSON.stringify(expected)) return false;
    this.runs.set(projectId, { ...run });
    return true;
  }

  async claimRun(projectId: string, run: RunRecord): Promise<boolean> {
    if (this.runs.get(projectId)?.active) return false;
    this.runs.set(projectId, { ...run });
    return true;
  }

  async getStages(projectId: string): Promise<StageRecord[]> {
    return [...(this.stages.get(projectId)?.values() ?? [])].map((s) => structuredClone(s));
  }

  async putStage(record: StageRecord): Promise<void> {
    let byName = this.stages.get(record.projectId);
    if (!byName) {
      byName = new Map<string, StageRecord>();
      this.stages.set(record.projectId, byName);
    }
    byName.set(record.stage, structuredClone(record));
  }

  async putStageIfUnchanged(record: StageRecord, expected: StageRecord): Promise<boolean> {
    const byName = this.stages.get(record.projectId);
    const stored = byName?.get(record.stage);
    if (!stored || JSON.stringify(stored) !== JSON.stringify(expected)) return false;
    byName?.set(record.stage, structuredClone(record));
    return true;
  }

  async claimGenerationSlot(
    utcDay: string,
    cap: number,
    scopes: GenerationScopes = {},
  ): Promise<boolean> {
    const counters: Array<{ key: string; limit: number }> = [{ key: `CAP#${utcDay}`, limit: cap }];
    if (scopes.sessionId !== undefined && scopes.sessionCap !== undefined) {
      counters.push({
        key: `CAP#${utcDay}#session#${scopes.sessionId}`,
        limit: scopes.sessionCap,
      });
    }
    if (scopes.address !== undefined && scopes.addressCap !== undefined) {
      counters.push({ key: `CAP#${utcDay}#addr#${scopes.address}`, limit: scopes.addressCap });
    }
    if (counters.length === 1) return this.claimCounter(`CAP#${utcDay}`, cap);
    // No await between the checks and the writes, so a concurrent JS call cannot interleave (BUG-012).
    for (const { key, limit } of counters) {
      const taken = this.counters.get(key) ?? 0;
      if (limit <= 0 || taken >= limit) return false;
    }
    for (const { key } of counters) this.counters.set(key, (this.counters.get(key) ?? 0) + 1);
    return true;
  }

  async refundGenerationSlot(utcDay: string, scopes: GenerationScopes = {}): Promise<void> {
    for (const key of generationCounterKeys(utcDay, scopes)) {
      const taken = this.counters.get(key) ?? 0;
      if (taken > 0) this.counters.set(key, taken - 1);
    }
  }

  async claimCounter(key: string, limit: number): Promise<boolean> {
    const taken = this.counters.get(key) ?? 0;
    if (limit <= 0 || taken >= limit) return false;
    this.counters.set(key, taken + 1);
    return true;
  }

  async appendFlag(projectId: string, flag: FlagRecord): Promise<void> {
    this.flags.set(projectId, [...(this.flags.get(projectId) ?? []), structuredClone(flag)]);
  }

  async listFlags(projectId: string): Promise<FlagRecord[]> {
    return (this.flags.get(projectId) ?? []).map((f) => structuredClone(f));
  }

  async getTimeline(projectId: string): Promise<Timeline | null> {
    const found = this.timelines.get(projectId);
    return found ? structuredClone(found) : null;
  }

  async putTimeline(projectId: string, timeline: Timeline): Promise<void> {
    this.timelines.set(projectId, structuredClone(timeline));
  }

  async writeTimeline(
    projectId: string,
    timeline: Timeline,
    expectedVersion: number,
  ): Promise<void> {
    if ((this.timelines.get(projectId)?.version ?? 0) !== expectedVersion) {
      throw new VersionConflictError();
    }
    this.timelines.set(projectId, structuredClone(timeline));
  }

  async getIdempotency(scope: string): Promise<IdempotencyRecord | null> {
    const found = this.idempotency.get(scope);
    return found ? structuredClone(found) : null;
  }

  async putIdempotency(scope: string, record: IdempotencyRecord): Promise<void> {
    this.idempotency.set(scope, structuredClone(record));
  }

  async claimIdempotency(
    scope: string,
    record: IdempotencyRecord,
  ): Promise<IdempotencyRecord | null> {
    // No await between the read and the write, so two concurrent callers cannot both claim the scope.
    const stored = this.idempotency.get(scope);
    if (stored !== undefined) return structuredClone(stored);
    this.idempotency.set(scope, structuredClone(record));
    return null;
  }

  async takeoverIdempotency(
    scope: string,
    expected: IdempotencyRecord,
    record: IdempotencyRecord,
  ): Promise<boolean> {
    // No await between the read and the write, so two takers that read the same expired record
    // cannot both replace it (audit finding 2).
    const stored = this.idempotency.get(scope);
    if (
      stored === undefined ||
      stored.expiresAt !== expected.expiresAt ||
      stored.pending !== expected.pending ||
      (stored.response === undefined) !== (expected.response === undefined)
    ) {
      return false;
    }
    this.idempotency.set(scope, structuredClone(record));
    return true;
  }

  async finalizeIdempotency(scope: string, record: IdempotencyRecord): Promise<boolean> {
    const stored = this.idempotency.get(scope);
    if (stored !== undefined && stored.pending !== true) return false;
    this.idempotency.set(scope, structuredClone(record));
    return true;
  }

  async releaseIdempotency(scope: string): Promise<void> {
    if (this.idempotency.get(scope)?.pending === true) this.idempotency.delete(scope);
  }
}
