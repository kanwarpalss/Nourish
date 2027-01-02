"use client";

/** The Track area: Today, History, Trends, Purchases, and the weight card. */

import { useEffect, useState, type CSSProperties } from "react";
import { type CardIqFoodImport } from "./cardiq-food";
import { type UserMeal } from "./logging-session";
import { photoUrl, type LogPhotoMeta } from "./log-photos";
import { logsForDay, MAX_TARGET_VALUE, type SavedNutritionState, type SavedTargets, type WeightEntry } from "./local-nutrition-state";
import { DEFAULT_TARGETS, resolveLoggedFood, summariseTrend, type DaySummary } from "./day-history";
import { getEnergyRunway, type DashboardClock } from "./prototype-logic";
import { type MacroKey, type Food, type TargetValues, foods, suggestedMeal, baseLogFoods, foodLabel, fiberLabel, templateComponent, formatShortDate, MacroBar, SectionHeading } from "./food-view";

type LoggedDisplayEntry = { food: Food; logIndex: number; meal: UserMeal | null; logId?: string };
export type PhotoIndex = Record<string, LogPhotoMeta>;

function legacyMealSnapshot(food: Food, dayKey: string): UserMeal {
  const knownComponents = (food.components ?? []).flatMap((component) => {
    const item = templateComponent(component.foodId, component.amount);
    return item ? [item] : [];
  });
  return {
    id: `legacy-log-${food.id}`,
    name: food.name,
    createdAt: dayKey,
    components: knownComponents.length > 0 ? knownComponents : [{ ...food, id: `legacy-log-item-${food.id}`, brand: "Legacy", category: "Product" }],
  };
}

export function restoreDayEntries(saved: SavedNutritionState, dayKey: string, catalog: Food[] = baseLogFoods): LoggedDisplayEntry[] {
  return logsForDay(saved, dayKey).flatMap((entry, logIndex) => {
    const food = resolveLoggedFood(entry, catalog);
    const meal = food && (food.category === "Meal" || food.category === "Composite") ? entry.mealSnapshot ?? legacyMealSnapshot(food, dayKey) : null;
    return food ? [{ food, logIndex, meal, logId: entry.logId }] : [];
  });
}

/** A small thumbnail with a link to the full photo. View-only — attaching/replacing happens from Edit. */
function EntryPhotoThumb({ profileId, logId, meta }: { profileId: string; logId: string; meta: LogPhotoMeta }) {
  return (
    <a className="entry-photo-thumb" href={photoUrl(profileId, logId)} target="_blank" rel="noreferrer" aria-label="Open the photo of this entry" title={`Photographed ${new Date(meta.createdAt).toLocaleString()}`}>
      <img src={photoUrl(profileId, logId)} alt="" loading="lazy" />
    </a>
  );
}

function TargetEditor({ profileName, targets, isDefault, onSave, onCancel }: { profileName: string; targets: SavedTargets; isDefault: boolean; onSave: (next: TargetValues) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState({ calories: String(targets.calories), protein: String(targets.protein), carbs: String(targets.carbs), fat: String(targets.fat) });
  const fields: Array<{ key: keyof typeof draft; label: string; suffix: string }> = [
    { key: "calories", label: "Daily energy", suffix: "kcal" },
    { key: "protein", label: "Protein", suffix: "g" },
    { key: "carbs", label: "Carbs", suffix: "g" },
    { key: "fat", label: "Fat", suffix: "g" },
  ];
  const parsed = { calories: Number(draft.calories), protein: Number(draft.protein), carbs: Number(draft.carbs), fat: Number(draft.fat) };
  const valid = Object.values(parsed).every((value) => Number.isFinite(value) && value > 0 && value <= MAX_TARGET_VALUE);
  // Shown so KP can see whether the macro grams he typed actually add up to the energy he typed.
  const macroEnergy = parsed.protein * 4 + parsed.carbs * 4 + parsed.fat * 9;
  const drift = valid ? Math.round(macroEnergy - parsed.calories) : 0;
  return (
    <section className="target-editor surface-card">
      <div className="target-filters-head">
        <div><span className="eyebrow">Daily targets for {profileName}</span><h2>{isDefault ? "Replace the placeholders with personal targets" : "Change energy or macros at any time"}</h2></div>
        <button className="text-button" onClick={onCancel}>Cancel</button>
      </div>
      <div className="target-fields">
        {fields.map((field) => (
          <label key={field.key}>
            <span>{field.label}</span>
            <div><input type="number" min={1} max={MAX_TARGET_VALUE} inputMode="numeric" value={draft[field.key]} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} /><i>{field.suffix}</i></div>
          </label>
        ))}
      </div>
      <p className={`target-drift ${Math.abs(drift) > 100 ? "warn" : ""}`}>
        {valid ? `Those macros come to ${Math.round(macroEnergy).toLocaleString("en-IN")} kcal, ${drift === 0 ? "exactly matching" : `${Math.abs(drift)} kcal ${drift > 0 ? "above" : "below"}`} your energy target.` : `Every target must be between 1 and ${MAX_TARGET_VALUE.toLocaleString("en-IN")}.`}
      </p>
      <button className="button lime full" disabled={!valid} onClick={() => onSave(parsed)}>Save targets</button>
    </section>
  );
}

