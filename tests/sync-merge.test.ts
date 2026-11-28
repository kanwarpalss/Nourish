import assert from "node:assert/strict";
import test from "node:test";
import {
  clearAllUserData,
  emptyNutritionState,
  isRemoved,
  mergeSyncedStates,
  SyncCapacityError,
  removeRecord,
  withDayLogs,
  withLogIds,
  withEditedCustomFood,
  withEditedUserMeal,
  withEditedWeight,
  stringifySavedNutritionState,
  parseSavedNutritionState,
  type SavedNutritionState,
} from "../app/local-nutrition-state";
import { nutritionItems } from "../app/nutrition-data";
import type { UserMeal } from "../app/logging-session";
import { describeSyncStatus, pullDiary, pushDiary, reconcilePulledDiary, reconcilePushedDiary } from "../app/diary-sync";

const seedFood = nutritionItems[0];

function stateWith(overrides: Partial<SavedNutritionState> = {}): SavedNutritionState {
  return { ...emptyNutritionState(), ...overrides };
}

const entry = (logId: string, amount = 100) => ({ logId, foodId: seedFood.id, amount });
const myMeal: UserMeal = { id: "usermeal-mine-1", name: "Post-gym plate", createdAt: "2026-08-14", components: [{ ...seedFood }] };
const myFood = { ...seedFood, id: "custom-mine-1", source: { label: "Added by you", url: "", trust: "Personal" as const } };

function counter(prefix = "id") {
  let next = 0;
  return () => `${prefix}-${(next += 1)}`;
}

test("food logged on two devices on the same day survives the merge", () => {
  // The failure this prevents: lunch on the phone and dinner on the laptop are both
  // "entry 2" of 14 August. Anything keyed on position keeps one and drops the other.
  const phone = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("breakfast"), entry("lunch")] }] });
  const laptop = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("breakfast"), entry("dinner")] }] });

  const merged = mergeSyncedStates(phone, laptop);

  assert.deepEqual(merged.days[0].logs.map((log) => log.logId), ["breakfast", "lunch", "dinner"], "every meal survives, and the local order is kept");
});

test("a deleted diary entry stays deleted when another device still has it", () => {
  const before = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("breakfast"), entry("lunch")] }] });
  const phone = withDayLogs(before, "2026-08-14", [entry("lunch")]);
  const laptop = before;

  const merged = mergeSyncedStates(phone, laptop);

  assert.deepEqual(merged.days[0]?.logs.map((log) => log.logId), ["lunch"], "sync must not resurrect a log deliberately removed elsewhere");
  assert.equal(isRemoved(merged.removed, "log", "breakfast"), true, "the log-level deletion must travel with the diary");
});

test("Undo of a diary entry beats the older synced deletion", () => {
  const before = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("breakfast"), entry("lunch")] }] });
  const deleted = withDayLogs(before, "2026-08-14", [entry("lunch")]);
  const undone = withDayLogs(deleted, "2026-08-14", [entry("breakfast"), entry("lunch")]);

  const merged = mergeSyncedStates(undone, deleted);

  assert.deepEqual(merged.days[0]?.logs.map((log) => log.logId), ["breakfast", "lunch"]);
  assert.equal(isRemoved(merged.removed, "log", "breakfast"), false, "a deliberate later Undo must survive the next sync");
});

test("deleting the last log keeps the day empty across devices", () => {
  const before = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("only-log")] }] });
  const emptied = withDayLogs(before, "2026-08-14", []);

  const merged = mergeSyncedStates(emptied, before);

  assert.deepEqual(merged.days, [], "an older device must not recreate a day whose only entry was removed");
  assert.equal(isRemoved(merged.removed, "log", "only-log"), true);
});

test("a deletion made on one device reaches the other", () => {
  // Restoring a backup must never delete live data, but syncing must — otherwise
  // every sync resurrects what was deleted on the other device.
  const phone = removeRecord(stateWith({ userMeals: [myMeal] }), "userMeal", myMeal.id).state;
  const laptop = stateWith({ userMeals: [myMeal] });

  const merged = mergeSyncedStates(laptop, phone);

  assert.deepEqual(merged.userMeals, [], "the meal deleted on the phone is gone from the laptop too");
  assert.ok(isRemoved(merged.removed, "userMeal", myMeal.id), "and the deletion is carried forward, so it does not come back next sync");
});

test("deleting on one device does not delete what the other device added afterwards", () => {
  const phone = removeRecord(stateWith({ customFoods: [myFood] }), "customFood", myFood.id).state;
  const newFood = { ...seedFood, id: "custom-later-1", source: { label: "Added by you", url: "", trust: "Personal" as const } };
  const laptop = stateWith({ customFoods: [myFood, newFood] });

  const merged = mergeSyncedStates(laptop, phone);

  assert.deepEqual(merged.customFoods.map((food) => food.id), ["custom-later-1"], "only the deleted food goes");
});

