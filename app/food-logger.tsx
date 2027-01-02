"use client";

/** The Log Food dialog and the photo that can go with an entry. */

import { useEffect, useRef, useState } from "react";
import { FoodIcon } from "./food-icon";
import { freshTrayId, freshUnique } from "./ids";
import { addToTray, cloneNutritionItem, cloneUserMeal, createCustomFood, createUserMeal, forkFoodForEdit, getSingleItemKind, isUserMealNameValid, MAX_MEAL_COMPONENTS, MAX_MEAL_NAME_LENGTH, singleItemKindLabel, userMealToNutritionItem, userMealTotals, type SingleItemKind, type TrayItem, type UserMeal } from "./logging-session";
import { deleteLogPhoto, isSupportedPhotoFile, photoUrl, uploadLogPhoto, type LogPhotoMeta } from "./log-photos";
import { isSafeImageUrl, type SavedLogEntry } from "./local-nutrition-state";
import { getBasisAmountForLogging, getLoggingUnitLabel, getLoggingUnits, getQuantityLimit, isQuantityValid, scaleNutritionForUnit, sumNutritionDetails } from "./prototype-logic";
import { type NutritionUnit } from "./nutrition-data";
import { type Food, foodLabel, foodAtBasis, FoodThumb } from "./food-view";
import { blankFood, isFoodDetailsValid, itemCategoryForKind, MealComposer, getShownSingleItems, FoodDetailsEditor } from "./food-editors";
import { type PhotoIndex } from "./track-views";

export function foodToLogEntry(food: Food): SavedLogEntry {
  return { foodId: food.id, amount: food.amount, snapshot: food };
}

export function mealToLogEntry(meal: UserMeal, trust: Food["source"]["trust"] = "Personal"): SavedLogEntry {
  const snapshot = userMealToNutritionItem(meal, trust);
  return { foodId: snapshot.id, amount: 1, snapshot, mealSnapshot: cloneUserMeal(meal) };
}

function MealEditor({ meal, catalog, onChange, onLog, buttonLabel, disabled = false }: { meal: UserMeal; catalog: Food[]; onChange: (meal: UserMeal) => void; onLog: () => void; buttonLabel: string; disabled?: boolean }) {
  const totals = userMealTotals(meal);
  const [search, setSearch] = useState("");
  const choices = search.trim() ? getShownSingleItems(catalog, "all", search).slice(0, 6) : [];
  const updateAmount = (index: number, amount: number) => {
    const component = meal.components[index];
    if (!component) return;
    const step = component.unit === "g" || component.unit === "ml" ? 5 : component.unit === "piece" ? 1 : 0.25;
    const safeAmount = Math.min(getQuantityLimit(component.unit), Math.max(step, Number((Number.isFinite(amount) ? amount : step).toFixed(2))));
    onChange({ ...meal, components: meal.components.map((food, foodIndex) => foodIndex === index ? scaleNutritionForUnit(food, safeAmount, food.unit) : food) });
  };
  return <aside className="quantity-editor dark-card meal-editor">
    <span className="eyebrow bright">Meal</span>
    <label className="meal-name-field"><span>Meal name for today</span><input value={meal.name} maxLength={MAX_MEAL_NAME_LENGTH} onChange={(event) => onChange({ ...meal, name: event.target.value })} /></label>
    <p>Rename, resize, add, or remove anything here. Your reusable saved Meal stays unchanged.</p>
    <div className="meal-component-editor">{meal.components.map((component, index) => <div className="meal-component-row" key={`${component.id}-${index}`}><span><strong>{foodLabel(component)}</strong><small>{Math.round(component.calories)} kcal</small></span><label><input type="number" min="0.01" max={getQuantityLimit(component.unit)} step={component.unit === "g" || component.unit === "ml" ? 5 : component.unit === "piece" ? 1 : 0.25} value={component.amount} onChange={(event) => updateAmount(index, Number(event.target.value))} aria-label={`${component.name} amount`} /><b>{component.unit}</b></label><button onClick={() => onChange({ ...meal, components: meal.components.filter((_, componentIndex) => componentIndex !== index) })} aria-label={`Remove ${component.name} from this meal`}>×</button></div>)}</div>
    {meal.components.length < MAX_MEAL_COMPONENTS ? <><div className="component-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Add an item for today…" aria-label="Search items to add to this one-off meal" /></div>{choices.length ? <div className="component-choices">{choices.map((food) => <button key={food.id} onClick={() => { onChange({ ...meal, components: [...meal.components, cloneNutritionItem(food)] }); setSearch(""); }}><span>{foodLabel(food)}</span><small>{Math.round(food.calories)} kcal / {food.amount} {food.unit}</small><b>＋</b></button>)}</div> : null}</> : <small className="meal-composer-hint">This Meal already has its maximum of {MAX_MEAL_COMPONENTS} items.</small>}
    <div className="meal-total"><strong>{Math.round(totals.calories)} kcal</strong><span>{totals.protein.toFixed(1)}P · {totals.carbs.toFixed(1)}C · {totals.fat.toFixed(1)}F</span></div>
    {!isUserMealNameValid(meal.name) && meal.name.trim() ? <small className="meal-composer-hint warn">Give this Meal a name of {MAX_MEAL_NAME_LENGTH} characters or fewer.</small> : null}
    <button className="button lime full" disabled={disabled || meal.components.length === 0 || !isUserMealNameValid(meal.name)} onClick={onLog}>{buttonLabel}</button>
  </aside>;
}

