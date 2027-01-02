"use client";

/** The forms both Plan and the logger use to make or correct a food or a Meal. */

import { useEffect, useRef, useState } from "react";
import { freshUnique } from "./ids";
import { areFoodConversionsValid, getSingleItemKind, isUserMealNameValid, MAX_CONVERSION_LABEL_LENGTH, MAX_FOOD_CONVERSIONS, MAX_MEAL_NAME_LENGTH, singleItemKindLabel, type SingleItemKind, type TrayItem } from "./logging-session";
import { deleteFoodPhoto, foodImageUrlForDisplay, foodPhotoKeyFromUrl, isSupportedPhotoFile, uploadFoodPhoto } from "./log-photos";
import { isSafeImageUrl } from "./local-nutrition-state";
import { getQuantityLimit, isQuantityValid, scaleNutritionForUnit, sumNutritionDetails } from "./prototype-logic";
import { type NutritionUnit } from "./nutrition-data";
import { type Food, foodLabel } from "./food-view";

/** A blank food to type into, so creating never starts from someone else's entry. */
export function blankFood(name = ""): Food {
  return {
    id: "draft-new-food", name, brand: "", variant: "", amount: 100, unit: "g",
    calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0,
    category: "Product", availability: "Added by you", aliases: [], imageUrl: "",
    source: { label: "Added by you", url: "", trust: "Personal" },
  };
}

export function isFoodDetailsValid(food: Food) {
  const brandIsValid = food.category === "Ingredient" || Boolean(food.brand.trim());
  return Boolean(brandIsValid && food.name.trim() && isQuantityValid(food.unit, food.amount))
    && areFoodConversionsValid(food.unit, food.conversions)
    && [food.calories, food.protein, food.carbs, food.fat, food.fiber].every((value) => Number.isFinite(value) && value >= 0 && value <= 50_000);
}

export function itemCategoryForKind(kind: SingleItemKind): Food["category"] {
  if (kind === "ingredient") return "Ingredient";
  if (kind === "ordered-food") return "OrderedFood";
  return "Product";
}

/** Nudge a component's amount within its unit's bounds, keeping nutrition in step. */
function withComponentAmount(items: TrayItem[], key: string, amount: number): TrayItem[] {
  return items.map((item) => {
    if (item.key !== key) return item;
    const step = item.food.unit === "g" || item.food.unit === "ml" ? 5 : item.food.unit === "piece" ? 1 : 0.25;
    const safe = Math.min(getQuantityLimit(item.food.unit), Math.max(step, Number((Number.isFinite(amount) ? amount : step).toFixed(2))));
    return { ...item, food: scaleNutritionForUnit(item.food, safe, item.food.unit) };
  });
}

/**
 * The one meal-building surface. Both callers assemble the same thing — a named
 * group of Single Items — and differ only in how items arrive and what happens
 * on save, so those are props rather than a second component:
 *
 *   Track's logger  picks the amount first, then adds; saves and logs at once.
 *   Plan            adds from its own search slot and edits amounts inline;
 *                   saves for later without touching the diary.
 *
 * `children` is the add-an-item slot. Both construct through createUserMeal, so
 * the name, component-count and total bounds are enforced in exactly one place.
 */
