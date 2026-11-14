/** The result of asking the server to flag one cue, with the message to announce. */
export interface FlagResult {
  ok: boolean;
  message: string;
}

async function failureText(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    if (body.error?.code && body.error.message) return `${body.error.code}: ${body.error.message}`;
  } catch {
    // Use the status line below.
  }
  return `Request failed with status ${res.status}.`;
}

/**
 * Flags a cue for review (REQ-STU-011, REQ-STU-017). It never throws: a request that cannot be sent
 * returns a message too, so the caller never leaves a rejected promise behind.
 */
export async function requestCueFlag(projectId: string, cueId: string): Promise<FlagResult> {
  try {
    const res = await fetch(`/api/projects/${projectId}/cues/${cueId}/flag`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idempotencyKey: globalThis.crypto.randomUUID() }),
    });
    if (!res.ok) return { ok: false, message: await failureText(res) };
    return { ok: true, message: "Cue flagged for review. Its status did not change." };
  } catch {
    return {
      ok: false,
      message: "The flag could not be sent. Check the connection and try again.",
    };
  }
}
