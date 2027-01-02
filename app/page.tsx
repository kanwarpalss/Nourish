"use client";

import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { isCardIqFoodImport, refineCardIqImport, type CardIqFoodImport } from "./cardiq-food";
import { freshUnique } from "./ids";
import { createCustomFood, mergeFoodCatalog, upsertUserMeal, userMealTotals, type UserMeal } from "./logging-session";
import { createProfile, deleteProfile as deleteRemoteProfile, describeSyncStatus, fetchProfiles, pullDiary, pushDiary, renameProfile, DEFAULT_PROFILE_ID, type DiaryProfile, type SyncStatus } from "./diary-sync";
import { deleteFoodPhoto, deleteLogPhoto, foodPhotoKeyFromUrl, type LogPhotoMeta } from "./log-photos";
import { canRestoreRecord, clearAllUserData, emptyNutritionState, exportNutritionState, nutritionStorageKeys, withLogIds, logsForDay, MAX_STORED_DAYS, mergeNutritionBackup, nextTargetEditTime, parseExportedNutritionState, parseSavedNutritionState, readStoredNutritionRaw, removeRecord, restoreRecord, upsertWeightEntry, withDayLogs, wouldDropOldestDay, writeStoredNutritionState, type RemovableKind, type RemovedRecord, type SavedLogEntry, type SavedNutritionState, type WeightEntry } from "./local-nutrition-state";
import { DEFAULT_TARGETS, summariseHistory } from "./day-history";
import { getBangaloreClock, sumLoggedNutrition } from "./prototype-logic";
import { BASE_PATH } from "../shared/base-path.mjs";
import { type Food, type Recipe, type PlannedEntry, type TargetValues, baseLogFoods, foodLabel, builtInUserMeals } from "./food-view";
import { isFoodDetailsValid } from "./food-editors";
import { type PhotoIndex, restoreDayEntries, TodayView, HistoryView, TrendsView, PurchasesView } from "./track-views";
import { planEntryFromFood, planEntryFromMeal, restorePlanEntries, PlanFoodEditor, ItemsView, MealsView, PlanMealBuilder, RecipeDrawer } from "./plan-views";
import { foodToLogEntry, mealToLogEntry, FoodDialog } from "./food-logger";

type Area = "plan" | "track";
type PlanView = "items" | "meals";
type TrackView = "today" | "history" | "trends" | "purchases";

/** Which person's diary this device had open. Not the diary itself — just the pointer. */
const PROFILE_STORAGE_KEY = "nourish.profile";

/** A person's name becomes a short, url-safe id. Non-Latin names still get a usable one. */
function toProfileId(name: string) {
  const slug = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24);
  return slug ? `${slug}-${Math.random().toString(36).slice(2, 6)}` : `person-${Math.random().toString(36).slice(2, 8)}`;
}

function profileInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts.at(-1)?.[0] ?? ""}` : parts[0]?.slice(0, 2) ?? "?").toUpperCase();
}


const trackNav: Array<{ id: TrackView; label: string; icon: string }> = [
  { id: "today", label: "Today", icon: "●" },
  { id: "history", label: "History", icon: "□" },
  { id: "trends", label: "Trends", icon: "↗" },
  { id: "purchases", label: "Purchases", icon: "⌑" },
];

const planNav: Array<{ id: PlanView; label: string; icon: string }> = [
  { id: "items", label: "Items", icon: "⌕" },
  { id: "meals", label: "Meals", icon: "✦" },
];

/**
 * Where KP's data lives and how to get it out.
 *
 * The browser keeps a local working copy for resilience, while the Mac Mini is
 * the shared durable copy once its write has succeeded. This panel must never
 * describe those two layers as separate diaries: that would make a successful
 * sync look like a lie and discourage the backup behaviour it is meant to aid.
 */
function SettingsPanel({ state, dayKey, onClose, onImport, onClearAll, profiles, profileId, activeProfile, syncStatus, onSwitchProfile, onAddProfile, onRenameProfile, onRemoveProfile }: {
  state: SavedNutritionState;
  dayKey: string;
  profiles: DiaryProfile[] | null;
  profileId: string;
  activeProfile: DiaryProfile | null;
  syncStatus: SyncStatus;
  onSwitchProfile: (id: string) => void;
  onAddProfile: (name: string) => Promise<void>;
  onRenameProfile: (id: string, name: string) => Promise<void>;
  onRemoveProfile: (id: string) => Promise<void>;
  onClose: () => void;
  onImport: (restored: SavedNutritionState, filename: string) => void;
  onClearAll: () => void;
}) {
  const [error, setError] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [clearing, setClearing] = useState(false);
  const [newPerson, setNewPerson] = useState("");
  const [confirmingPerson, setConfirmingPerson] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const days = state.days.length;
  const entries = state.days.reduce((sum, day) => sum + day.logs.length, 0);

  const download = () => {
    const blob = new Blob([exportNutritionState(state, new Date().toISOString())], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nourish-backup-${dayKey}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const chooseFile = async (file: File | null) => {
    setError("");
    if (!file) return;
    const restored = parseExportedNutritionState(await file.text());
    if (!restored) {
      setError("That file is not a Nourish backup, or holds nothing to restore. Your current diary is untouched.");
      return;
    }
    onImport(restored, file.name);
  };

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="food-dialog settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header>
          <div><span className="eyebrow">Nourish</span><h2 id="settings-title">Your data</h2></div>
          <button className="close-button" onClick={onClose} aria-label="Close settings">×</button>
        </header>
        <div className="settings-body">
          <section className={`settings-block sync-block ${syncStatus === "synced" ? "good" : syncStatus === "failed" ? "bad" : ""}`}>
            <h3>Where this diary is saved</h3>
            <p className="sync-line"><b>{describeSyncStatus(syncStatus, activeProfile?.name)}</b></p>
            {syncStatus === "local-only" ? <p>Everything still works. Entries stay on this device and go up automatically the next time the Mac Mini answers.</p> : null}
          </section>

          {profiles ? (
            <section className="settings-block people-block">
              <h3>Who this is for</h3>
              <p>Each person has a completely separate diary, targets and weigh-ins. Nothing is shared between them.</p>
              <div className="people-list">
                {profiles.map((profile) => (
                  <div className={`person-row ${profile.id === profileId ? "active" : ""}`} key={profile.id}>
                    <button className="person-pick" onClick={() => onSwitchProfile(profile.id)} aria-pressed={profile.id === profileId}>
                      <span>{profile.name}</span>{profile.id === profileId ? <i>Showing now</i> : <i>Switch to this diary</i>}
                    </button>
                    <button className="text-button" onClick={() => { const next = window.prompt("New name", profile.name); if (next?.trim()) void onRenameProfile(profile.id, next.trim()); }}>Rename</button>
                    {profiles.length > 1 ? (
                      confirmingPerson === profile.id
                        ? <span className="person-confirm"><button className="button danger" onClick={() => { void onRemoveProfile(profile.id); setConfirmingPerson(null); }}>Delete everything of theirs</button><button className="text-button" onClick={() => setConfirmingPerson(null)}>Cancel</button></span>
                        : <button className="text-button danger" onClick={() => setConfirmingPerson(profile.id)}>Delete</button>
                    ) : null}
                  </div>
                ))}
              </div>
              <form className="add-person" onSubmit={(event) => { event.preventDefault(); if (newPerson.trim()) { void onAddProfile(newPerson.trim()); setNewPerson(""); } }}>
                <input value={newPerson} onChange={(event) => setNewPerson(event.target.value)} placeholder="Add someone (their name)" aria-label="Name of the person to add" maxLength={40} />
                <button className="button secondary" disabled={!newPerson.trim()}>Add</button>
              </form>
            </section>
          ) : null}

          <div className="settings-stats">
            <div><strong>{days}</strong><span>{days === 1 ? "day" : "days"} of diary</span></div>
            <div><strong>{entries}</strong><span>logged {entries === 1 ? "entry" : "entries"}</span></div>
            <div><strong>{state.customFoods.length}</strong><span>your foods</span></div>
            <div><strong>{state.userMeals.length}</strong><span>your meals</span></div>
            <div><strong>{state.weights.length}</strong><span>weigh-ins</span></div>
          </div>

          <section className="settings-block">
            <h3>Back up</h3>
            <p>Downloads everything above as one file — diary, your foods, your meals, weigh-ins and targets. Keep it somewhere outside this browser.</p>
            <button className="button primary" onClick={download}>Download backup</button>
          </section>

          <section className="settings-block">
            <h3>Restore</h3>
            <p>Loads a backup file. It <strong>merges</strong> into what is here — days, foods, meals and weigh-ins are combined, and nothing currently logged is deleted. Anything you deleted here stays deleted rather than reappearing.</p>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(event) => { void chooseFile(event.target.files?.[0] ?? null); event.target.value = ""; }} />
            <button className="button secondary" onClick={() => fileRef.current?.click()}>Choose a backup file…</button>
            {error ? <p className="settings-error" role="alert">{error}</p> : null}
          </section>

          <section className="settings-block settings-danger">
            <h3>Delete everything</h3>
            <p>
              Removes every diary day, food, meal, weigh-in and target from this browser. There is
              no Undo for this one. Download a backup first if there is any chance you want it back —
              a backup restores normally afterwards.
            </p>
            {clearing ? (
              <div className="danger-confirm">
                <label htmlFor="confirm-delete">Type <b>DELETE</b> to confirm</label>
                <input id="confirm-delete" value={confirmText} onChange={(event) => setConfirmText(event.target.value)} autoComplete="off" placeholder="DELETE" aria-label="Type DELETE to confirm" />
                <div><button className="button danger" disabled={confirmText.trim() !== "DELETE"} onClick={onClearAll}>Delete everything</button><button className="text-button" onClick={() => { setClearing(false); setConfirmText(""); }}>Cancel</button></div>
              </div>
            ) : (
              <button className="button danger" onClick={() => setClearing(true)}>Delete everything…</button>
            )}
          </section>

          <section className="settings-block settings-truth">
            <h3>Where this is stored</h3>
            <p>
              This browser keeps a local working copy under this exact address. When the status
              above says it is saved on the Mac Mini, it is also stored there and shared between
              connected devices. Clearing browser data removes this browser copy; a downloaded
              backup remains a useful independent safety copy.
            </p>
          </section>
        </div>
      </section>
    </div>
  );
}

/**
 * What a single Undo would put back. A deleted diary entry has to remember which
 * day and which position it came from; everything else is restored whole.
 */
type PendingUndo =
  | { kind: "log"; dayKey: string; entry: SavedLogEntry; index: number }
  | { kind: "record"; record: RemovedRecord };

/**
 * The last line of defence between a rendering bug and a blank white screen.
 *
 * On 2026-08-30 a single call to an API that does not exist outside a secure
 * context took down the entire app: no message, no recovery, just a blank page
 * on every phone. React unmounts the whole tree when a render throws and
 * nothing catches it, so the *absence* of this boundary is what turned a small
 * bug into a total outage.
 *
 * It deliberately does not try to be clever. It says what happened in plain
 * English, states that logged food is safe (it is — the diary is written to
 * storage and the Mac Mini as it happens, not on unmount), and offers a reload.
 */
class AppErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    // The only place this is recoverable from, so it must never be swallowed.
    console.error("[nourish] the app stopped rendering:", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="app-crash" role="alert">
        <div className="app-crash-card">
          <span className="eyebrow">Nourish hit a problem</span>
          <h1>Something on this screen stopped working.</h1>
          <p>Your logged food is safe — every entry is saved as you add it, on this device and on the Mac Mini. Nothing has been lost.</p>
          <p className="app-crash-detail">{this.state.error.message}</p>
          <button className="button lime full" onClick={() => window.location.reload()}>Reload Nourish</button>
        </div>
      </div>
    );
  }
}

export default function Home() {
  return <AppErrorBoundary><NourishApp /></AppErrorBoundary>;
}

function NourishApp() {
  const [clock, setClock] = useState(() => getBangaloreClock(new Date()));
  const [area, setArea] = useState<Area>("track");
  const [trackView, setTrackView] = useState<TrackView>("today");
  const [planView, setPlanView] = useState<PlanView>("items");
  const [foodDialog, setFoodDialog] = useState(false);
  const [foodDialogSelection, setFoodDialogSelection] = useState<Food | null>(null);
  const [foodDialogMealSelection, setFoodDialogMealSelection] = useState<UserMeal | null>(null);
  const [editingFoodIndex, setEditingFoodIndex] = useState<number | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Non-null while Plan’s food editor is open; `initial` null means creating. */
  const [planFoodEditor, setPlanFoodEditor] = useState<{ initial: Food | null; initialName?: string; copying?: boolean } | null>(null);
  /** Non-null while Plan’s meal builder is open; `initial` null means creating. */
  const [planMealBuilder, setPlanMealBuilder] = useState<{ initial: UserMeal | null; copying?: boolean } | null>(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | null>(null);
  const [storageLoaded, setStorageLoaded] = useState(false);
  /**
   * Which profile the diary currently in `saved` actually belongs to.
   *
   * Every read, write and sync is gated on this matching the profile in view.
   * Without it there is a window right after switching person where `saved` still
   * holds the previous diary while the storage keys and the sync target have
   * already moved — and in that window the app writes one person's food into
   * another person's diary, on the device and on the server. That is not a
   * cosmetic glitch; it is the exact thing separate profiles exist to prevent.
   */
  const [loadedProfile, setLoadedProfile] = useState<string | null>(null);
  const [cardIqImport, setCardIqImport] = useState<CardIqFoodImport | null>(null);
  const [saved, setSaved] = useState<SavedNutritionState>(emptyNutritionState);
  const [saveFailed, setSaveFailed] = useState(false);
  /** Which person's diary is open. Persisted so a phone reopens where it left off. */
  const [profileId, setProfileId] = useState<string>(DEFAULT_PROFILE_ID);
  const [profiles, setProfiles] = useState<DiaryProfile[] | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("unknown");
  /** Bumped after a failed/offline save so unchanged local work gets another route to the Mini. */
  const [syncRetry, setSyncRetry] = useState(0);
  /** Which logIds have a photo, per the diary database. Live-only: never persisted, never merged, refreshed on every pull. */
  const [photoIndex, setPhotoIndex] = useState<PhotoIndex>({});
  /** Applied the moment an upload/delete succeeds, so the thumbnail appears without waiting on the next sync. */
  const updatePhotoIndex = (logId: string, meta: LogPhotoMeta | null) => {
    setPhotoIndex((current) => {
      if (!meta) {
        if (!(logId in current)) return current;
        const { [logId]: _removed, ...rest } = current;
        return rest;
      }
      return { ...current, [logId]: meta };
    });
  };
  /** The revision this device last agreed with the server on, for optimistic concurrency. */
  const revisionRef = useRef(0);
  const pushTimer = useRef<number | null>(null);
  /** The live diary, readable from inside async work without making it a dependency. */
  const savedRef = useRef<SavedNutritionState>(emptyNutritionState());
  /** The exact object last accepted by the server, so an unchanged diary is not re-sent. */
  const lastPushedRef = useRef<SavedNutritionState | null>(null);
  const storageKeys = nutritionStorageKeys(profileId);
  const activeProfile = profiles?.find((profile) => profile.id === profileId) ?? null;
  const profileName = activeProfile?.name ?? (profileId === DEFAULT_PROFILE_ID ? "Kanwar" : "This person");
  const profileAvatar = profileInitials(profileName);
  const foodCatalog = mergeFoodCatalog(baseLogFoods, saved.customFoods);
  const legacyMeals: UserMeal[] = saved.customFoods.filter((food) => food.category === "Meal").map((food) => ({
    id: `legacy-${food.id}`,
    name: food.name,
    createdAt: "2026-08-13",
    components: [{ ...food, id: `legacy-item-${food.id}`, brand: "Legacy", category: "Product" }],
  }));
  const logMeals = [...saved.userMeals, ...legacyMeals, ...builtInUserMeals];
  /** Undoable messages hold much longer: a 2.6s window is too short to click. */
  const notify = (message: string, holdMs = 2600) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => {
      setToast("");
      toastTimer.current = null;
    }, holdMs);
  };
  // Which person was last open on this device. Read before any diary, because it
  // decides which diary to read.
  useEffect(() => {
    // Deferred like every other load in this file: reading storage during the
    // effect body would set state mid-render and cascade a second pass.
    const timer = window.setTimeout(() => {
      try {
        const remembered = window.localStorage.getItem(PROFILE_STORAGE_KEY);
        if (remembered) setProfileId(remembered);
      } catch {
        // A browser that refuses storage still gets the default profile.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStorageLoaded(false);
      // Newest schema first, then older keys, then the backup — so a corrupted live
      // key recovers instead of presenting an empty diary as if nothing was logged.
      const raw = readStoredNutritionRaw(window.localStorage, storageKeys);
      const restored = parseSavedNutritionState(raw);
      // Stamping ids here rather than in the parser keeps parsing pure, and gets it
      // done before anything can be synced — an unidentified entry cannot be merged.
      const loaded = withLogIds(restored, freshUnique);
      // The ref is updated in the same breath as the state: the sync effects read
      // it, and a ref still pointing at the previous person is how a diary ends up
      // filed under the wrong name.
      savedRef.current = loaded;
      lastPushedRef.current = null;
      revisionRef.current = 0;
      setSaved(loaded);
      // Photos are per-profile and live-fetched; the previous person's index must not
      // linger on screen while the new person's diary is still loading.
      setPhotoIndex({});
      setLoadedProfile(profileId);
      setStorageLoaded(true);
      // Discarding a damaged record is right — guessing at it would corrupt
      // totals — but doing it silently is not. KP gets told his diary shrank.
      if (restored.rejected > 0) {
        window.setTimeout(() => notify(`${restored.rejected} damaged saved ${restored.rejected === 1 ? "record" : "records"} could not be restored`, 8000), 0);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [profileId, storageKeys.live]);

  /**
   * Fold in whatever the Mac Mini already holds for this person, once, on open.
   *
   * Local first, server second, and the merge keeps both — so opening the app on
   * a second phone adds to the diary rather than replacing either copy.
   */
  useEffect(() => {
    // Never sync a diary that belongs to whoever was on screen a moment ago.
    if (!storageLoaded || loadedProfile !== profileId) return;
    let cancelled = false;
    void (async () => {
      setSyncStatus("syncing");
      const available = await fetchProfiles();
      if (cancelled) return;
      setProfiles(available);
      if (!available) {
        setSyncStatus("local-only");
        return;
      }
      const pulled = await pullDiary(profileId, savedRef.current);
      if (cancelled) return;
      if (pulled.state) {
        setSaved(pulled.state);
        revisionRef.current = pulled.revision ?? 0;
      }
      if (pulled.photos) setPhotoIndex(pulled.photos);
      setSyncStatus(pulled.status);
    })();
    return () => { cancelled = true; };
  }, [storageLoaded, loadedProfile, profileId, syncRetry]);

  /**
   * Offline work stays dirty until the host confirms it. A retry must not depend
   * on another edit: someone may log breakfast once, close nothing, and expect
   * the Mini to catch up when it wakes ten seconds later.
   */
  useEffect(() => {
    if (!storageLoaded || loadedProfile !== profileId || !["local-only", "failed", "conflict"].includes(syncStatus)) return;
    const timer = window.setTimeout(() => setSyncRetry((attempt) => attempt + 1), 10_000);
    return () => window.clearTimeout(timer);
  }, [syncStatus, storageLoaded, loadedProfile, profileId, syncRetry]);
  useEffect(() => {
    // Pure external-system sync: the diary is the source of truth and this mirrors it to
    // storage. Only today's slice is ever rewritten, so earlier days survive midnight.
    // Same guard: mid-switch, these keys belong to the new person and `saved` does not.
    if (!storageLoaded || loadedProfile !== profileId) return;
    try {
      // Mirror the newest successful payload, so even the first real log has a
      // recoverable copy if the live key is later corrupted.
      writeStoredNutritionState(window.localStorage, saved, storageKeys);
    } catch {
      // A persistent banner, not a toast that disappears: if the diary has stopped being
      // written, KP must keep seeing that until it is fixed. Deferred so the effect body
      // does not set state synchronously.
      window.setTimeout(() => setSaveFailed(true), 0);
    }
  }, [saved, storageLoaded, loadedProfile, profileId, storageKeys]);

  /**
   * Push up shortly after things stop changing.
   *
   * Debounced rather than immediate because logging a meal is several state
   * changes in a row (pick, adjust, add) and each one is not worth a round trip.
   * Local storage is already written synchronously above, so nothing is at risk
   * while this waits — the delay costs freshness on the other device, never data.
   */
  useEffect(() => {
    savedRef.current = saved;
    // Nothing to send, and no diary database to send it to, are both normal.
    if (!storageLoaded || loadedProfile !== profileId || profiles === null || lastPushedRef.current === saved) return;
    if (pushTimer.current !== null) window.clearTimeout(pushTimer.current);
    let cancelled = false;
    pushTimer.current = window.setTimeout(() => {
      pushTimer.current = null;
      const outgoing = savedRef.current;
      void (async () => {
        setSyncStatus("syncing");
        const result = await pushDiary(profileId, outgoing, revisionRef.current);
        if (cancelled) return;
        if (result.revision !== undefined) revisionRef.current = result.revision;
        // Only the host's success response proves this exact object is durable.
        // Offline/error/conflict results deliberately stay dirty for the retry effect.
        if (result.status === "synced") lastPushedRef.current = result.state ?? outgoing;
        // A merge that came back from a conflict has to be adopted, or this device
        // keeps arguing with a server that has already moved past it.
        if (result.state && result.state !== outgoing) setSaved(result.state);
        setSyncStatus(result.status);
      })();
    }, 1200);
    return () => {
      cancelled = true;
      if (pushTimer.current !== null) window.clearTimeout(pushTimer.current);
    };
  }, [saved, storageLoaded, loadedProfile, profileId, profiles]);
  useEffect(() => {
    const timer = window.setInterval(() => setClock(getBangaloreClock(new Date())), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let active = true;
    fetch(`${BASE_PATH}/cardiq-food-import.json`)
      .then((response) => response.ok ? response.json() : null)
      // Classification and matching are re-applied here rather than trusted from the file,
      // so a matcher fix reaches KP without re-running the cardIQ import.
      .then((value: unknown) => { if (active && isCardIqFoodImport(value)) setCardIqImport(refineCardIqImport(value)); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  // Quick add is ordered by how often KP actually buys the thing, then by how recently.
  // The snapshot's own order is by purchase date, which surfaced whatever happened to be
  // bought last — sugar ahead of milk — rather than what he reaches for.
  const cardIqQuickFoods = (cardIqImport?.items ?? [])
    .flatMap((item) => {
      const food = item.matchedFoodId ? foodCatalog.find((candidate) => candidate.id === item.matchedFoodId) : null;
      return food ? [{ food, orderCount: item.orderCount, lastOrdered: item.lastOrdered }] : [];
    })
    // Repeat buys of the same food across stores are one entry, keeping the combined count.
    .reduce((unique: Array<{ food: Food; orderCount: number; lastOrdered: string }>, entry) => {
      const existing = unique.find((candidate) => candidate.food.id === entry.food.id);
      if (existing) {
        existing.orderCount += entry.orderCount;
        if (entry.lastOrdered > existing.lastOrdered) existing.lastOrdered = entry.lastOrdered;
        return unique;
      }
      return [...unique, { ...entry }];
    }, [])
    .sort((a, b) => b.orderCount - a.orderCount || b.lastOrdered.localeCompare(a.lastOrdered))
    .map((entry) => entry.food);
  const quickFoods = cardIqQuickFoods.length ? cardIqQuickFoods : foodCatalog.filter((food) => food.common);
  const entries = restoreDayEntries(saved, clock.dayKey, foodCatalog);
  const extras = entries.map((entry) => entry.food);
  const undoRef = useRef<PendingUndo | null>(null);
  const foodPhotoCleanupTimers = useRef(new Map<string, number>());
  const logPhotoCleanupTimers = useRef(new Map<string, number>());
  const scheduleLogPhotoCleanup = (logId: string) => {
    const prior = logPhotoCleanupTimers.current.get(logId);
    if (prior !== undefined) window.clearTimeout(prior);
    const timer = window.setTimeout(() => {
      logPhotoCleanupTimers.current.delete(logId);
      void deleteLogPhoto(profileId, logId).then((removed) => { if (removed) updatePhotoIndex(logId, null); });
    }, 10_000);
    logPhotoCleanupTimers.current.set(logId, timer);
  };
  const cancelLogPhotoCleanup = (logId: string | undefined) => {
    if (!logId) return;
    const timer = logPhotoCleanupTimers.current.get(logId);
    if (timer !== undefined) window.clearTimeout(timer);
    logPhotoCleanupTimers.current.delete(logId);
  };
  const planned = restorePlanEntries(saved, foodCatalog);
  const totals = sumLoggedNutrition(extras, { calories: 0, protein: 0, carbs: 0, fat: 0 });
  const calories = totals.calories;
  const macros = { protein: totals.protein, carbs: totals.carbs, fat: totals.fat };
  // History excludes today, which is still being written and is already shown in full on Today.
  const history = summariseHistory(saved.days, foodCatalog).filter((day) => day.dayKey !== clock.dayKey);
  const targets = saved.targets ?? DEFAULT_TARGETS;
  const targetsAreDefaults = saved.targets === null;
  const saveTargets = (next: TargetValues) => {
    setSaved((current) => ({ ...current, targets: { ...next, updatedAt: nextTargetEditTime(current.targets?.updatedAt) } }));
    notify("Daily targets updated · saving to the Mac Mini…");
  };
  const setTodayLogs = (update: (logs: SavedLogEntry[]) => SavedLogEntry[]) => {
    setSaved((current) => withDayLogs(current, clock.dayKey, update(logsForDay(current, clock.dayKey))));
  };
  const setPlanned = (update: (entries: PlannedEntry[]) => PlannedEntry[]) => {
    setSaved((current) => ({ ...current, planned: update(restorePlanEntries(current, mergeFoodCatalog(baseLogFoods, current.customFoods))).map((entry) => ({ id: entry.id, kind: entry.kind })) }));
  };

  const saveCustomFood = (food: Food) => {
    if (!isFoodDetailsValid(food)) return;
    setSaved((current) => ({ ...current, customFoods: [...current.customFoods.filter((candidate) => candidate.id !== food.id), food] }));
    notify(`${foodLabel(food)} saved to My Foods`);
  };
  /**
   * Plan's create/edit lands in the same customFoods list Track writes to, so a
   * food added while planning is immediately loggable and an edit made while
   * logging shows up in Plan.
   */
  const savePlanFood = (draft: Food, isNew: boolean) => {
    const food = isNew ? createCustomFood({ ...draft, category: draft.category, imageUrl: draft.imageUrl, conversions: draft.conversions }, freshUnique()) : draft;
    if (!food) {
      notify("That item needs a name, a serving size, and non-negative macros");
      return;
    }
    saveCustomFood(food);
    setPlanFoodEditor(null);
  };
  /**
   * Merge a backup into the live diary. Deliberately additive: for anything that
   * collides, what is already here wins, and nothing currently logged is removed.
   * Restoring a stale file should never be able to undo today's work — the worst
   * it can do is add days KP no longer has.
   */
  const importBackup = (restored: SavedNutritionState, filename: string) => {
    const merged = mergeNutritionBackup(saved, restored);
    setSaved(merged.state);
    setSettingsOpen(false);
    const added = Object.values(merged.added).reduce((sum, count) => sum + count, 0);
    const conflicts = Object.values(merged.collisions).reduce((sum, count) => sum + count, 0);
    const skipped = Object.values(merged.skippedAtCapacity).reduce((sum, count) => sum + count, 0);
    notify(`Restored from ${filename} · ${added} new ${added === 1 ? "record" : "records"} added${conflicts ? ` · ${conflicts} ${conflicts === 1 ? "conflict kept" : "conflicts kept"} current` : ""}${skipped ? ` · ${skipped} ${skipped === 1 ? "record did" : "records did"} not fit` : ""}`, 8000);
  };

  const saveWeight = (entry: WeightEntry) => {
    setSaved((current) => ({ ...current, weights: upsertWeightEntry(current.weights, entry) }));
    notify(`Weight saved · ${entry.kg.toFixed(1)} kg`);
  };

  const nav = area === "track" ? trackNav : planNav;
  const activeView = area === "track" ? trackView : planView;
  const addFood = (food: Food, logId?: string) => {
    const isEdit = editingFoodIndex !== null;
    if (wouldDropOldestDay(saved, clock.dayKey)) notify(`Diary is full at ${MAX_STORED_DAYS} days — the oldest day will be removed`);
    const editLogIndex = isEdit && editingFoodIndex !== null ? entries[editingFoodIndex]?.logIndex : undefined;
    // A stable logId is what a photo attached in the dialog is keyed by, so it must
    // survive onto the actual saved entry — never be left to withLogIds to backfill later.
    const finalLogId = logId ?? (isEdit ? entries[editingFoodIndex ?? -1]?.logId : undefined) ?? freshUnique();
    const entry: SavedLogEntry = { ...foodToLogEntry(food), logId: finalLogId };
    setTodayLogs((logs) => isEdit ? logs.map((current, index) => index === editLogIndex ? entry : current) : [...logs, entry]);
    // An edit is finished when it is applied. A new entry is not: a real plate is several
    // foods, so the logger stays open and KP closes it when the meal is fully recorded.
    if (isEdit) {
      setFoodDialog(false);
      setFoodDialogSelection(null);
      setFoodDialogMealSelection(null);
      setEditingFoodIndex(null);
    }
    notify(`${food.name} ${isEdit ? "updated" : "added"} · ${Math.round(food.calories)} kcal`);
  };
  const addMeal = (meal: UserMeal, logId?: string) => {
    const isEdit = editingFoodIndex !== null;
    if (wouldDropOldestDay(saved, clock.dayKey)) notify(`Diary is full at ${MAX_STORED_DAYS} days — the oldest day will be removed`);
    const editLogIndex = isEdit && editingFoodIndex !== null ? entries[editingFoodIndex]?.logIndex : undefined;
    const finalLogId = logId ?? (isEdit ? entries[editingFoodIndex ?? -1]?.logId : undefined) ?? freshUnique();
    const entry: SavedLogEntry = { ...mealToLogEntry(meal, meal.id.startsWith("builtin-") ? "Reference" : "Personal"), logId: finalLogId };
    setTodayLogs((logs) => isEdit ? logs.map((current, index) => index === editLogIndex ? entry : current) : [...logs, entry]);
    if (isEdit) {
      setFoodDialog(false);
      setFoodDialogSelection(null);
      setFoodDialogMealSelection(null);
      setEditingFoodIndex(null);
    }
    notify(`${meal.name} ${isEdit ? "updated for today" : "added"} · ${Math.round(userMealTotals(meal).calories)} kcal`);
  };
  const saveUserMeal = (meal: UserMeal) => {
    setSaved((current) => ({ ...current, userMeals: upsertUserMeal(current.userMeals, meal) }));
    notify(`${meal.name} saved to Meals`);
  };
  /**
   * Removing anything keeps the removed thing aside so a misclick is one tap from
   * undone. Nothing small asks for confirmation — a modal on every delete makes
   * tidying up a chore, and an Undo that actually works is the better guarantee.
   */
  const deleteLoggedEntry = (dayKey: string, logIndex: number, label: string) => {
    const entry = logsForDay(saved, dayKey)[logIndex];
    if (!entry) return;
    undoRef.current = { kind: "log", dayKey, entry, index: logIndex };
    setSaved((current) => withDayLogs(current, dayKey, logsForDay(current, dayKey).filter((_, index) => index !== logIndex)));
    if (entry.logId) scheduleLogPhotoCleanup(entry.logId);
    notify(`${label} removed · tap Undo to put it back`, 10_000);
  };
  const deleteLoggedFood = (index: number) => {
    const removed = entries[index];
    if (!removed || removed.logIndex === undefined) return;
    deleteLoggedEntry(clock.dayKey, removed.logIndex, removed.meal?.name ?? foodLabel(removed.food));
  };
  /** Deletes a saved food, meal, weigh-in or whole day, and remembers the deletion. */
  const deleteRecord = (kind: RemovableKind, id: string, label: string) => {
    const outcome = removeRecord(saved, kind, id);
    if (!outcome.removed) return;
    undoRef.current = { kind: "record", record: outcome.removed };
    setSaved(outcome.state);
    if (outcome.removed.kind === "customFood") {
      const photoKey = foodPhotoKeyFromUrl(outcome.removed.food.imageUrl);
      if (photoKey) {
        const prior = foodPhotoCleanupTimers.current.get(photoKey);
        if (prior !== undefined) window.clearTimeout(prior);
        const timer = window.setTimeout(() => {
          foodPhotoCleanupTimers.current.delete(photoKey);
          void deleteFoodPhoto(profileId, photoKey);
        }, 10_000);
        foodPhotoCleanupTimers.current.set(photoKey, timer);
      }
    }
    if (outcome.removed.kind === "day") {
      for (const entry of outcome.removed.day.logs) if (entry.logId) scheduleLogPhotoCleanup(entry.logId);
    }
    notify(`${label} deleted · tap Undo to put it back`, 10_000);
  };
  const undoDelete = () => {
    const pending = undoRef.current;
    if (!pending) return;
    if (pending.kind === "log") {
      cancelLogPhotoCleanup(pending.entry.logId);
      setSaved((current) => withDayLogs(current, pending.dayKey, (() => {
        const logs = [...logsForDay(current, pending.dayKey)];
        logs.splice(Math.min(pending.index, logs.length), 0, pending.entry);
        return logs;
      })()));
    } else {
      if (!canRestoreRecord(saved, pending.record)) {
        notify("Undo is ready, but your saved items are full. Make room, then tap Undo — nothing was removed to make space.", 10_000);
        return;
      }
      if (pending.record.kind === "customFood") {
        const photoKey = foodPhotoKeyFromUrl(pending.record.food.imageUrl);
        const timer = photoKey ? foodPhotoCleanupTimers.current.get(photoKey) : undefined;
        if (photoKey && timer !== undefined) {
          window.clearTimeout(timer);
          foodPhotoCleanupTimers.current.delete(photoKey);
        }
      }
      if (pending.record.kind === "day") {
        for (const entry of pending.record.day.logs) cancelLogPhotoCleanup(entry.logId);
      }
      setSaved((current) => restoreRecord(current, pending.record));
    }
    undoRef.current = null;
    notify("Put back");
  };
  /**
   * The one genuinely destructive control in the app, so it is the one place that
   * insists KP types the word rather than offering an Undo he might not reach in time.
   */
  /**
   * Open a different person's diary. Their entries live under their own storage
   * keys and their own row in the database, so this swaps the whole diary rather
   * than filtering one — nothing of theirs can leak into a total of KP's.
   */
  const switchProfile = (id: string) => {
    if (id === profileId) return;
    if (pushTimer.current !== null) {
      window.clearTimeout(pushTimer.current);
      pushTimer.current = null;
    }
    lastPushedRef.current = null;
    undoRef.current = null;
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, id);
    } catch {
      // Not remembering which profile was open is a small loss, not a reason to refuse.
    }
    setProfileId(id);
    setSettingsOpen(false);
    notify(`Now showing ${profiles?.find((profile) => profile.id === id)?.name ?? id}’s diary`);
  };
  const addProfile = async (name: string) => {
    const id = toProfileId(name);
    const created = await createProfile(id, name);
    if (!created) {
      notify("Could not add that person — the Mac Mini did not accept it");
      return;
    }
    setProfiles(await fetchProfiles());
    notify(`${created.name} added · switch to their diary from Settings`);
  };
  const removeProfile = async (id: string) => {
    const name = profiles?.find((profile) => profile.id === id)?.name ?? id;
    if (!await deleteRemoteProfile(id)) {
      notify("Could not remove that person from the Mac Mini");
      return;
    }
    setProfiles(await fetchProfiles());
    if (id === profileId) switchProfile(DEFAULT_PROFILE_ID);
    notify(`${name} and everything they logged has been deleted`, 6000);
  };
  const renameActiveProfile = async (id: string, name: string) => {
    if (!await renameProfile(id, name)) {
      notify("Could not rename that person");
      return;
    }
    setProfiles(await fetchProfiles());
    notify(`Renamed to ${name}`);
  };
  const clearEverything = () => {
    setSaved((current) => clearAllUserData(current));
    undoRef.current = null;
    setSettingsOpen(false);
    notify("Everything deleted. Nourish is back to a blank diary.", 8000);
  };
  const openFoodLogger = (food: Food | null = null, editIndex: number | null = null, meal: UserMeal | null = null) => {
    setFoodDialogSelection(food);
    setFoodDialogMealSelection(meal);
    setEditingFoodIndex(editIndex);
    setFoodDialog(true);
  };
  const addItemToPlan = (food: Food) => {
    setPlanned((value) => [...value, planEntryFromFood(food)]);
    notify(`${food.name} added to today’s draft`);
  };
  const addMealToPlan = (meal: Recipe) => {
    setPlanned((value) => [...value, planEntryFromMeal(meal)]);
    notify(`${meal.name} added to today’s draft`);
  };
  const removeFromPlan = (index: number) => setPlanned((value) => value.filter((_, itemIndex) => itemIndex !== index));
  const switchArea = (next: Area) => {
    setArea(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const switchView = (id: PlanView | TrackView) => {
    if (area === "track") setTrackView(id as TrackView);
    else setPlanView(id as PlanView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderContent = () => {
    if (area === "track") {
      if (trackView === "today") return <TodayView clock={clock} profileName={profileName} calories={calories} macros={macros} entries={entries} quickFoods={quickFoods} weights={saved.weights} hasCardIqImport={cardIqImport !== null} targets={targets} targetsAreDefaults={targetsAreDefaults} profileId={profileId} photoIndex={photoIndex} onLog={() => openFoodLogger()} onAdd={(food) => openFoodLogger(food)} onEdit={(index) => openFoodLogger(entries[index]?.food ?? null, index, entries[index]?.meal ?? null)} onDelete={deleteLoggedFood} onSaveWeight={saveWeight} onDeleteWeight={(date) => deleteRecord("weight", date, `The ${date} weigh-in`)} onOpenMeals={() => { setArea("plan"); setPlanView("meals"); window.scrollTo({ top: 0, behavior: "smooth" }); }} onSaveTargets={saveTargets} />;
      if (trackView === "history") return <HistoryView history={history} clock={clock} targets={targets} entriesFor={(dayKey) => restoreDayEntries(saved, dayKey, foodCatalog)} profileId={profileId} photoIndex={photoIndex} onDeleteEntry={deleteLoggedEntry} onDeleteDay={(dayKey) => deleteRecord("day", dayKey, `${dayKey}`)} />;
      if (trackView === "trends") return <TrendsView history={history} targets={targets} />;
      return <PurchasesView cardIqImport={cardIqImport} onAdd={(food) => openFoodLogger(food)} onCreateFromPurchase={(name) => setPlanFoodEditor({ initial: null, initialName: name })} />;
    }
    if (planView === "items") return <ItemsView planned={planned} catalog={foodCatalog} onPlan={addItemToPlan} onRemove={removeFromPlan} onCreate={() => setPlanFoodEditor({ initial: null })} onEdit={(food) => setPlanFoodEditor({ initial: food })} onCopy={(food) => setPlanFoodEditor({ initial: food, copying: true })} onDelete={(food) => deleteRecord("customFood", food.id, foodLabel(food))} />;
    return <MealsView onRecipe={setRecipe} planned={planned} catalog={foodCatalog} userMeals={saved.userMeals} onPlan={addMealToPlan} onPlanFood={addItemToPlan} onRemove={removeFromPlan} onCreateMeal={() => setPlanMealBuilder({ initial: null })} onEditMeal={(meal) => setPlanMealBuilder({ initial: meal })} onCopyMeal={(meal) => setPlanMealBuilder({ initial: meal, copying: true })} onDeleteMeal={(meal) => deleteRecord("userMeal", meal.id, meal.name)} />;
  };

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="brand"><span>N</span><div><strong>Nourish</strong><small>Personal nutrition</small></div></div>
        <div className="area-switch" aria-label="Main sections"><button className={area === "plan" ? "active" : ""} onClick={() => switchArea("plan")}><span>PLAN</span><small>Decide what to eat</small></button><button className={area === "track" ? "active" : ""} onClick={() => switchArea("track")}><span>TRACK</span><small>See how you’re doing</small></button></div>
        <nav className="side-nav" aria-label={`${area} navigation`}>{nav.map((item) => <button key={item.id} className={activeView === item.id ? "active" : ""} onClick={() => switchView(item.id)}><i>{item.icon}</i><span>{item.label}</span></button>)}</nav>
        <div className="sidebar-footer"><span className="kp-avatar">{profileAvatar}</span><div><strong>{profileName}</strong><small>{targetsAreDefaults ? "Set personal targets" : `${targets.calories.toLocaleString("en-IN")} kcal target`}</small></div><button aria-label="Open settings" onClick={() => setSettingsOpen(true)}>•••</button></div>
      </aside>
      <div className="mobile-topbar"><div className="brand"><span>N</span><strong>Nourish</strong></div><div className="mobile-area"><button className={area === "plan" ? "active" : ""} onClick={() => switchArea("plan")}>Plan</button><button className={area === "track" ? "active" : ""} onClick={() => switchArea("track")}>Track</button></div><button className="kp-avatar mobile-settings" aria-label={`Open settings for ${profileName}`} onClick={() => setSettingsOpen(true)}><span>{profileAvatar}</span></button></div>
      <div className="mobile-subnav">{nav.map((item) => <button key={item.id} className={activeView === item.id ? "active" : ""} onClick={() => switchView(item.id)}>{item.label}</button>)}</div>
      <main className="workspace">
        {saveFailed ? <div className="save-warning" role="alert"><strong>Nourish cannot save to this browser.</strong><span>Anything you log now will be lost when you close the tab. This usually means private browsing or a full storage quota.</span></div> : null}
        <div className={`persistence-status ${syncStatus}`} role="status" aria-live="polite"><i aria-hidden="true" /><span><strong>{describeSyncStatus(syncStatus, profileName)}</strong>{syncStatus === "synced" ? " Every change is stored outside app releases." : syncStatus === "syncing" ? " Your browser copy is already safe while this finishes." : syncStatus === "unknown" ? " Connecting to the durable diary…" : " Keep this tab open; Nourish retries automatically."}</span></div>
        {renderContent()}
      </main>
      {area === "track" ? <button className="mobile-log-button" onClick={() => openFoodLogger()}>＋ Log food</button> : null}
      {foodDialog ? <FoodDialog initialFood={foodDialogSelection} initialMeal={foodDialogMealSelection} editing={editingFoodIndex !== null} editingLogId={editingFoodIndex !== null ? entries[editingFoodIndex]?.logId ?? null : null} catalog={foodCatalog} meals={logMeals} dayKey={clock.dayKey} profileId={profileId} photoIndex={photoIndex} onClose={() => { setFoodDialog(false); setFoodDialogSelection(null); setFoodDialogMealSelection(null); setEditingFoodIndex(null); }} onAdd={addFood} onAddMeal={addMeal} onSaveFood={saveCustomFood} onSaveMeal={saveUserMeal} onPhotoChange={updatePhotoIndex} /> : null}
      <RecipeDrawer recipe={recipe} onClose={() => setRecipe(null)} onPlan={addMealToPlan} />
      {settingsOpen ? <SettingsPanel state={saved} dayKey={clock.dayKey} onClose={() => setSettingsOpen(false)} onImport={importBackup} onClearAll={clearEverything} profiles={profiles} profileId={profileId} activeProfile={activeProfile} syncStatus={syncStatus} onSwitchProfile={switchProfile} onAddProfile={addProfile} onRenameProfile={renameActiveProfile} onRemoveProfile={removeProfile} /> : null}
      {planFoodEditor ? <PlanFoodEditor initial={planFoodEditor.initial} initialName={planFoodEditor.initialName} copying={planFoodEditor.copying} profileId={profileId} onClose={() => setPlanFoodEditor(null)} onSave={savePlanFood} /> : null}
      {planMealBuilder ? <PlanMealBuilder initial={planMealBuilder.initial} copying={planMealBuilder.copying} catalog={foodCatalog} dayKey={clock.dayKey} onClose={() => setPlanMealBuilder(null)} onSave={(meal) => { saveUserMeal(meal); setPlanMealBuilder(null); }} /> : null}
      <div className={`toast ${toast ? "visible" : ""}`} role="status" aria-live="polite"><i>✓</i><span>{toast}</span>{toast.includes("tap Undo") ? <button className="toast-undo" onClick={undoDelete}>Undo</button> : null}</div>
    </div>
  );
}