export function MealComposer({ name, onNameChange, items, onItemsChange, editableAmounts = false, tone = "dark", headerLabel = "Your Meal", emptyHint, submitLabel, submitDisabled = false, onSubmit, children }: {
  name: string;
  onNameChange: (name: string) => void;
  items: TrayItem[];
  onItemsChange: (items: TrayItem[]) => void;
  editableAmounts?: boolean;
  tone?: "dark" | "light";
  headerLabel?: string;
  emptyHint: string;
  submitLabel: string;
  submitDisabled?: boolean;
  onSubmit: () => void;
  children?: React.ReactNode;
}) {
  const totals = sumNutritionDetails(items.map((item) => item.food));
  const nameValid = isUserMealNameValid(name);
  return (
    <div className={`meal-composer ${tone === "light" ? "on-light" : "on-dark"}`}>
      <div className="meal-composer-head"><span className={`eyebrow ${tone === "dark" ? "bright" : ""}`}>{headerLabel}</span><b>{items.length} item{items.length === 1 ? "" : "s"}</b></div>
      <label className="meal-name-field"><span>Meal name</span><input value={name} maxLength={MAX_MEAL_NAME_LENGTH} onChange={(event) => onNameChange(event.target.value)} placeholder="e.g. Usual breakfast" /></label>
      {children}
      {items.length === 0 ? <p className="meal-composer-hint">{emptyHint}</p> : (
        <div className="meal-composer-lines">
          {items.map((item) => (
            <div key={item.key}>
              <span>{editableAmounts ? null : <b>{item.food.amount} {item.food.unit}</b>}{foodLabel(item.food)}</span>
              {editableAmounts ? (
                <label>
                  <input type="number" min="0.01" max={getQuantityLimit(item.food.unit)} step={item.food.unit === "g" || item.food.unit === "ml" ? 5 : item.food.unit === "piece" ? 1 : 0.25} value={item.food.amount} onChange={(event) => onItemsChange(withComponentAmount(items, item.key, Number(event.target.value)))} aria-label={`${item.food.name} amount`} />
                  <b>{item.food.unit}</b>
                </label>
              ) : null}
              <small>{Math.round(item.food.calories)} kcal</small>
              <button onClick={() => onItemsChange(items.filter((candidate) => candidate.key !== item.key))} aria-label={`Remove ${item.food.name} from Meal`}>×</button>
            </div>
          ))}
        </div>
      )}
      <div className="meal-total"><strong>{Math.round(totals.calories)} kcal</strong><span>{totals.protein.toFixed(1)}P · {totals.carbs.toFixed(1)}C · {totals.fat.toFixed(1)}F</span></div>
      {!nameValid && name.trim().length > 0 ? <p className="meal-composer-hint warn">Give the Meal a name of {MAX_MEAL_NAME_LENGTH} characters or fewer.</p> : null}
      <button className="button lime full" disabled={submitDisabled || items.length === 0 || !nameValid} onClick={onSubmit}>{submitLabel}</button>
    </div>
  );
}

export function getShownSingleItems(catalog: Food[], kind: "all" | SingleItemKind, search: string) {
  const query = search.trim().toLowerCase();
  return catalog.filter((food) => {
    if (food.category === "Meal" || food.category === "Composite") return false;
    const matchesKind = kind === "all" || getSingleItemKind(food) === kind;
    const matchesSearch = !query || [food.name, food.brand, food.variant, ...food.aliases].join(" ").toLowerCase().includes(query);
    return matchesKind && matchesSearch;
  });
}

/**
 * A picture for a food KP is adding himself.
 *
 * Pasting an `https://` link was the only way to do this until 2026-08-30,
 * which is unusable on the phone where most items actually get added — there
 * is no URL to paste for the packet in your hand. The camera comes first now;
 * the link stays for the desktop case of copying a product shot.
 *
 * A picked photo is uploaded under a temporary key so the camera preview is
 * immediate. The original remains untouched until the food itself is saved;
 * cancel then removes only that temporary upload rather than changing a food
 * the person decided not to edit.
 */