/**
 * Time-proportional spacing (the first cut of this chart) wasted huge width on
 * a handful of entries that merely happened to be calendar-spread — 5 weigh-ins
 * across 23 days forced a 966px scrolling chart for almost no reason, which is
 * exactly the "sticky, fixed scrollable" complaint KP raised. Points are now
 * spaced evenly by index instead: gap between any two adjacent points is
 * exactly `width / (pointCount - 1)`, so as long as the chart is at least
 * `(pointCount - 1) * PX_PER_POINT` wide, no two "72.5"-style labels can ever
 * touch — provable regardless of how the entries are spread in time, and
 * driven by how many points there are, not by how far apart they happen to
 * fall. The trade-off, same as most consumer weight trackers (Apple Health,
 * MyFitnessPal): the x-axis reads as "entry order", not literal calendar time,
 * so a two-day gap and a two-month gap between weigh-ins render the same
 * width apart. For a personal weight trend that is the right trade — the
 * shape and the exact numbers are what matter, not pixel-accurate spacing.
 */
const WEIGHT_CHART_PX_PER_POINT = 42;
// However few points there are, the chart still fills a normal dialog's width
// rather than rendering small and stranded on the left.
const WEIGHT_CHART_MIN_WIDTH = 600;
const WEIGHT_CHART_HEIGHT = 140;

/** Filters scope the chart only — the full entry list below always shows everything. */
const WEIGHT_CHART_RANGES = [
  { label: "1W", days: 7 },
  { label: "1M", days: 30 },
  { label: "6M", days: 182 },
  { label: "1Y", days: 365 },
  { label: "All", days: null },
] as const;
type WeightChartRangeLabel = (typeof WEIGHT_CHART_RANGES)[number]["label"];

function weightEntriesInRange(entries: WeightEntry[], days: number | null) {
  if (days === null || entries.length === 0) return entries;
  const cutoff = Date.parse(`${entries.at(-1)?.date}T00:00:00.000Z`) - days * 86_400_000;
  return entries.filter((entry) => Date.parse(`${entry.date}T00:00:00.000Z`) >= cutoff);
}

function weightChartLayout(entries: WeightEntry[], height: number) {
  const width = Math.max(WEIGHT_CHART_MIN_WIDTH, (entries.length - 1) * WEIGHT_CHART_PX_PER_POINT);
  const kgValues = entries.map((entry) => entry.kg);
  const minimum = Math.min(...kgValues);
  const maximum = Math.max(...kgValues);
  const points = entries.map((entry, index) => ({
    ...entry,
    x: entries.length === 1 ? width / 2 : Math.round((index / (entries.length - 1)) * width * 100) / 100,
    y: maximum === minimum ? height / 2 : Math.round((height - ((entry.kg - minimum) / (maximum - minimum)) * height) * 100) / 100,
  }));
  return { width, points, minimum, maximum };
}