test("days only one device has are kept, from either side", () => {
  const phone = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("a")] }] });
  const laptop = stateWith({ days: [{ dayKey: "2026-08-13", logs: [entry("b")] }] });

  const merged = mergeSyncedStates(laptop, phone);

  assert.deepEqual(merged.days.map((day) => day.dayKey), ["2026-08-14", "2026-08-13"], "newest first, nothing dropped");
});

test("a day written before entry ids existed keeps the fuller side", () => {
  // Mid-migration one side may still be unidentified. Guessing at a union would
  // duplicate meals; keeping the fuller side is the conservative answer.
  const richer = stateWith({ days: [{ dayKey: "2026-08-14", logs: [{ foodId: seedFood.id, amount: 100 }, { foodId: seedFood.id, amount: 50 }] }] });
  const sparser = stateWith({ days: [{ dayKey: "2026-08-14", logs: [{ foodId: seedFood.id, amount: 100 }] }] });

  assert.equal(mergeSyncedStates(sparser, richer).days[0].logs.length, 2, "never fewer entries than the fuller copy");
  assert.equal(mergeSyncedStates(richer, sparser).days[0].logs.length, 2, "whichever way round the merge runs");
});

test("syncing twice changes nothing the second time", () => {
  // A merge that keeps growing would duplicate a meal on every sync.
  const phone = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("a"), entry("b")] }], userMeals: [myMeal] });
  const laptop = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("a"), entry("c")] }] });

  const once = mergeSyncedStates(phone, laptop);
  const twice = mergeSyncedStates(once, laptop);

  assert.deepEqual(twice, once, "merging is stable, so repeated syncs cannot multiply entries");
});

test("the latest target edit wins across devices while the plan stays local", () => {
  const laptop = stateWith({ targets: { calories: 2200, protein: 150, carbs: 220, fat: 70 }, planned: [{ id: seedFood.id, kind: "food" }] });
  const phone = stateWith({ targets: { calories: 1800, protein: 120, carbs: 180, fat: 60, updatedAt: 200 }, planned: [] });

  const merged = mergeSyncedStates(laptop, phone);

  assert.equal(merged.targets?.calories, 1800, "a stale browser must not overwrite the newer target already on the Mini");
  assert.equal(mergeSyncedStates(phone, laptop).targets?.calories, 1800, "merge direction cannot change which target wins");
  assert.deepEqual(merged.planned, [{ id: seedFood.id, kind: "food" }], "and its own scratch plan");
  assert.equal(mergeSyncedStates(stateWith(), phone).targets?.calories, 1800, "but an unset target adopts the other device's");

  const legacyRemote = stateWith({ targets: { calories: 1900, protein: 130, carbs: 190, fat: 60 } });
  assert.equal(mergeSyncedStates(laptop, legacyRemote).targets?.calories, 2200, "two legacy targets retain the established local-first tie-break");

  const simultaneous = stateWith({ targets: { calories: 1700, protein: 110, carbs: 170, fat: 55, updatedAt: 200 } });
  assert.equal(mergeSyncedStates(phone, simultaneous).targets?.calories, 1800, "same-millisecond edits resolve deterministically to the visible device");
});

test("entries are stamped with ids once, and keep them", () => {
  const state = stateWith({ days: [{ dayKey: "2026-08-14", logs: [{ foodId: seedFood.id, amount: 100 }, { foodId: seedFood.id, amount: 50 }] }] });

  const stamped = withLogIds(state, counter());
  assert.deepEqual(stamped.days[0].logs.map((log) => log.logId), ["id-1", "id-2"]);

  const again = withLogIds(stamped, counter("other"));
  assert.equal(again, stamped, "a second pass is a no-op and does not even copy the object");
});

test("two entries claiming the same id are separated", () => {
  const collided = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("same"), entry("same", 50)] }] });

  const fixed = withLogIds(collided, counter("fresh"));
  const ids = fixed.days[0].logs.map((log) => log.logId);

  assert.equal(new Set(ids).size, 2, "a duplicate id would collapse two meals into one on the next sync");
  assert.equal(ids[0], "same", "the first claim keeps the id");
});

