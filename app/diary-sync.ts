import { isStoredNutritionEnvelope, mergeSyncedStates, parseSavedNutritionState, stringifySavedNutritionState, SyncCapacityError, type SavedNutritionState } from "./local-nutrition-state";
import { DIARY_API_BASE } from "./diary-api";

export { DIARY_API_BASE } from "./diary-api";

/**
 * Talking to the diary database on the Mac Mini.
 *
 * The browser copy stays the working copy and the server is the durable one.
 * That order matters: the app has to keep working on a phone in a lift, and a
 * design where logging food waits on a network round trip is a design that
 * loses entries the moment the Mini is asleep. Everything here is therefore
 * best-effort — a failed sync is reported, never fatal, and never blocks a save
 * to local storage.
 */

export const DEFAULT_PROFILE_ID = "kp";

export type DiaryProfile = { id: string; name: string; createdAt: string };

/**
 * What the screen is allowed to claim about where the diary is.
 *
 * "This browser only" is the honest default. Nothing may say the Mac Mini has a
 * copy until a write to it has actually succeeded.
 */
export type SyncStatus = "unknown" | "local-only" | "syncing" | "pending" | "synced" | "conflict" | "failed" | "capacity" | "missing-profile";

export type SyncOutcome = {
  status: SyncStatus;
  /** Set when the merge produced something the caller should adopt and re-save. */
  state?: SavedNutritionState;
  /** The original server copy: reconcile it with React's latest state at apply time. */
  remoteState?: SavedNutritionState | null;
  revision?: number;
  detail?: string;
  /** Which logIds have a photo on the server. Live-only — never persisted, never merged. */
  photos?: Record<string, { mimeType: string; createdAt: string }>;
};

const REQUEST_TIMEOUT_MS = 8000;

async function call(path: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${DIARY_API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    });
  } finally {
    clearTimeout(timer);
  }
}

/** The timeout covers response parsing, not just receipt of headers. */
async function callJson(path: string, init?: RequestInit): Promise<{ response: Response; body: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${DIARY_API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    });
    return { response, body: response.ok || response.status === 409 ? await response.json() : null };
  } finally { clearTimeout(timer); }
}

function syncFailure(error: unknown): SyncOutcome {
  if (error instanceof SyncCapacityError) return { status: "capacity", detail: error.message };
  if (error instanceof SyntaxError) return { status: "failed", detail: "The diary database sent an incomplete reply; will try again." };
  return { status: "local-only", detail: "The Mac Mini is not reachable from here." };
}

function validServerState(value: unknown): SavedNutritionState {
  if (!isStoredNutritionEnvelope(value)) throw new SyntaxError("The server diary is incomplete.");
  const state = parseSavedNutritionState(JSON.stringify(value));
  if (state.rejected > 0) throw new SyntaxError("The server diary contains damaged records.");
  return state;
}

/** Null means "no diary database reachable from here", which is a normal state, not a fault. */
export async function fetchProfiles(): Promise<DiaryProfile[] | null> {
  try {
    const response = await call("/profiles");
    if (!response.ok) return null;
    const body = await response.json() as { profiles?: DiaryProfile[] };
    return Array.isArray(body.profiles) ? body.profiles : null;
  } catch {
    return null;
  }
}

export async function createProfile(id: string, name: string): Promise<DiaryProfile | null> {
  try {
    const response = await call("/profiles", { method: "POST", body: JSON.stringify({ id, name }) });
    if (!response.ok) return null;
    return (await response.json() as { profile: DiaryProfile }).profile;
  } catch {
    return null;
  }
}

