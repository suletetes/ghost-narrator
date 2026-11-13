import { actorLabel, authorizeProject, err, ok, supersede, transition } from "../../core/src/index";
import type { Cue, Decision, DecisionAction, Project, Result, Session } from "../../core/src/index";
import { hashMeasurement } from "./measure/hash";

/** Storage the transition needs. DynamoDB in production, in memory in tests (design 3.2). */
export interface ProjectRepository {
  getProject(id: string): Promise<Project | null>;
  listCues(projectId: string): Promise<Cue[]>;
  putCue(cue: Cue): Promise<void>;
  /** Append only (REQ-AUD-002). */
  appendDecision(decision: Decision): Promise<void>;
}

export interface TransitionDeps {
  repo: ProjectRepository;
  now(): string;
  newId(): string;
}

/**
 * What a route passes in. The session comes from the server's cookie. A body field named `actor`
 * is never read: the actor is derived from the session (REQ-SEC-017).
 */
export interface TransitionRequest {
  session: Session;
  projectId: string;
  cueId: string;
  action: DecisionAction;
  newText?: string;
  note?: string;
}

const ACTIONS: readonly string[] = ["approve", "reject", "edit", "extend", "restore"];

/**
 * Authorize, then apply one review decision and persist it. Nothing is written unless the whole
 * operation succeeds. Authorization runs before the cue is read, so a non-owner learns nothing
 * about the project (REQ-SEC-018, REQ-SEC-021). The `extend` budget guard stays with the scheduler.
 */
export async function handleTransition(
  deps: TransitionDeps,
  req: TransitionRequest,
): Promise<Result<{ cue: Cue; decisions: Decision[] }>> {
  const { repo } = deps;
  const auth = authorizeProject(req.session, await repo.getProject(req.projectId), "mutate");
  if (!auth.ok) return auth;
  const project = auth.value;

  if (!ACTIONS.includes(req.action)) return err("E_VALIDATION", "Unknown action.");

  const cues = await repo.listCues(project.id);
  const cue = cues.find((c) => c.id === req.cueId);
  if (!cue) return err("E_NOT_FOUND", "Cue not found.");

  const base = {
    decisionId: deps.newId(),
    at: deps.now(),
    actorLabel: actorLabel(req.session),
    currentMeasureHash: hashMeasurement(cue.text, project.voiceId ?? "", project.speakingRate ?? 1),
    ...(req.newText !== undefined ? { newText: req.newText } : {}),
    ...(req.note !== undefined ? { note: req.note } : {}),
  };

  // The session is a describer here, so the actor class is human.
  if (req.action === "approve" && cue.status === "draft" && cue.replacesCueId !== undefined) {
    const replaced = cues.find((c) => c.id === cue.replacesCueId);
    if (!replaced) return err("E_NOT_FOUND", "The cue this draft replaces was not found.");
    const r = supersede(cue, replaced, "human", { ...base, supersededDecisionId: deps.newId() });
    if (!r.ok) return r;
    await repo.putCue(r.value.replaced);
    await repo.appendDecision(r.value.decisions[0]);
    await repo.putCue(r.value.cue);
    await repo.appendDecision(r.value.decisions[1]);
    return ok({ cue: r.value.cue, decisions: [...r.value.decisions] });
  }

  const r = transition(cue, req.action, "human", base);
  if (!r.ok) return r;
  await repo.putCue(r.value.cue);
  await repo.appendDecision(r.value.decision);
  return ok({ cue: r.value.cue, decisions: [r.value.decision] });
}