test("an empty device adopts the server's diary wholesale", () => {
  // The first thing a new phone does: it has nothing, and must end up with everything.
  const server = stateWith({
    days: [{ dayKey: "2026-08-14", logs: [entry("a")] }],
    customFoods: [myFood],
    userMeals: [myMeal],
    weights: [{ date: "2026-08-14", kg: 74 }],
    targets: { calories: 2000, protein: 150, carbs: 200, fat: 60 },
  });

  const merged = mergeSyncedStates(emptyNutritionState(), server);

  assert.equal(merged.days.length, 1);
  assert.equal(merged.customFoods.length, 1);
  assert.equal(merged.userMeals.length, 1);
  assert.equal(merged.weights.length, 1);
  assert.equal(merged.targets?.calories, 2000);
});

test("a field this build does not know survives a sync in both directions", () => {
  const local = { ...stateWith(), carried: { localOnly: 1 } };
  const remote = { ...stateWith(), carried: { remoteOnly: 2, localOnly: 99 } };

  const merged = mergeSyncedStates(local, remote);

  assert.deepEqual(merged.carried, { remoteOnly: 2, localOnly: 1 }, "both are kept and this device wins the clash");
});

test("a newer correction to the same log wins over a stale device", () => {
  const before = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("same", 100)] }] });
  const corrected = withDayLogs(before, "2026-08-14", [entry("same", 200)]);
  const staleWithAddition = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("same", 100), entry("new")] }] });
  const merged = mergeSyncedStates(staleWithAddition, corrected);
  assert.deepEqual(merged.days[0].logs.map((log) => [log.logId, log.amount]), [["same", 200], ["new", 100]]);
});

test("a reset cannot be undone by merging a stale device", () => {
  const old = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("old")] }], customFoods: [myFood] });
  const reset = clearAllUserData(old);
  assert.deepEqual(mergeSyncedStates(reset, old).days, []);
  assert.deepEqual(mergeSyncedStates(old, reset).customFoods, []);
});

test("a full local catalogue refuses overflow instead of silently evicting its last item", () => {
  const local = stateWith({ customFoods: Array.from({ length: 500 }, (_, i) => ({ ...myFood, id: `local-${i}` })) });
  const remote = stateWith({ customFoods: [{ ...myFood, id: "remote-extra" }] });
  assert.throws(() => mergeSyncedStates(local, remote), SyncCapacityError);
  assert.equal(local.customFoods.length, 500);
});

test("the client reports a capacity conflict without sending a truncated diary", async () => {
  const original = globalThis.fetch;
  const local = stateWith({ customFoods: Array.from({ length: 500 }, (_, i) => ({ ...myFood, id: `local-${i}` })) });
  const remote = stateWith({ customFoods: [{ ...myFood, id: "remote-extra" }] });
  globalThis.fetch = async () => new Response(JSON.stringify({ revision: 1, state: remote, photos: {} }), { status: 200 });
  try {
    const outcome = await pullDiary("kp", local);
    assert.equal(outcome.status, "capacity");
    assert.match(describeSyncStatus(outcome.status), /too many records/i);
    assert.equal(local.customFoods.length, 500);
  } finally { globalThis.fetch = original; }
});

test("a delayed pull can be reconciled with the live diary after a new log", async () => {
  const original = globalThis.fetch;
  const breakfast = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("breakfast")] }] });
  const latest = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("breakfast"), entry("lunch")] }] });
  globalThis.fetch = async () => new Response(JSON.stringify({ revision: 1, state: breakfast, photos: {} }), { status: 200 });
  try {
    const outcome = await pullDiary("kp", breakfast);
    const applied = reconcilePulledDiary(latest, outcome);
    assert.deepEqual(applied.state?.days[0].logs.map((log) => log.logId), ["breakfast", "lunch"]);
    assert.notEqual(applied.status, "synced", "a GET is not evidence that lunch reached SQLite");
    assert.match(describeSyncStatus(applied.status), /save pending/i);
  } finally { globalThis.fetch = original; }
});

test("a delayed successful push does not overwrite a newer edit or claim it reached SQLite", () => {
  const outgoing = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("breakfast")] }] });
  const current = withDayLogs(outgoing, "2026-08-14", [entry("breakfast"), entry("lunch")]);
  const applied = reconcilePushedDiary(current, { status: "synced", state: outgoing, revision: 2 });
  assert.deepEqual(applied.state?.days[0].logs.map((log) => log.logId), ["breakfast", "lunch"]);
  assert.equal(applied.status, "pending");
  assert.equal(applied.revision, 2, "the successful revision is still the base for the next push");
});

test("a conflict reply merges the server's addition with a newer local correction", () => {
  const outgoing = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("breakfast", 100)] }] });
  const current = withDayLogs(outgoing, "2026-08-14", [entry("breakfast", 200)]);
  const conflictResult = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("breakfast", 100), entry("dinner")] }] });
  const applied = reconcilePushedDiary(current, { status: "synced", state: conflictResult, revision: 3 });
  assert.deepEqual(applied.state?.days[0].logs.map((log) => [log.logId, log.amount]), [["breakfast", 200], ["dinner", 100]]);
  assert.equal(applied.status, "pending", "the correction made during the retry still needs a push");
});