/** The full trend chart, opened "as needed" rather than living inline — see WeightCard. */
function WeightTrendDialog({ entries, onDelete, onClose }: { entries: WeightEntry[]; onDelete: (date: string) => void; onClose: () => void }) {
  const [range, setRange] = useState<WeightChartRangeLabel>("1M");
  const rangeDays = WEIGHT_CHART_RANGES.find((option) => option.label === range)?.days ?? null;
  const inRange = weightEntriesInRange(entries, rangeDays);
  const height = WEIGHT_CHART_HEIGHT;
  const { width, points, minimum, maximum } = weightChartLayout(inRange, height);
  const linePoints = points.map((point) => `${point.x},${point.y}`).join(" ");
  const areaPoints = points.length > 1 ? `0,${height} ${linePoints} ${width},${height}` : "";
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="food-dialog weight-trend-dialog" role="dialog" aria-modal="true" aria-labelledby="weight-trend-title">
        <header>
          <div><span className="eyebrow">Body weight</span><h2 id="weight-trend-title">Weight trend</h2></div>
          <button className="close-button" onClick={onClose} aria-label="Close weight trend">×</button>
        </header>
        <div className="weight-trend-body">
          <div className="weight-chart-controls">
            <span className="eyebrow">{entries.length} weigh-in{entries.length === 1 ? "" : "s"} recorded</span>
            <div className="segmented">{WEIGHT_CHART_RANGES.map((option) => <button key={option.label} className={range === option.label ? "active" : ""} onClick={() => setRange(option.label)}>{option.label}</button>)}</div>
          </div>
          {inRange.length === 0 ? (
            <p className="weight-empty">No weigh-ins in the last {range}. Try a wider range.</p>
          ) : (
            <>
              <div className="weight-chart-head"><span>{minimum.toFixed(1)} kg low</span><strong>{inRange.length} {inRange.length === 1 ? "entry" : "entries"} shown</strong><span>{maximum.toFixed(1)} kg high</span></div>
              <div className="weight-chart-scroll">
                <svg className="weight-chart" viewBox={`-26 -24 ${width + 52} ${height + 48}`} width={width} height={height} role="img" aria-label={`Weight trend across ${inRange.length} entries, every point labelled with its exact weight`}>
                  <defs><linearGradient id="weight-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7aa13b" stopOpacity="0.3" /><stop offset="100%" stopColor="#7aa13b" stopOpacity="0.02" /></linearGradient></defs>
                  <line className="weight-chart-grid" x1="0" x2={width} y1="0" y2="0" />
                  <line className="weight-chart-grid" x1="0" x2={width} y1={height / 2} y2={height / 2} />
                  <line className="weight-chart-grid" x1="0" x2={width} y1={height} y2={height} />
                  {areaPoints ? <polygon className="weight-chart-area" points={areaPoints} /> : null}
                  <polyline points={linePoints} />
                  {points.map((point) => (
                    <g key={point.date}>
                      <circle cx={point.x} cy={point.y} r="4" />
                      <text className="weight-chart-label" x={point.x} y={point.y - 12} textAnchor="middle">{point.kg.toFixed(1)}</text>
                      <title>{point.date}: {point.kg.toFixed(1)} kg</title>
                    </g>
                  ))}
                </svg>
              </div>
              <div className="weight-chart-axis"><span>{inRange[0].date}</span><span>{inRange.at(-1)?.date}</span></div>
            </>
          )}
          {/* Every weigh-in is listed, regardless of the chart's range filter, because a typo
              you cannot delete bends the whole trend line. */}
          <ul className="weight-entry-list">{[...entries].reverse().map((entry) => <li key={entry.date}><span>{entry.date}</span><strong>{entry.kg.toFixed(1)} kg</strong><button onClick={() => onDelete(entry.date)} aria-label={`Delete the ${entry.kg.toFixed(1)} kg weigh-in from ${entry.date}`}>×</button></li>)}</ul>
        </div>
      </section>
    </div>
  );
}

function WeightCard({ dayKey, entries, onSave, onDelete }: { dayKey: string; entries: WeightEntry[]; onSave: (entry: WeightEntry) => void; onDelete: (date: string) => void }) {
  const [showForm, setShowForm] = useState(false);
  const [showTrend, setShowTrend] = useState(false);
  const [date, setDate] = useState(dayKey);
  const [kg, setKg] = useState("");
  const latest = entries.at(-1) ?? null;
  const kgNumber = Number(kg);
  const valid = Number.isFinite(kgNumber) && kgNumber >= 20 && kgNumber <= 400 && date <= dayKey;
  return (
    <section className="weight-card surface-card">
      <div className="section-title-row"><div><span className="eyebrow">Body weight</span><h2>{latest ? `${latest.kg.toFixed(1)} kg` : "Start your trend"}</h2></div><button className="weight-add-button" onClick={() => setShowForm((value) => !value)}>{showForm ? "Close" : "+ Log"}</button></div>
      {/* Only "when" is shown here, deliberately — the last-vs-previous delta read as noise
          more than signal, and it is one more number that would need re-deriving safely
          every time the entry list changes. The dialog's full chart carries the real trend. */}
      {latest ? <div className="weight-summary"><span>Last logged {latest.date === dayKey ? "today" : latest.date}</span></div> : <p className="weight-empty">Log whenever you weigh in. No daily streaks or pressure.</p>}
      {showForm ? <form className="weight-form" onSubmit={(event) => { event.preventDefault(); if (!valid) return; onSave({ date, kg: kgNumber }); setKg(""); setShowForm(false); }}>
        <label><span>Date</span><input type="date" max={dayKey} value={date} onChange={(event) => setDate(event.target.value)} required /></label>
        <label><span>Weight</span><div><input type="number" min="20" max="400" step="0.1" inputMode="decimal" value={kg} onChange={(event) => setKg(event.target.value)} placeholder="72.5" aria-label="Weight in kilograms" /><b>kg</b></div></label>
        <button className="button primary" disabled={!valid}>Save</button>
      </form> : null}
      {/* The chart and full entry list live in a dialog rather than inline, so this card
          stays a fixed size on the Track home page no matter how many weigh-ins pile up —
          "as needed" per KP, not permanently taking up room. */}
      {entries.length ? <button className="weight-trend-toggle" onClick={() => setShowTrend(true)}>View trend chart <span>↗</span></button> : null}
      {showTrend && entries.length ? <WeightTrendDialog entries={entries} onDelete={onDelete} onClose={() => setShowTrend(false)} /> : null}
    </section>
  );
}