function FoodPhotoField({ profileId, draft, setDraft, shouldKeep, onBusyChange, onPendingPhotoChange }: { profileId: string; draft: Food; setDraft: React.Dispatch<React.SetStateAction<Food>>; shouldKeep: () => boolean; onBusyChange: (busy: boolean) => void; onPendingPhotoChange: (key: string | null) => void }) {
  const [pendingPhotoKey, setPendingPhotoKey] = useState<string | null>(null);
  const pendingPhotoKeyRef = useRef<string | null>(null);
  const disposedRef = useRef(false);
  const [status, setStatus] = useState<"idle" | "uploading" | "saved" | "error">("idle");
  const [failureReason, setFailureReason] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const hasPhoto = Boolean(draft.imageUrl && isSafeImageUrl(draft.imageUrl));
  const shouldKeepRef = useRef(shouldKeep);
  const onBusyChangeRef = useRef(onBusyChange);
  useEffect(() => {
    shouldKeepRef.current = shouldKeep;
    onBusyChangeRef.current = onBusyChange;
  }, [onBusyChange, shouldKeep]);

  useEffect(() => () => {
    // If the editor closes while PUT is still in flight, its success arrives
    // after the parent cleanup has run. Mark it disposed so the await below
    // deletes that late temporary upload instead of stranding it forever.
    disposedRef.current = true;
    onBusyChangeRef.current(false);
    if (pendingPhotoKeyRef.current && !shouldKeepRef.current()) void deleteFoodPhoto(profileId, pendingPhotoKeyRef.current);
  }, [profileId]);

  const handlePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isSupportedPhotoFile(file)) {
      setFailureReason("That file type isn’t supported — use a JPEG, PNG or WebP.");
      setStatus("error");
      return;
    }
    setStatus("uploading");
    onBusyChange(true);
    const photoKey = pendingPhotoKeyRef.current ?? freshUnique();
    const result = await uploadFoodPhoto(profileId, photoKey, file);
    if (disposedRef.current) {
      if (result.ok) void deleteFoodPhoto(profileId, photoKey);
      return;
    }
    onBusyChange(false);
    if (result.ok) {
      // Cache-buster makes the just-uploaded preview win over a cached picture.
      setDraft((food) => ({ ...food, imageUrl: `${result.url}?v=${Date.now()}` }));
      pendingPhotoKeyRef.current = photoKey;
      setPendingPhotoKey(photoKey);
      onPendingPhotoChange(photoKey);
      setFailureReason("");
      setStatus("saved");
    } else {
      setFailureReason(result.reason);
      setStatus("error");
    }
  };

  const handleRemove = async () => {
    // Only a newly-uploaded preview can be removed immediately. An established
    // photo stays safely in place until the surrounding food edit is saved.
    if (pendingPhotoKeyRef.current) {
      setStatus("uploading");
      onBusyChange(true);
      const removed = await deleteFoodPhoto(profileId, pendingPhotoKeyRef.current);
      if (disposedRef.current) return;
      onBusyChange(false);
      if (!removed) {
        setFailureReason("The Mac Mini could not remove it.");
        setStatus("error");
        return;
      }
    }
    pendingPhotoKeyRef.current = null;
    setPendingPhotoKey(null);
    onPendingPhotoChange(null);
    setDraft((food) => ({ ...food, imageUrl: "" }));
    setStatus("idle");
    setFailureReason("");
  };

  return (
    <div className="food-photo-field">
      <span className="food-photo-label">Photo <small>optional</small></span>
      <div className="food-photo-row">
        {hasPhoto ? <span className="food-photo-preview"><img src={foodImageUrlForDisplay(draft.imageUrl)} alt="" /></span> : <span className="food-photo-preview empty" aria-hidden="true">🍽</span>}
        <div className="food-photo-actions">
          <label className="food-photo-button">
            {hasPhoto ? "Replace photo" : "📷 Take or choose a photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={handlePick} disabled={status === "uploading"} />
          </label>
          {hasPhoto ? <button type="button" className="text-button" onClick={handleRemove} disabled={status === "uploading"}>Remove</button> : null}
          <button type="button" className="text-button subtle" onClick={() => setLinkOpen((open) => !open)}>{linkOpen ? "Hide link field" : "or paste a link"}</button>
        </div>
      </div>
      {linkOpen ? <input className="food-photo-link" value={draft.imageUrl ?? ""} onChange={(event) => {
        // A typed link replaces a staged camera image, so do not keep an
        // unreachable temporary upload when the person changes their mind.
        if (pendingPhotoKeyRef.current) {
          void deleteFoodPhoto(profileId, pendingPhotoKeyRef.current);
          pendingPhotoKeyRef.current = null;
          setPendingPhotoKey(null);
          onPendingPhotoChange(null);
        }
        setDraft((food) => ({ ...food, imageUrl: event.target.value }));
        setStatus("idle");
      }} placeholder="https:// link to a picture" /> : null}
      {status === "uploading" ? <small className="photo-attach-status" role="status">Saving photo…</small> : null}
      {status === "saved" ? <small className="photo-attach-status saved" role="status">✓ Photo saved to the Mac Mini</small> : null}
      {status === "error" ? <small className="photo-attach-status error" role="alert">Photo not saved — {failureReason} The item itself is unaffected.</small> : null}
    </div>
  );
}