/**
 * A photo lives on the server the moment it is picked, keyed by `logId` — not
 * staged until the food is logged. New-entry uploads are deleted on abandon,
 * including when their request finishes after the dialog has already closed.
 * Once the matching log commits, the same cleanup deliberately leaves it alone.
 */
function PhotoAttachControl({ profileId, logId, initialMeta, discardIfUncommitted, shouldKeep, onBusyChange, onChange }: { profileId: string; logId: string; initialMeta: LogPhotoMeta | undefined; discardIfUncommitted: boolean; shouldKeep: () => boolean; onBusyChange: (busy: boolean) => void; onChange: (meta: LogPhotoMeta | null) => void }) {
  // initialMeta only ever needs reading once: FoodDialog (this control's only caller)
  // is mounted fresh each time it opens, so there is no later prop change to sync from.
  const [meta, setMeta] = useState<LogPhotoMeta | undefined>(initialMeta);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");
  const [failureReason, setFailureReason] = useState("");
  const disposedRef = useRef(false);
  const uploadedRef = useRef(Boolean(initialMeta));
  const shouldKeepRef = useRef(shouldKeep);
  const onBusyChangeRef = useRef(onBusyChange);
  useEffect(() => {
    shouldKeepRef.current = shouldKeep;
    onBusyChangeRef.current = onBusyChange;
  }, [onBusyChange, shouldKeep]);
  useEffect(() => () => { if (localPreview) URL.revokeObjectURL(localPreview); }, [localPreview]);
  useEffect(() => {
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
      onBusyChangeRef.current(false);
      if (discardIfUncommitted && uploadedRef.current && !shouldKeepRef.current()) void deleteLogPhoto(profileId, logId);
    };
  }, [discardIfUncommitted, logId, profileId]);
  const handlePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isSupportedPhotoFile(file)) {
      setFailureReason("That file type isn’t supported — use a JPEG, PNG or WebP.");
      setStatus("error");
      return;
    }
    setLocalPreview((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return URL.createObjectURL(file);
    });
    setStatus("uploading");
    onBusyChange(true);
    const result = await uploadLogPhoto(profileId, logId, file);
    if (disposedRef.current) {
      if (result.ok && discardIfUncommitted && !shouldKeepRef.current()) void deleteLogPhoto(profileId, logId);
      return;
    }
    onBusyChange(false);
    if (result.ok) {
      uploadedRef.current = true;
      setStatus("idle");
      setFailureReason("");
      setMeta(result.meta);
      onChange(result.meta);
    } else {
      // The preview is cleared on failure on purpose. Leaving the picture on
      // screen after a failed upload is the app quietly implying it saved.
      setLocalPreview((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return null;
      });
      setFailureReason(result.reason);
      setStatus("error");
    }
  };
  const handleRemove = async () => {
    setStatus("uploading");
    onBusyChange(true);
    const removed = await deleteLogPhoto(profileId, logId);
    if (disposedRef.current) return;
    onBusyChange(false);
    if (!removed) {
      setFailureReason("The Mac Mini could not remove it.");
      setStatus("error");
      return;
    }
    setLocalPreview((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    setMeta(undefined);
    uploadedRef.current = false;
    setStatus("idle");
    onChange(null);
  };
  const previewSrc = localPreview ?? (meta ? photoUrl(profileId, logId) : null);
  return (
    <div className="photo-attach">
      {previewSrc ? (
        <div className="photo-attach-preview">
          <img src={previewSrc} alt="" />
          <button type="button" onClick={handleRemove} disabled={status === "uploading"}>Remove photo</button>
        </div>
      ) : (
        <label className="photo-attach-button">
          📷 Add a photo <small>optional — for your trainer</small>
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={handlePick} disabled={status === "uploading"} />
        </label>
      )}
      {status === "error" ? <small className="photo-attach-status error" role="alert">Photo not saved — {failureReason} The food itself is unaffected; tap to try again.</small> : null}
      {status === "uploading" ? <small className="photo-attach-status" role="status">Saving photo…</small> : null}
      {/* The preview appears the instant a file is picked, so without this the
          screen looks identical whether or not the upload actually landed. */}
      {status === "idle" && meta ? <small className="photo-attach-status saved" role="status">✓ Photo saved to the Mac Mini · removed automatically after 30 days</small> : null}
    </div>
  );
}

export function FoodDialog({ initialFood, initialMeal, editing, editingLogId, catalog, meals: mealOptions, dayKey, profileId, photoIndex, onClose, onAdd, onAddMeal, onSaveFood, onSaveMeal, onPhotoChange }: { initialFood: Food | null; initialMeal: UserMeal | null; editing: boolean; editingLogId: string | null; catalog: Food[]; meals: UserMeal[]; dayKey: string; profileId: string; photoIndex: PhotoIndex; onClose: () => void; onAdd: (food: Food, logId?: string) => void; onAddMeal: (meal: UserMeal, logId?: string) => void; onSaveFood: (food: Food) => void; onSaveMeal: (meal: UserMeal) => void; onPhotoChange: (logId: string, meta: LogPhotoMeta | null) => void }) {
  /** A new id is minted after every add, so several foods logged in one open dialog never collapse into one synced row. */
  const [pendingLogId, setPendingLogId] = useState(() => (editing ? null : freshUnique()));
  const activeLogId = editing ? editingLogId : pendingLogId;
  const committedLogIdsRef = useRef(new Set<string>());
  const [photoBusy, setPhotoBusy] = useState(false);
  const singleItems = catalog.filter((food) => food.category !== "Meal" && food.category !== "Composite");
  const initial = initialFood && initialFood.category !== "Meal" ? foodAtBasis(initialFood) : singleItems.find((food) => food.common) ?? singleItems[0];
  const [mode, setMode] = useState<"items" | "meals">(initialMeal ? "meals" : "items");
  const [search, setSearch] = useState("");
  const [itemKind, setItemKind] = useState<"all" | SingleItemKind>("all");
  const [selectedId, setSelectedId] = useState(initial?.id ?? "");
  const [quantity, setQuantity] = useState(initialFood?.amount ?? initial?.amount ?? 0);
  const [loggingUnit, setLoggingUnit] = useState<NutritionUnit>(initialFood?.unit ?? initial?.unit ?? "g");
  const [buildingMeal, setBuildingMeal] = useState(false);
  const [mealName, setMealName] = useState("");
  const [mealLines, setMealLines] = useState<TrayItem[]>([]);
  const [mealDraft, setMealDraft] = useState<UserMeal | null>(initialMeal ? cloneUserMeal(initialMeal) : mealOptions[0] ? cloneUserMeal(mealOptions[0]) : null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [draftIsNew, setDraftIsNew] = useState(false);
  const [saveToLibrary, setSaveToLibrary] = useState(true);
  const [draft, setDraft] = useState<Food>(initial ?? blankFood());
  const [editedFood, setEditedFood] = useState<Food | null>(null);
  const dialogCatalog = catalog.map((food) => {
    if (editedFood?.id === food.id) return editedFood;
    if (editing && initialFood?.id === food.id) return foodAtBasis(initialFood);
    return food;
  });
  const shownItems = getShownSingleItems(dialogCatalog, itemKind, search);
  const selected = shownItems.find((food) => food.id === selectedId) ?? null;
  const shownMeals = mealOptions.filter((meal) => {
    const query = search.trim().toLowerCase();
    return !query || [meal.name, ...meal.components.flatMap((food) => [food.name, food.brand, food.variant])].join(" ").toLowerCase().includes(query);
  });
  const visibleMealDraft = mealDraft && shownMeals.some((meal) => meal.id === mealDraft.id) ? mealDraft : null;
  const step = loggingUnit === "ml" || loggingUnit === "g" ? 5 : loggingUnit === "piece" ? 1 : 0.25;
  const maxQuantity = selected ? getQuantityLimit(loggingUnit) : 0;
  const requestedBasisAmount = selected ? getBasisAmountForLogging(selected, quantity, loggingUnit) : 0;
  const quantityValid = selected ? isQuantityValid(loggingUnit, quantity) && requestedBasisAmount > 0 && getLoggingUnits(selected).includes(loggingUnit) : false;
  const scaled = selected ? scaleNutritionForUnit(selected, quantityValid ? quantity : 0, loggingUnit) : null;
  const labelBasis = selected ? selected.basis?.amount ?? selected.amount : 0;
  const basisUnit = selected ? selected.basis?.unit ?? selected.unit : loggingUnit;
  const mealTotals = sumNutritionDetails(mealLines.map((line) => line.food));
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);
  const chooseFood = (food: Food) => { setSelectedId(food.id); setQuantity(food.amount); setLoggingUnit(food.unit); setDetailsOpen(false); };
  const openDetails = () => {
    if (!selected) return;
    setDraft(foodAtBasis(selected));
    setDetailsOpen(true);
  };
  const nextUnique = freshUnique;
  const commitActiveLogId = () => {
    if (activeLogId) committedLogIdsRef.current.add(activeLogId);
    return activeLogId ?? undefined;
  };
  const logSingleItem = (food: Food) => {
    onAdd(food, commitActiveLogId());
    if (!editing) setPendingLogId(freshUnique());
  };
  const logMeal = (meal: UserMeal) => {
    onAddMeal(meal, commitActiveLogId());
  };
  const startCreate = () => {
    const next = blankFood(search.trim());
    next.category = itemKind === "all" ? "Product" : itemCategoryForKind(itemKind);
    setDraft(next);
    setDraftIsNew(true);
    setSaveToLibrary(true);
    setDetailsOpen(true);
  };
  const saveDetails = () => {
    if (!isFoodDetailsValid(draft)) return;
    const image = draft.imageUrl && isSafeImageUrl(draft.imageUrl) ? draft.imageUrl : undefined;

    // Creating a food always mints a fresh id. Reusing the selected food's id
    // is what silently replaced a researched entry with a different food.
    if (draftIsNew) {
      const created = createCustomFood({ ...draft, imageUrl: image }, nextUnique());
      if (!created) return;
      if (saveToLibrary) onSaveFood(created);
      setEditedFood(created);
      setSelectedId(created.id);
      setQuantity(created.amount);
      setLoggingUnit(created.unit);
      setDraftIsNew(false);
      setDetailsOpen(false);
      const ready = scaleNutritionForUnit(created, created.amount, created.unit);
      if (buildingMeal) setMealLines((lines) => addToTray(lines, ready, freshTrayId()));
      else logSingleItem(ready);
      return;
    }

    // Editing a researched food forks a personal copy; foods you already own
    // edit in place, so corrections do not pile up duplicates.
    const original = dialogCatalog.find((food) => food.id === draft.id) ?? draft;
    const forked = forkFoodForEdit(original, nextUnique());
    const saved: Food = {
      ...draft,
      id: forked.id,
      brand: draft.category === "Ingredient" ? draft.brand.trim() || "Generic" : draft.brand.trim(),
      name: draft.name.trim(),
      variant: draft.variant.trim(),
      basis: undefined,
      availability: forked.availability,
      ...(image ? { imageUrl: image } : {}),
      source: { ...draft.source, label: forked.source.label, trust: "Personal" },
    };
    setEditedFood(saved);
    setSelectedId(saved.id);
    onSaveFood(saved);
    if (!editing || !isQuantityValid(saved.unit, quantity)) {
      setQuantity(saved.amount);
      setLoggingUnit(saved.unit);
    }
    setDetailsOpen(false);
  };
  const addMealLine = () => {
    if (!scaled || !quantityValid) return;
    setMealLines((lines) => addToTray(lines, scaled, freshTrayId()));
  };
  const saveBuiltMeal = () => {
    const meal = createUserMeal(mealName, mealLines, nextUnique(), dayKey);
    if (!meal) return;
    onSaveMeal(meal);
    logMeal(meal);
    onClose();
  };
  const close = () => {
    setSearch("");
    onClose();
  };
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) close(); }}>
      <section className="food-dialog" role="dialog" aria-modal="true" aria-labelledby="log-food-title">
        <header><div><span className="eyebrow">Track</span><h2 id="log-food-title">{editing ? "Edit logged food" : "Log food"}</h2></div><button className="close-button" onClick={close} aria-label="Close food logger">×</button></header>
        {!editing ? <div className="logging-mode-switch" aria-label="Food type"><button className={mode === "items" ? "active" : ""} onClick={() => { setMode("items"); setBuildingMeal(false); setSearch(""); setDetailsOpen(false); }}>Single Items</button><button className={mode === "meals" ? "active" : ""} onClick={() => { setMode("meals"); setBuildingMeal(false); setSearch(""); setDetailsOpen(false); }}>Meals</button></div> : null}
        <div className="dialog-search"><span>⌕</span><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder={mode === "meals" && !buildingMeal ? "Search saved Meals" : "Search Single Items"} /></div>
        {mode === "items" || buildingMeal ? <div className="single-item-filters" aria-label="Single Item filters"><button className={itemKind === "all" ? "active" : ""} onClick={() => setItemKind("all")}>All</button>{(["packaged", "ingredient", "ordered-food"] as SingleItemKind[]).map((kind) => <button className={itemKind === kind ? "active" : ""} onClick={() => setItemKind(kind)} key={kind}>{singleItemKindLabel(kind)}</button>)}</div> : null}
        <div className="food-dialog-body">
          <div className="food-results">{mode === "meals" && !buildingMeal ? <>{editing ? null : <button className="create-food-row" onClick={() => { setBuildingMeal(true); setSearch(""); setMealName(""); setMealLines([]); }}><span className="food-thumb icon create" aria-hidden="true">＋</span><span><strong>Create a Meal</strong><small>Group one or more Single Items for quick logging</small></span></button>}{shownMeals.map((meal) => { const totals = userMealTotals(meal); return <button className={visibleMealDraft?.id === meal.id ? "selected" : ""} key={meal.id} onClick={() => setMealDraft(cloneUserMeal(meal))}><span className="food-thumb icon meal" aria-hidden="true"><FoodIcon name="meal" /></span><span><strong>{meal.name}</strong><small>{meal.components.length} item{meal.components.length === 1 ? "" : "s"}</small></span><span><b>{Math.round(totals.calories)}</b><small>kcal</small></span><i>→</i></button>; })}{shownMeals.length === 0 ? <div className="food-results-empty"><strong>No Meal found</strong><span>Create one from your Single Items.</span></div> : null}</> : <>{editing ? null : <button className="create-food-row" onClick={startCreate}><span className="food-thumb icon create" aria-hidden="true">＋</span><span><strong>{search.trim() ? `Add “${search.trim()}” as a new Single Item` : "Add a new Single Item"}</strong><small>Packaged Food, Open Ingredient, or Ordered Food</small></span></button>}{shownItems.map((food) => <button className={selected?.id === food.id ? "selected" : ""} key={food.id} onClick={() => chooseFood(food)}><FoodThumb food={food} /><span><strong>{foodLabel(food)}</strong><small>{singleItemKindLabel(getSingleItemKind(food))} · {food.amount} {food.unit}</small></span><span><b>{Math.round(food.calories)}</b><small>kcal</small></span><i>→</i></button>)}{shownItems.length === 0 ? <div className="food-results-empty"><strong>No match yet</strong><span>Add it as a new Single Item without leaving this flow.</span></div> : null}</>}</div>
          {mode === "meals" && !buildingMeal ? (visibleMealDraft ? <MealEditor meal={visibleMealDraft} catalog={catalog} onChange={setMealDraft} onLog={() => { logMeal(visibleMealDraft); close(); }} buttonLabel={editing ? "Update today’s Meal" : "Log this Meal"} disabled={photoBusy} /> : <aside className="quantity-editor quantity-editor-empty dark-card"><span className="eyebrow bright">Meal</span><h3>{search.trim() ? "No Meal selected" : "Choose a Meal"}</h3><p>{search.trim() ? "Try a different Meal name or create a new one." : "Your saved Meals will appear here."}</p></aside>) : <aside className={`quantity-editor dark-card ${detailsOpen ? "details-mode" : ""} ${buildingMeal ? "meal-builder-mode" : ""}`}>
            {detailsOpen ? <FoodDetailsEditor profileId={profileId} draft={draft} setDraft={setDraft} draftIsNew={draftIsNew} saveToLibrary={saveToLibrary} setSaveToLibrary={setSaveToLibrary} onCancel={() => { setDetailsOpen(false); setDraftIsNew(false); }} onSave={saveDetails} submitLabel={draftIsNew ? buildingMeal ? "Create & add to Meal" : "Create & log it" : "Save changes"} /> : selected && scaled ? <>
            <span className="eyebrow bright">Single Item</span><h3>{foodLabel(selected)}</h3><p>Choose weight, volume, or a natural unit. Nutrition stays on the same evidence-backed basis.</p>
            <label className="logging-unit-field"><span>Log by</span><select aria-label={`${selected.name} logging unit`} value={loggingUnit} onChange={(event) => { const unit = event.target.value as NutritionUnit; setLoggingUnit(unit); setQuantity(unit === (selected.basis?.unit ?? selected.unit) ? (selected.basis?.amount ?? selected.amount) : 1); }}>{getLoggingUnits(selected).map((unit) => <option value={unit} key={unit}>{unit === (selected.basis?.unit ?? selected.unit) ? unit : `${unit} · ${getLoggingUnitLabel(selected, unit)}`}</option>)}</select></label>
            <div className="quantity-control"><button onClick={() => setQuantity((value) => Math.max(step, Number((value - step).toFixed(2))))} aria-label={`Decrease ${selected.name} quantity`}>−</button><label><input type="number" min={step} max={maxQuantity} step={step} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} aria-label={`${selected.name} quantity`} /><span>{loggingUnit}</span></label><button onClick={() => setQuantity((value) => Math.min(maxQuantity, Number((value + step).toFixed(2))))} aria-label={`Increase ${selected.name} quantity`}>＋</button></div>
            <small className={`quantity-basis ${quantityValid ? "" : "error"}`}>{quantityValid ? `You are adding ${quantity} ${loggingUnit}${loggingUnit === basisUnit ? "" : ` = ${requestedBasisAmount} ${basisUnit}`} · nutrition basis ${labelBasis} ${basisUnit}` : `Enter more than 0 and no more than ${maxQuantity} ${loggingUnit}`}</small>
            <div className="live-nutrition"><strong><b>{Math.round(scaled.calories)}</b><small>kcal</small></strong><span><b>{scaled.protein.toFixed(1)}g</b><small>protein</small></span><span><b>{scaled.carbs.toFixed(1)}g</b><small>carbs</small></span><span><b>{scaled.fat.toFixed(1)}g</b><small>fat</small></span><span><b>{scaled.fiberDeclared === false ? "—" : `${scaled.fiber.toFixed(1)}g`}</b><small>{scaled.fiberDeclared === false ? "fibre not declared" : "fibre"}</small></span></div>
            <button className="edit-food-button" onClick={openDetails}>✎ Edit name, serving & nutrition</button>
            {selected.source.url ? <a href={selected.source.url} target="_blank" rel="noreferrer">{selected.source.label} ↗</a> : <span className="personal-source">{selected.source.label}</span>}
            <button className={`button ${buildingMeal ? "outline-light" : "lime"} full add-food-button`} disabled={!quantityValid || (!buildingMeal && photoBusy)} onClick={() => buildingMeal ? addMealLine() : logSingleItem(scaled)}>{buildingMeal ? `＋ Add ${quantity} ${loggingUnit} to Meal` : `${editing ? "Update" : "Add"} ${quantity} ${loggingUnit} · ${Math.round(scaled.calories)} kcal`}</button>
            </> : <div className="quantity-editor-empty"><span className="eyebrow bright">Single Item</span><h3>{search.trim() ? "No item selected" : "Choose an item"}</h3><p>Use the add-new action when search has no match.</p></div>}
            {buildingMeal && !detailsOpen ? <MealComposer name={mealName} onNameChange={setMealName} items={mealLines} onItemsChange={setMealLines} emptyHint="Add Single Items one by one. Nothing is logged until you save the Meal." submitLabel="Save & log Meal" submitDisabled={photoBusy} onSubmit={saveBuiltMeal} /> : null}
          </aside>}
        </div>
        {activeLogId && !detailsOpen && (selected || visibleMealDraft || buildingMeal) ? <div className="photo-attach-wrap dark-card"><PhotoAttachControl key={activeLogId} profileId={profileId} logId={activeLogId} initialMeta={photoIndex[activeLogId]} discardIfUncommitted={!editing} shouldKeep={() => committedLogIdsRef.current.has(activeLogId)} onBusyChange={setPhotoBusy} onChange={(meta) => onPhotoChange(activeLogId, meta)} /></div> : null}
        {editing ? null : <div className="dialog-footer"><button className="button secondary full" onClick={close}>Done</button></div>}
      </section>
    </div>
  );
}