function DiaryEntryRow({ entry, index, profileId, photoIndex, onEdit, onDelete }: { entry: LoggedDisplayEntry; index: number; profileId: string; photoIndex: PhotoIndex; onEdit: (index: number) => void; onDelete: (index: number) => void }) {
  const [expanded, setExpanded] = useState(false);
  const { food, meal, logId } = entry;
  const photoMeta = logId ? photoIndex[logId] : undefined;
  return (
    <article className={`meal-entry added ${meal ? "grouped-meal-entry" : ""}`}>
      <i className="timeline-dot" />
      {photoMeta && logId ? <EntryPhotoThumb profileId={profileId} logId={logId} meta={photoMeta} /> : null}
      <div className="meal-meta">
        <span className="logged-volume">Logged today · {meal ? "1 meal" : `${food.amount} ${food.unit}${food.amount === 1 ? "" : food.unit === "piece" || food.unit === "serving" || food.unit === "scoop" || food.unit === "pack" ? "s" : ""}`}</span>
        <strong>{meal ? meal.name : foodLabel(food)}</strong>
        <small>{food.protein.toFixed(1)}P · {food.carbs.toFixed(1)}C · {food.fat.toFixed(1)}F · fibre {fiberLabel(food)}</small>
        {meal ? <button className="meal-expand-button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? "Hide items" : `Show ${meal.components.length} item${meal.components.length === 1 ? "" : "s"}`}</button> : null}
        {expanded && meal ? <div className="logged-meal-components">{meal.components.map((component, componentIndex) => <div key={`${component.id}-${componentIndex}`}><span><b>{component.amount} {component.unit}</b>{foodLabel(component)}</span><strong>{Math.round(component.calories)} kcal</strong></div>)}</div> : null}
      </div>
      <div className="entry-actions"><b>{Math.round(food.calories)} kcal</b><div className="entry-buttons"><button onClick={() => onEdit(index)}>Edit</button><button className="entry-delete" onClick={() => onDelete(index)} aria-label={`Remove ${meal?.name ?? foodLabel(food)} from today’s diary`}>Remove</button></div></div>
    </article>
  );
}

export function TodayView({ clock, profileName, calories, macros, entries, quickFoods, weights, hasCardIqImport, targets, targetsAreDefaults, profileId, photoIndex, onLog, onAdd, onEdit, onDelete, onSaveWeight, onDeleteWeight, onOpenMeals, onSaveTargets }: {
  clock: DashboardClock;
  profileName: string;
  calories: number;
  macros: Record<MacroKey, number>;
  entries: LoggedDisplayEntry[];
  quickFoods: Food[];
  weights: WeightEntry[];
  hasCardIqImport: boolean;
  targets: SavedTargets;
  targetsAreDefaults: boolean;
  profileId: string;
  photoIndex: PhotoIndex;
  onLog: () => void;
  onAdd: (food: Food) => void;
  onEdit: (index: number) => void;
  onDelete: (index: number) => void;
  onSaveWeight: (entry: WeightEntry) => void;
  onDeleteWeight: (date: string) => void;
  onOpenMeals: () => void;
  onSaveTargets: (next: TargetValues) => void;
}) {
  const [editingTargets, setEditingTargets] = useState(false);
  const runway = getEnergyRunway(calories, targets.calories);
  const circleProgress = Math.min(100, runway.percentage);
  const circleStyle = { "--energy-progress": `${circleProgress * 3.6}deg` } as CSSProperties;
  const targetWord = targetsAreDefaults ? "placeholder target" : "target";
  const description = calories === 0
    ? "Nothing is assumed. Start by logging what you actually ate today."
    : `You’ve logged ${Math.round(calories).toLocaleString("en-IN")} kcal today. Add or edit foods whenever you need.`;

  return (
    <>
      <SectionHeading
        eyebrow={clock.dateLabel}
        title={`${clock.greeting}, ${profileName.split(/\s+/)[0]}`}
        description={description}
        action={<button className="button primary" onClick={onLog}><span>＋</span> Log food</button>}
      />

      {editingTargets ? <TargetEditor profileName={profileName} targets={targets} isDefault={targetsAreDefaults} onSave={(next) => { onSaveTargets(next); setEditingTargets(false); }} onCancel={() => setEditingTargets(false)} /> : null}

      <div className="today-layout">
        <section className="energy-card dark-card">
          <div className="card-kicker"><span>Daily energy</span><div><span className={`status-pill ${runway.isOver ? "over" : ""}`}>{runway.isOver ? `Over ${targetWord}` : targetsAreDefaults ? "Placeholder target" : "On plan"}</span><button className="target-change-button" onClick={() => setEditingTargets((value) => !value)}>{editingTargets ? "Close targets" : "Change target"}</button></div></div>
          <div className="energy-main">
            <div className="energy-ring" style={circleStyle} role="progressbar" aria-label={`${calories} of ${targets.calories} calories eaten`} aria-valuenow={calories} aria-valuemin={0} aria-valuemax={targets.calories}>
              <div><strong>{Math.round(calories).toLocaleString("en-IN")}</strong><span>kcal eaten</span></div>
            </div>
            <div className="runway">
              <span>{runway.isOver ? `Above ${targetWord}` : `To ${targetWord}`}</span>
              <strong>{runway.amount.toLocaleString("en-IN")}</strong>
              <small>{runway.isOver ? "kcal over" : "kcal remaining"}</small>
              <p>{runway.percentage}% of your {targets.calories.toLocaleString("en-IN")} kcal {targetWord}</p>
              <button className="button orange" onClick={onLog}>＋ Log food</button>
            </div>
          </div>
          <div className="macro-stack dark-macros">
            <span className="sample-context">{targetsAreDefaults ? "Placeholder targets · set your own" : `${profileName}’s personal targets`} <button className="text-button inline" onClick={() => setEditingTargets((value) => !value)}>Adjust targets</button></span>
            <MacroBar label="Protein" value={macros.protein} target={targets.protein} tone="protein" />
            <MacroBar label="Carbs" value={macros.carbs} target={targets.carbs} tone="carbs" />
            <MacroBar label="Fat" value={macros.fat} target={targets.fat} tone="fat" />
          </div>
        </section>

        <section className="timeline-panel">
          <div className="section-title-row">
            <div><span className="eyebrow">Food diary</span><h2>Today’s timeline</h2></div>
            <span className="soft-badge">{entries.length} {entries.length === 1 ? "entry" : "entries"} logged</span>
          </div>
          <div className={`meal-timeline ${entries.length > 1 ? "connected" : ""}`}>
            {entries.length === 0 ? <div className="timeline-empty"><strong>No food logged yet</strong><span>Your actual entries—and only your actual entries—will appear here.</span><button className="text-button" onClick={onLog}>Log your first food</button></div> : entries.map((entry, index) => <DiaryEntryRow entry={entry} index={index} profileId={profileId} photoIndex={photoIndex} onEdit={onEdit} onDelete={onDelete} key={`${entry.logIndex}-${entry.food.id}`} />)}
          </div>
        </section>

        <aside className="today-rail">
          <WeightCard dayKey={clock.dayKey} entries={weights} onSave={onSaveWeight} onDelete={onDeleteWeight} />
          <section className="quick-card surface-card">
            <div className="section-title-row"><div><span className="eyebrow">{hasCardIqImport ? "From cardIQ" : "One tap"}</span><h2>Quick add</h2></div><button className="text-button" onClick={onLog}>See all</button></div>
            <div className="quick-grid">
              {quickFoods.slice(0, 4).map((food) => (
                <button key={food.id} onClick={() => onAdd(food)}><span>{food.name}</span><b>＋</b></button>
              ))}
            </div>
          </section>
          <section className="nudge-card dark-card">
            <span className="eyebrow bright">Sample meal idea · not logged</span>
            <h2>{suggestedMeal.name}</h2>
            <p>A researched example with {suggestedMeal.protein} g protein and {suggestedMeal.fiber} g fibre for {suggestedMeal.calories} kcal. Browse it before choosing anything.</p>
            <button className="button lime" onClick={onOpenMeals}>Browse meals <span>→</span></button>
          </section>
        </aside>
      </div>
    </>
  );
}

export function HistoryView({ history, clock, targets, entriesFor, profileId, photoIndex, onDeleteEntry, onDeleteDay }: {
  history: DaySummary[];
  clock: DashboardClock;
  targets: typeof DEFAULT_TARGETS;
  entriesFor: (dayKey: string) => LoggedDisplayEntry[];
  profileId: string;
  photoIndex: PhotoIndex;
  onDeleteEntry: (dayKey: string, logIndex: number, label: string) => void;
  onDeleteDay: (dayKey: string) => void;
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(history[0]?.dayKey ?? null);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  const monthPrefix = clock.dayKey.slice(0, 7);
  const [year, month] = monthPrefix.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7; // Monday-first
  const monthDays = Array.from({ length: daysInMonth }, (_, index) => {
    const dayKey = `${monthPrefix}-${String(index + 1).padStart(2, "0")}`;
    return { day: index + 1, dayKey, summary: history.find((entry) => entry.dayKey === dayKey) ?? null, isFuture: dayKey > clock.dayKey };
  });
  // Falling back to the newest day matters once days can be deleted: the panel would
  // otherwise go blank and stay blank the moment KP removes whichever day he was reading.
  const selected = history.find((day) => day.dayKey === selectedKey) ?? history[0] ?? null;
  const monthLabel = new Date(`${monthPrefix}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  if (history.length === 0) {
    return (
      <>
        <SectionHeading eyebrow="Track · History" title="Your history starts today" description="Every day you log is kept here from now on. Nothing is invented and no day is filled in for you." action={<span className="prototype-badge">0 days recorded</span>} />
        <div className="empty-state">
          <strong>No completed days yet.</strong>
          <span>Today’s diary appears here once the Bangalore day rolls over. Days you don’t log stay blank rather than counting as zero.</span>
        </div>
      </>
    );
  }

  return (
    <>
      <SectionHeading eyebrow="Track · History" title={`${history.length} ${history.length === 1 ? "day" : "days"} recorded`} description="Only days you actually logged appear. A blank day means no diary was kept, not a day without food." action={<span className="prototype-badge">Your data</span>} />
      <div className="history-layout">
        <section className="surface-card calendar-card">
          <div className="section-title-row"><div><span className="eyebrow">{monthLabel}</span><h2>Days you logged</h2></div><div className="legend"><i /> Within {Math.round(targets.calories * 0.08)} kcal <i /> Outside</div></div>
          <div className="calendar-weekdays">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d}>{d}</span>)}</div>
          <div className="month-grid">
            {Array.from({ length: firstWeekday }, (_, index) => <i key={`pad-${index}`} className="month-pad" />)}
            {monthDays.map((item) => {
              const state = !item.summary ? "no-data" : Math.abs(item.summary.calories - targets.calories) <= targets.calories * 0.08 ? "within" : item.summary.calories > targets.calories ? "over" : "under";
              return (
                <button key={item.dayKey} className={`${state} ${selectedKey === item.dayKey ? "selected" : ""}`} disabled={!item.summary} onClick={() => setSelectedKey(item.dayKey)} aria-pressed={selectedKey === item.dayKey} aria-label={item.summary ? `${item.day} ${monthLabel}: ${Math.round(item.summary.calories)} kcal` : `${item.day} ${monthLabel}: nothing logged`}>
                  <span>{item.day}</span>
                  {item.summary ? <><b>{Math.round(item.summary.calories)}</b><small>kcal</small></> : <small className="no-data-mark">{item.isFuture ? "" : "—"}</small>}
                </button>
              );
            })}
          </div>
        </section>
        <aside className="history-detail dark-card">
          {selected ? (
            <>
              <span className="eyebrow bright">{new Date(`${selected.dayKey}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</span>
              <h2>{Math.round(selected.calories).toLocaleString("en-IN")} <small>kcal</small></h2>
              <p className="history-message">{selected.entryCount} {selected.entryCount === 1 ? "item" : "items"} logged{selected.unresolvedCount > 0 ? ` · ${selected.unresolvedCount} entry could not be resolved, so this total is incomplete` : ""}.</p>
              <div className="history-metrics">
                <div><span>Protein</span><strong>{selected.protein.toFixed(1)} g</strong></div>
                <div><span>Carbs</span><strong>{selected.carbs.toFixed(1)} g</strong></div>
                <div><span>Fat</span><strong>{selected.fat.toFixed(1)} g</strong></div>
                <div><span>Fibre</span><strong>{selected.fiberUnknownEntries > 0 ? `${selected.fiber.toFixed(1)} g known` : `${selected.fiber.toFixed(1)} g`}</strong>{selected.fiberUnknownEntries > 0 ? <small>{selected.fiberUnknownEntries} item{selected.fiberUnknownEntries === 1 ? "" : "s"} not declared</small> : null}</div>
              </div>
              <span className="sample-note">Against your {targets.calories.toLocaleString("en-IN")} kcal target: {selected.calories > targets.calories ? `${Math.round(selected.calories - targets.calories).toLocaleString("en-IN")} kcal over` : `${Math.round(targets.calories - selected.calories).toLocaleString("en-IN")} kcal under`}.</span>
              {/* A past day was read-only until now, so one mistyped entry stayed wrong for ever. */}
              <ul className="history-entry-list">
                {entriesFor(selected.dayKey).map((entry) => (
                  <li key={`${entry.logIndex}-${entry.food.id}`}>
                    {entry.logId && photoIndex[entry.logId] ? <EntryPhotoThumb profileId={profileId} logId={entry.logId} meta={photoIndex[entry.logId]} /> : null}
                    <span>{entry.meal?.name ?? foodLabel(entry.food)}</span>
                    <strong>{Math.round(entry.food.calories)} kcal</strong>
                    <button onClick={() => entry.logIndex !== undefined && onDeleteEntry(selected.dayKey, entry.logIndex, entry.meal?.name ?? foodLabel(entry.food))} aria-label={`Remove ${entry.meal?.name ?? foodLabel(entry.food)} from ${selected.dayKey}`}>×</button>
                  </li>
                ))}
              </ul>
              {confirmingDelete === selected.dayKey ? (
                <div className="history-delete-confirm" role="group" aria-label={`Confirm deleting ${selected.dayKey}`}>
                  <span>Delete this whole day? {selected.entryCount} {selected.entryCount === 1 ? "entry goes" : "entries go"} with it.</span>
                  <div><button className="button danger" onClick={() => { onDeleteDay(selected.dayKey); setConfirmingDelete(null); }}>Delete the day</button><button className="text-button bright" onClick={() => setConfirmingDelete(null)}>Cancel</button></div>
                </div>
              ) : (
                <button className="text-button bright danger" onClick={() => setConfirmingDelete(selected.dayKey)}>Delete this whole day</button>
              )}
            </>
          ) : (
            <>
              <span className="eyebrow bright">No day selected</span>
              <h2>Pick a day</h2>
              <p className="history-message">Days with a diary are selectable. Blank days were never logged.</p>
            </>
          )}
        </aside>
      </div>
    </>
  );
}