export function FoodDetailsEditor({ profileId, draft, setDraft, draftIsNew, saveToLibrary, setSaveToLibrary, onCancel, onSave, submitLabel }: {
  profileId: string;
  draft: Food;
  setDraft: React.Dispatch<React.SetStateAction<Food>>;
  draftIsNew: boolean;
  saveToLibrary: boolean;
  setSaveToLibrary: (value: boolean) => void;
  onCancel: () => void;
  onSave: () => void;
  submitLabel: string;
}) {
  const [initialFoodPhotoKey] = useState(() => foodPhotoKeyFromUrl(draft.imageUrl));
  const pendingPhotoKeyRef = useRef<string | null>(null);
  const savedPhotoEditRef = useRef(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const kind = getSingleItemKind(draft);
  const brandLabel = kind === "ordered-food" ? "Restaurant / brand *" : "Brand *";
  const nutritionUnits: NutritionUnit[] = ["g", "ml", "scoop", "pack", "piece", "serving"];
  const conversions = draft.conversions ?? [];
  const availableConversionUnits = nutritionUnits.filter((unit) => unit !== draft.unit && !conversions.some((conversion) => conversion.unit === unit));
  const updateConversion = (index: number, change: Partial<NonNullable<Food["conversions"]>[number]>) => {
    setDraft((food) => ({
      ...food,
      conversions: (food.conversions ?? []).map((conversion, conversionIndex) => conversionIndex === index ? { ...conversion, ...change } : conversion),
    }));
  };
  const removeConversion = (index: number) => {
    setDraft((food) => {
      const next = (food.conversions ?? []).filter((_, conversionIndex) => conversionIndex !== index);
      return { ...food, conversions: next.length ? next : undefined };
    });
  };
  const addConversion = () => {
    const unit = availableConversionUnits[0];
    if (!unit || conversions.length >= MAX_FOOD_CONVERSIONS) return;
    setDraft((food) => ({ ...food, conversions: [...(food.conversions ?? []), { unit, basisAmount: 1 }] }));
  };
  const changePendingPhoto = (key: string | null) => {
    pendingPhotoKeyRef.current = key;
  };
  useEffect(() => () => {
    // Backdrop and dialog-close actions unmount this editor without calling its
    // visible Cancel button. They must get the same temporary-upload cleanup.
    if (!savedPhotoEditRef.current && pendingPhotoKeyRef.current) void deleteFoodPhoto(profileId, pendingPhotoKeyRef.current);
  }, [profileId]);
  const cancelEdit = () => {
    if (pendingPhotoKeyRef.current) void deleteFoodPhoto(profileId, pendingPhotoKeyRef.current);
    pendingPhotoKeyRef.current = null;
    onCancel();
  };
  const saveEdit = () => {
    const finalPhotoKey = foodPhotoKeyFromUrl(draft.imageUrl);
    savedPhotoEditRef.current = true;
    onSave();
    // Delete the old stored image only after the food record now points away
    // from it. A failed cleanup can leave an unused file, but can never erase
    // the photo the user still sees or prevent their food from being saved.
    if (initialFoodPhotoKey && initialFoodPhotoKey !== finalPhotoKey) void deleteFoodPhoto(profileId, initialFoodPhotoKey);
  };
  return <div className="food-details-editor">
    <div className="details-heading"><div><span className="eyebrow bright">{draftIsNew ? "New Single Item" : "Single Item details"}</span><h3>{draftIsNew ? "Add it yourself" : "Edit anything"}</h3></div><button onClick={cancelEdit} aria-label="Cancel food details edit">×</button></div>
    <label className="food-type-field"><span>Food type</span><select value={kind} onChange={(event) => setDraft((food) => ({ ...food, category: itemCategoryForKind(event.target.value as SingleItemKind), brand: event.target.value === "ingredient" ? "" : food.brand === "Generic" ? "" : food.brand }))}>{(["packaged", "ingredient", "ordered-food"] as SingleItemKind[]).map((value) => <option value={value} key={value}>{singleItemKindLabel(value)}</option>)}</select></label>
    <p>{kind === "ingredient" ? "Use this for a generic raw or cooked ingredient. No brand is needed." : kind === "ordered-food" ? "Use this only for a prepared meal ordered online, such as a specific Subway sandwich." : "Use this for a product with its own pack or nutrition label."}</p>
    <div className="identity-fields">
      {kind === "ingredient" ? null : <label><span>{brandLabel}</span><input value={draft.brand} onChange={(event) => setDraft((food) => ({ ...food, brand: event.target.value }))} /></label>}
      <label><span>{kind === "ordered-food" ? "Menu item *" : "Item name *"}</span><input value={draft.name} onChange={(event) => setDraft((food) => ({ ...food, name: event.target.value }))} /></label>
      <label><span>Variant</span><input value={draft.variant} onChange={(event) => setDraft((food) => ({ ...food, variant: event.target.value }))} placeholder={kind === "ordered-food" ? "Optional, e.g. 6-inch / toasted" : "Optional, e.g. Slim / 1 L"} /></label>
    </div>
    <div className="serving-fields">
      <label><span>Nutrition basis</span><input type="number" min="0.01" step="0.01" value={draft.amount} onChange={(event) => setDraft((food) => ({ ...food, amount: Number(event.target.value) }))} /></label>
      <label><span>Unit</span><select value={draft.unit} onChange={(event) => { const unit = event.target.value as Food["unit"]; setDraft((food) => ({ ...food, unit, conversions: food.conversions?.filter((conversion) => conversion.unit !== unit) })); }}>{["g", "ml", "scoop", "pack", "piece", "serving"].map((unit) => <option key={unit}>{unit}</option>)}</select></label>
    </div>
    <div className="conversion-fields">
      <div className="conversion-heading"><span>Alternate logging units <small>optional</small></span><small>Add every way you naturally measure this item.</small></div>
      {conversions.map((conversion, index) => (
        <div className="conversion-row" key={`${conversion.unit}-${index}`}>
          <label><span>Log by</span><select value={conversion.unit} onChange={(event) => updateConversion(index, { unit: event.target.value as NutritionUnit })}>{nutritionUnits.filter((unit) => unit !== draft.unit && (unit === conversion.unit || !conversions.some((candidate, candidateIndex) => candidateIndex !== index && candidate.unit === unit))).map((unit) => <option key={unit}>{unit}</option>)}</select></label>
          <label><span>1 {conversion.unit} equals</span><div><input type="number" min="0.01" max="5000" step="0.01" value={conversion.basisAmount} onChange={(event) => updateConversion(index, { basisAmount: Number(event.target.value) })} /><b>{draft.unit}</b></div></label>
          <label><span>Friendly label</span><input maxLength={MAX_CONVERSION_LABEL_LENGTH} value={conversion.label ?? ""} onChange={(event) => updateConversion(index, { label: event.target.value })} placeholder="e.g. 1 carton" /></label>
          <button type="button" className="conversion-remove" onClick={() => removeConversion(index)} aria-label={`Remove ${conversion.unit} alternate unit`}>Remove</button>
        </div>
      ))}
      {availableConversionUnits.length > 0 && conversions.length < MAX_FOOD_CONVERSIONS ? <button type="button" className="conversion-add" onClick={addConversion}>＋ Add another unit</button> : null}
    </div>
    <div className="nutrition-fields">{(["calories", "protein", "carbs", "fat", "fiber"] as const).map((field) => <label key={field}><span>{field === "fiber" ? "Fibre" : field.charAt(0).toUpperCase() + field.slice(1)}</span><div><input type="number" min="0" max="50000" step="0.1" value={draft[field]} onChange={(event) => setDraft((food) => ({ ...food, [field]: Number(event.target.value) }))} /><b>{field === "calories" ? "kcal" : "g"}</b></div></label>)}</div>
    {draftIsNew ? <label className="save-choice"><input type="checkbox" checked={saveToLibrary} onChange={(event) => setSaveToLibrary(event.target.checked)} /><span><strong>Save to Single Items for next time</strong><small>{saveToLibrary ? "It will be waiting here tomorrow." : "This one is used today only."}</small></span></label> : null}
    <FoodPhotoField profileId={profileId} draft={draft} setDraft={setDraft} shouldKeep={() => savedPhotoEditRef.current} onBusyChange={setPhotoBusy} onPendingPhotoChange={changePendingPhoto} />
    <button className="button lime full" disabled={photoBusy || !isFoodDetailsValid(draft)} onClick={saveEdit}>{photoBusy ? "Saving photo…" : submitLabel}</button>
  </div>;
}