test("truncated response bodies return a failure rather than rejecting forever", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response("{truncated", { status: 200 });
  try {
    assert.equal((await pullDiary("kp", stateWith())).status, "failed");
    assert.equal((await pushDiary("kp", stateWith(), 0)).status, "failed");
  } finally { globalThis.fetch = original; }
});

test("a damaged server record is not silently dropped and written back over the recoverable copy", async () => {
  const original = globalThis.fetch;
  const damaged = stateWith({ days: [{ dayKey: "2026-08-14", logs: [{ foodId: seedFood.id, amount: -1 }] }] });
  globalThis.fetch = async () => new Response(JSON.stringify({ revision: 4, state: damaged }), { status: 200 });
  try {
    const outcome = await pullDiary("kp", stateWith());
    assert.equal(outcome.status, "failed");
    assert.equal(outcome.state, undefined);
  } finally { globalThis.fetch = original; }
});

test("a deleted profile has a distinct status instead of appearing offline", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response("", { status: 404 });
  try {
    const pull = await pullDiary("gone", stateWith());
    const push = await pushDiary("gone", stateWith(), 0);
    assert.equal(pull.status, "missing-profile");
    assert.equal(push.status, "missing-profile");
    assert.match(describeSyncStatus(pull.status), /no longer exists/i);
  } finally { globalThis.fetch = original; }
});

test("food, meal and weight edits carry durable versions and beat stale copies", () => {
  const prior = stateWith({ customFoods: [myFood], userMeals: [myMeal], weights: [{ date: "2026-08-14", kg: 74 }] });
  const correctedFood = withEditedCustomFood(prior, { ...myFood, name: "Corrected food" });
  const correctedMeal = withEditedUserMeal(correctedFood, { ...myMeal, name: "Corrected meal" });
  const corrected = withEditedWeight(correctedMeal, { date: "2026-08-14", kg: 73 });
  const reloaded = parseSavedNutritionState(stringifySavedNutritionState(corrected));
  const merged = mergeSyncedStates(prior, reloaded);
  assert.equal(merged.customFoods[0].name, "Corrected food");
  assert.equal(merged.userMeals[0].name, "Corrected meal");
  assert.equal(merged.weights[0].kg, 73);
});

test("re-entering a deleted weigh-in clears its tombstone before the next sync", () => {
  const initial = stateWith({ weights: [{ date: "2026-08-14", kg: 74 }] });
  const deleted = removeRecord(initial, "weight", "2026-08-14").state;
  const entered = withEditedWeight(deleted, { date: "2026-08-14", kg: 73 });
  assert.equal(mergeSyncedStates(entered, deleted).weights[0]?.kg, 73);
});

test("reset epoch survives storage and an older device cannot repopulate it", () => {
  const old = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("old")] }] });
  const reset = parseSavedNutritionState(stringifySavedNutritionState(clearAllUserData(old)));
  assert.ok(reset.resetAt);
  assert.equal(mergeSyncedStates(reset, old).days.length, 0);
});

test("a corrected log keeps its edit timestamp after a save and reload", () => {
  const before = stateWith({ days: [{ dayKey: "2026-08-14", logs: [entry("same", 100)] }] });
  const corrected = withDayLogs(before, "2026-08-14", [entry("same", 200)]);
  const loaded = parseSavedNutritionState(stringifySavedNutritionState(corrected));
  assert.ok(loaded.days[0].logs[0].updatedAt);
  assert.equal(mergeSyncedStates(before, loaded).days[0].logs[0].amount, 200);
});

test("the reply timeout continues through JSON body reading", async () => {
  const originalFetch = globalThis.fetch;
  const originalTimeout = globalThis.setTimeout;
  globalThis.setTimeout = ((callback: TimerHandler) => originalTimeout(callback, 1)) as typeof setTimeout;
  globalThis.fetch = (async (_url, init) => ({
    ok: true, status: 200,
    json: () => new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true })),
  }) as Response) as typeof fetch;
  try {
    const result = await Promise.race([
      pullDiary("kp", stateWith()),
      new Promise<null>((resolve) => originalTimeout(() => resolve(null), 100)),
    ]);
    assert.ok(result, "body parsing must not remain pending past the request timeout");
    assert.equal(result.status, "local-only");
  } finally { globalThis.fetch = originalFetch; globalThis.setTimeout = originalTimeout; }
});