export function TrendsView({ history, targets }: { history: DaySummary[]; targets: typeof DEFAULT_TARGETS }) {
  const ranges = [7, 30, 90] as const;
  const [range, setRange] = useState<(typeof ranges)[number]>(30);
  const window = summariseTrend(history, range, targets.calories);
  const bars = history.slice(0, range).reverse();
  const peak = Math.max(targets.calories, ...bars.map((day) => day.calories));

  return (
    <>
      <SectionHeading
        eyebrow="Track · Trends"
        title="Your rhythm, not a report card"
        description="Averages count only the days you actually logged. A day without a diary is never treated as a day without food."
        action={<div className="segmented compact">{ranges.map((value) => <button key={value} className={range === value ? "active" : ""} onClick={() => setRange(value)}>{value}D</button>)}</div>}
      />
      {window.average === null ? (
        <div className="empty-state">
          <strong>Nothing logged in the last {range} days.</strong>
          <span>Trends appear once there are real days to compare. Nourish will not draw a chart out of nothing.</span>
        </div>
      ) : (
        <div className="trends-grid">
          <section className="surface-card calorie-trend">
            <div className="section-title-row"><div><span className="eyebrow">Daily energy · last {range} days</span><h2>Average {Math.round(window.average.calories).toLocaleString("en-IN")} kcal</h2></div><span className="soft-badge">{window.loggedDays} of {range} days logged</span></div>
            <div className="trend-chart" role="img" aria-label={`Calories across ${window.loggedDays} logged days, averaging ${Math.round(window.average.calories)}`}>
              <i className="target-line" style={{ bottom: `${Math.round((targets.calories / peak) * 100)}%` }}><span>{targets.calories.toLocaleString("en-IN")} target</span></i>
              {bars.map((day) => <span key={day.dayKey} title={`${formatShortDate(day.dayKey)}: ${Math.round(day.calories).toLocaleString("en-IN")} kcal`} style={{ height: `${Math.max(3, Math.round((day.calories / peak) * 100))}%` }} />)}
            </div>
            <div className="chart-axis"><span>{formatShortDate(bars[0]?.dayKey)}</span><span>{formatShortDate(bars[bars.length - 1]?.dayKey)}</span></div>
          </section>
          <section className="trend-insight dark-card">
            <span className="eyebrow bright">Average macros per logged day</span>
            <h2>{Math.round(window.average.protein)} g protein</h2>
            <p>{Math.round(window.average.carbs)} g carbs · {Math.round(window.average.fat)} g fat · {Math.round(window.average.fiber)} g known fibre, averaged across {window.loggedDays} {window.loggedDays === 1 ? "day" : "days"}{window.fiberUnknownDays > 0 ? `; ${window.fiberUnknownDays} ${window.fiberUnknownDays === 1 ? "day includes" : "days include"} food whose fibre was not declared` : ""}.</p>
            <div className="insight-number"><strong>{window.average.protein >= targets.protein ? "On target" : `${Math.round(targets.protein - window.average.protein)} g short`}</strong><span>against your {targets.protein} g protein target.</span></div>
          </section>
          <section className="surface-card macro-average">
            <span className="eyebrow">Energy split</span><h2>Where the calories came from</h2>
            <div className="macro-legend">
              {(() => {
                const energy = window.average.protein * 4 + window.average.carbs * 4 + window.average.fat * 9;
                const share = (grams: number, factor: number) => energy > 0 ? Math.round((grams * factor / energy) * 100) : 0;
                return <>
                  <span><i className="protein" />Protein <b>{share(window.average.protein, 4)}%</b></span>
                  <span><i className="carbs" />Carbs <b>{share(window.average.carbs, 4)}%</b></span>
                  <span><i className="fat" />Fat <b>{share(window.average.fat, 9)}%</b></span>
                </>;
              })()}
            </div>
          </section>
          <section className="surface-card consistency-card">
            <span className="eyebrow">Consistency</span>
            <h2>{window.daysOnTarget ?? 0} of {window.loggedDays} logged days</h2>
            <p>landed within 8% of your {targets.calories.toLocaleString("en-IN")} kcal target.</p>
            <div className="dot-field">{bars.map((day) => <i key={day.dayKey} className={Math.abs(day.calories - targets.calories) <= targets.calories * 0.08 ? "hit" : "miss"} />)}</div>
          </section>
        </div>
      )}
    </>
  );
}