export async function renameProfile(id: string, name: string): Promise<DiaryProfile | null> {
  try {
    const response = await call(`/profiles/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ name }) });
    if (!response.ok) return null;
    return (await response.json() as { profile: DiaryProfile }).profile;
  } catch {
    return null;
  }
}

export async function deleteProfile(id: string): Promise<boolean> {
  try {
    return (await call(`/profiles/${encodeURIComponent(id)}`, { method: "DELETE" })).ok;
  } catch {
    return false;
  }
}

/**
 * Pull the server's copy and fold it into this device's.
 *
 * The server payload goes through the same parser as stored bytes, because a
 * diary arriving over the network deserves no more trust than one read off disk —
 * it is the same data written by the same app, and a malformed record must be
 * dropped with a count rather than crashing the load.
 */
export async function pullDiary(profileId: string, local: SavedNutritionState): Promise<SyncOutcome> {
  let response: Response;
  let body: unknown;
  try {
    ({ response, body } = await callJson(`/diary/${encodeURIComponent(profileId)}`));
  } catch (error) {
    return syncFailure(error);
  }
  if (response.status === 404) return { status: "missing-profile", detail: "That profile no longer exists on the Mac Mini." };
  if (!response.ok) return { status: "failed", detail: `The diary database answered ${response.status}.` };
  const parsed = body as { revision?: unknown; state?: unknown; photos?: Record<string, { mimeType: string; createdAt: string }> } | null;
  if (!parsed || !Number.isSafeInteger(parsed.revision) || (parsed.revision as number) < 0) return { status: "failed", detail: "The diary database sent an incomplete reply." };
  // Revision 0 with no state is a profile that has never saved: this device's
  // copy is the whole truth, and pushing it up is the right next move.
  if (!parsed.state) {
    if (parsed.revision !== 0) return { status: "failed", detail: "The diary database sent an incomplete reply." };
    return { status: "pending", state: local, remoteState: null, revision: 0, photos: parsed.photos };
  }
  try {
    const remote = validServerState(parsed.state);
    return { status: "pending", state: mergeSyncedStates(local, remote), remoteState: remote, revision: parsed.revision as number, photos: parsed.photos };
  } catch (error) { return syncFailure(error); }
}

/** Use inside `setSaved(current => ...)` so edits made during a GET cannot vanish. */
export function reconcilePulledDiary(current: SavedNutritionState, pulled: SyncOutcome): SyncOutcome {
  if (pulled.remoteState === undefined) return pulled;
  if (pulled.remoteState === null) return { ...pulled, state: current };
  try { return { ...pulled, state: mergeSyncedStates(current, pulled.remoteState) }; }
  catch (error) { return syncFailure(error); }
}

/** Reconcile an in-flight PUT reply with edits made after that PUT began. */
export function reconcilePushedDiary(current: SavedNutritionState, pushed: SyncOutcome): SyncOutcome {
  if (!pushed.state) return pushed;
  try {
    const state = mergeSyncedStates(current, pushed.state);
    const stillNeedsPush = stringifySavedNutritionState(state) !== stringifySavedNutritionState(pushed.state);
    return { ...pushed, state, status: pushed.status === "synced" && stillNeedsPush ? "pending" : pushed.status };
  } catch (error) {
    return { ...syncFailure(error), state: current };
  }
}

/**
 * Send this device's copy up.
 *
 * A 409 is not an error: another device saved first. The newer copy comes back
 * with the refusal, so it is merged and retried exactly once. Retrying forever
 * against a busy diary would be a livelock, and one retry covers the real case
 * (two devices, occasionally overlapping) without pretending to solve
 * simultaneous editing from a dozen places.
 */
export async function pushDiary(profileId: string, state: SavedNutritionState, baseRevision: number): Promise<SyncOutcome> {
  const send = (payload: SavedNutritionState, revision: number) => callJson(`/diary/${encodeURIComponent(profileId)}`, {
    method: "PUT",
    // Through the same serialiser storage uses, so unknown fields from a newer
    // build survive the round trip instead of being dropped on the way up.
    body: JSON.stringify({ baseRevision: revision, state: JSON.parse(stringifySavedNutritionState(payload)) }),
  });

  let response: Response;
  let body: unknown;
  try {
    ({ response, body } = await send(state, baseRevision));
  } catch (error) {
    return syncFailure(error);
  }

  if (response.ok) {
    const revision = (body as { revision?: unknown } | null)?.revision;
    return Number.isSafeInteger(revision) ? { status: "synced", state, revision: revision as number } : { status: "failed", detail: "The diary database sent an incomplete reply." };
  }

  if (response.status === 409) {
    const conflict = body as { revision?: unknown; state?: unknown } | null;
    if (!conflict || !Number.isSafeInteger(conflict.revision) || !conflict.state) return { status: "failed", detail: "The conflict reply was incomplete." };
    let merged: SavedNutritionState;
    try { merged = mergeSyncedStates(state, validServerState(conflict.state)); }
    catch (error) { return syncFailure(error); }
    let retry: Response;
    let retryBody: unknown;
    try {
      ({ response: retry, body: retryBody } = await send(merged, conflict.revision as number));
    } catch (error) {
      return { ...syncFailure(error), state: merged };
    }
    if (retry.ok) {
      const revision = (retryBody as { revision?: unknown } | null)?.revision;
      return Number.isSafeInteger(revision) ? { status: "synced", state: merged, revision: revision as number } : { status: "failed", state: merged, detail: "The diary database sent an incomplete reply." };
    }
    if (retry.status === 404) return { status: "missing-profile", state: merged, detail: "That profile no longer exists on the Mac Mini." };
    if (retry.status !== 409) return { status: "failed", state: merged, detail: `The diary database answered ${retry.status}.` };
    // Still contended. The merge is kept anyway — it contains both sides, so the
    // next attempt starts from more, never less.
    return { status: "conflict", state: merged, detail: "Another device is saving at the same time; will try again." };
  }

  if (response.status === 404) return { status: "missing-profile", detail: "That profile no longer exists on the Mac Mini." };
  return { status: "failed", detail: `The diary database answered ${response.status}.` };
}

/** Plain-English wording for the screen. Never claims the Mac Mini has a copy unless it does. */
export function describeSyncStatus(status: SyncStatus, profileName?: string): string {
  const who = profileName ? ` for ${profileName}` : "";
  if (status === "synced") return `Saved on the Mac Mini${who} and in this browser`;
  if (status === "pending") return "Saved in this browser — Mac Mini save pending";
  if (status === "syncing") return "Saving to the Mac Mini…";
  if (status === "conflict") return "Another device is saving right now — retrying";
  if (status === "failed") return "Saved in this browser only — the diary database returned an error";
  if (status === "capacity") return "Saved in this browser only — too many records to sync safely";
  if (status === "local-only") return "Saved in this browser only — the Mac Mini is not reachable";
  if (status === "missing-profile") return "Saved in this browser only — this profile no longer exists on the Mac Mini";
  return "Saved in this browser";
}