export function PurchasesView({ onAdd, onCreateFromPurchase, cardIqImport }: { onAdd: (food: Food) => void; onCreateFromPurchase: (name: string) => void; cardIqImport: CardIqFoodImport | null }) {
  const [filter, setFilter] = useState<"All" | "Needs review">("All");
  const purchaseItems = (cardIqImport?.items ?? []).map((item) => {
    const food = item.matchedFoodId ? foods.find((candidate) => candidate.id === item.matchedFoodId) ?? null : null;
    return { ...item, food, match: food ? "Matched" as const : "Review" as const, cal: food ? `${Math.round(food.calories)} kcal / ${food.amount} ${food.unit}` : "Exact pack label needed" };
    // matchKind answers "is this the right product?"; source.trust answers "how good is this
    // number?". Both are shown, because a confident identity on a mirrored panel is not the
    // same as a confident identity on the pack's own label.
  });
  const shown = filter === "Needs review" ? purchaseItems.filter((item) => item.match === "Review") : purchaseItems;
  const stores = ["Instamart", "Amazon", "BigBasket"] as const;
  return (
    <>
      <SectionHeading eyebrow="Track · Purchases" title="Your food shelf, already waiting" description={cardIqImport ? `Your actual food products from the last year of cardIQ orders. Matched foods are ready to log; the rest wait for an exact nutrition label.` : "Run the local cardIQ import to bring your real orders here. No order history is stored in Git."} action={<span className="prototype-badge">{cardIqImport ? `Synced ${cardIqImport.generatedAt.slice(0, 10)}` : "Local import needed"}</span>} />
      <div className="purchase-summary">
        {stores.map((name, index) => {
          const items = purchaseItems.filter((item) => item.store === name);
          const ready = items.filter((item) => item.food).length;
          // SPEC §4.7: Amazon's export does not identify the Now channel, so the app must
          // say so rather than imply a certainty the data does not support.
          const label = name === "Amazon" ? "Amazon — channel unconfirmed" : name;
          return <section className={`source-card dark-card ${["lime", "orange", "cream"][index]}`} key={name}><span>{label}</span><strong>{items.length}</strong><small>food products in the last year</small><i>{ready} nutrition-ready</i></section>;
        })}
      </div>
      <section className="surface-card purchase-table-card">
        <div className="section-title-row"><div><span className="eyebrow">Personal catalogue</span><h2>Recently purchased foods</h2></div><div className="table-actions"><button className={`chip ${filter === "All" ? "active" : ""}`} onClick={() => setFilter("All")}>All</button><button className={`chip ${filter === "Needs review" ? "active" : ""}`} onClick={() => setFilter("Needs review")}>Needs review</button></div></div>
        <div className="purchase-table">
          <div className="purchase-row header"><span>Item</span><span>Store</span><span>Nutrition</span><span>Status</span><span /></div>
          {shown.map((item) => <div className="purchase-row" key={`${item.store}-${item.name}`}><span className="purchase-name"><b>{item.name}</b><small>{item.orderCount} order{item.orderCount === 1 ? "" : "s"} · last {item.lastOrdered}</small></span><span><em>{item.store}</em></span><span className="purchase-nutrition">{item.cal}{item.food ? <small>{item.food.source.trust}</small> : null}</span><span><i className={item.match === "Matched" ? "matched" : "review"}>{item.food ? item.matchKind ?? item.match : "Needs label"}</i></span><span>{item.food ? <button aria-label={`Quick add ${item.name}`} onClick={() => onAdd(item.food)}>＋</button> : <button className="text-button" aria-label={`Add exact label details for ${item.name}`} onClick={() => onCreateFromPurchase(item.name)}>Add details</button>}</span></div>)}
          {shown.length === 0 ? <div className="empty-state"><strong>{cardIqImport ? "Nothing in this view." : "Your cardIQ food snapshot is not here yet."}</strong><span>{cardIqImport ? "Try the other filter." : "The importer keeps your personal purchase history on this Mac only."}</span></div> : null}
        </div>
      </section>
    </>
  );
}
