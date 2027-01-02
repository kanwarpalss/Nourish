"use client";

/** The Plan area: Items, Meals, their editors, and the recipe drawer. */

import { useState } from "react";
import { freshTrayId, freshUnique } from "./ids";
import { addToTray, createUserMeal, forkFoodForEdit, isOwnedFood, MAX_MEAL_NAME_LENGTH, userMealToNutritionItem, type TrayItem, type UserMeal } from "./logging-session";
import { foodPhotoKeyFromUrl } from "./log-photos";
import { type SavedNutritionState } from "./local-nutrition-state";
import { estimateSatiety, hasNutritionTarget, matchesNutritionTarget, matchesRecipe, satietyLabel, type NutritionTarget } from "./prototype-logic";
import { SOURCE_LINKS } from "./nutrition-data";
import { type Food, type Recipe, type PlannedEntry, recipes, baseLogFoods, foodLabel, SectionHeading } from "./food-view";
import { blankFood, isFoodDetailsValid, MealComposer, getShownSingleItems, FoodDetailsEditor } from "./food-editors";

export function planEntryFromFood(food: Food): PlannedEntry {
  return { id: food.id, kind: "food", name: foodLabel(food), serving: `${food.amount} ${food.unit}`, calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat, fiber: food.fiber, fiberDeclared: food.fiberDeclared };
}

export function planEntryFromMeal(meal: Recipe): PlannedEntry {
  return { id: meal.id, kind: "meal", name: meal.name, serving: meal.serving, calories: meal.calories, protein: meal.protein, carbs: meal.carbs, fat: meal.fat, fiber: meal.fiber };
}

export function restorePlanEntries(saved: SavedNutritionState, catalog: Food[] = baseLogFoods): PlannedEntry[] {
  return saved.planned.flatMap((entry): PlannedEntry[] => {
    if (entry.kind === "meal") {
      const meal = recipes.find((candidate) => candidate.id === entry.id);
      return meal ? [planEntryFromMeal(meal)] : [];
    }
    const food = catalog.find((candidate) => candidate.id === entry.id);
    return food ? [planEntryFromFood(food)] : [];
  });
}

function PlanSummary({ entries, onRemove }: { entries: PlannedEntry[]; onRemove: (index: number) => void }) {
  const totals = entries.reduce((sum, entry) => ({ calories: sum.calories + entry.calories, protein: sum.protein + entry.protein, carbs: sum.carbs + entry.carbs, fat: sum.fat + entry.fat, fiber: sum.fiber + entry.fiber }), { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  const hasUndeclaredFiber = entries.some((entry) => entry.fiberDeclared === false);
  return (
    <section className="plan-summary dark-card">
      <div><span className="eyebrow bright">Today’s draft</span><h2>{entries.length ? `${Math.round(totals.calories).toLocaleString("en-IN")} kcal planned` : "Build from items or meals"}</h2><p>{entries.length ? `${totals.protein.toFixed(1)}P · ${totals.carbs.toFixed(1)}C · ${totals.fat.toFixed(1)}F · ${totals.fiber.toFixed(1)}g ${hasUndeclaredFiber ? "known " : ""}fibre${hasUndeclaredFiber ? " + undeclared" : ""}` : "Anything you add from either Plan section lands in one shared draft."}</p></div>
      <div className="plan-summary-items">{entries.length ? entries.map((entry, index) => <span key={`${entry.id}-${index}`}><b>{entry.name}</b><small>{entry.serving}</small><button onClick={() => onRemove(index)} aria-label={`Remove ${entry.name} from plan`}>×</button></span>) : <span className="plan-empty-pill">Your selections will appear here</span>}</div>
    </section>
  );
}

function RecipeCard({ recipe, onOpen, onPlan }: { recipe: Recipe; onOpen: (recipe: Recipe) => void; onPlan: (recipe: Recipe) => void }) {
  return (
    <article className="recipe-card">
      <button className={`recipe-art ${recipe.art}`} onClick={() => onOpen(recipe)} aria-label={`Open ${recipe.name}`}><span>{recipe.protein}g protein</span><i /><b>{recipe.time}</b></button>
      <div className="recipe-copy">
        <div className="recipe-tags">{recipe.tags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</div>
        <button className="recipe-title" onClick={() => onOpen(recipe)}>{recipe.name}</button>
        <div className="recipe-macros"><strong>{recipe.calories} <small>kcal</small></strong><span>{recipe.protein}P</span><span>{recipe.carbs}C</span><span>{recipe.fat}F</span><span>{recipe.fiber} fibre</span></div>
        <div className="fullness-line" title="Estimated from protein, fibre and energy density"><i className="fullness-track"><span style={{ width: `${estimateSatiety(recipe)}%` }} /></i><small>{satietyLabel(estimateSatiety(recipe))} · est. {estimateSatiety(recipe)}/100</small></div>
        <button className="button secondary full recipe-plan-button" onClick={() => onPlan(recipe)}>＋ Add meal to plan</button>
      </div>
    </article>
  );
}

/**
 * The same FoodDetailsEditor the logger uses, lifted into its own dialog so Plan
 * can create and correct foods without going through Track. One editing surface,
 * two doors into it — a second form would be a second set of validation rules.
 */
export function PlanFoodEditor({ initial, initialName = "", copying = false, profileId, onClose, onSave }: { initial: Food | null; initialName?: string; copying?: boolean; profileId: string; onClose: () => void; onSave: (food: Food, isNew: boolean) => void }) {
  const creating = initial === null || copying;
  // Editing a researched food forks a personal copy rather than rewriting the
  // catalogue entry, which is what forkFoodForEdit already guarantees for Track.
  const [draft, setDraft] = useState<Food>(() => {
    if (!initial) return blankFood(initialName);
    const forked = forkFoodForEdit(initial, freshUnique());
    // A managed photo is mutable server data. A copy must start without it so
    // replacing or deleting the copy can never alter the original thumbnail.
    const imageUrl = foodPhotoKeyFromUrl(forked.imageUrl) ? undefined : forked.imageUrl;
    const { imageUrl: _managedOrExternalImage, ...withoutImage } = forked;
    return { ...withoutImage, name: copying ? `${forked.name} copy` : forked.name, ...(imageUrl ? { imageUrl } : {}) };
  });
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="food-dialog plan-food-dialog" role="dialog" aria-modal="true" aria-labelledby="plan-food-editor-title">
        <header>
          <div><span className="eyebrow">Plan · Items</span><h2 id="plan-food-editor-title">{copying ? "Copy Single Item" : creating ? "Add a Single Item" : "Edit Single Item"}</h2></div>
          <button className="close-button" onClick={onClose} aria-label={creating ? "Close new item" : "Close item editor"}>×</button>
        </header>
        <div className="plan-food-dialog-body quantity-editor dark-card">
          <FoodDetailsEditor
            profileId={profileId}
            draft={draft}
            setDraft={setDraft}
            draftIsNew={creating}
            saveToLibrary
            setSaveToLibrary={() => undefined}
            onCancel={onClose}
            onSave={() => { if (isFoodDetailsValid(draft)) onSave(draft, creating); }}
            submitLabel={creating ? "Add to my items" : "Save changes"}
          />
        </div>
      </section>
    </div>
  );
}

export function ItemsView({ planned, catalog, onPlan, onRemove, onCreate, onEdit, onCopy, onDelete }: {
  planned: PlannedEntry[];
  catalog: Food[];
  onPlan: (food: Food) => void;
  onRemove: (index: number) => void;
  onCreate: () => void;
  onEdit: (food: Food) => void;
  onCopy: (food: Food) => void;
  onDelete: (food: Food) => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [sortByFullness, setSortByFullness] = useState(false);
  const query = search.trim().toLowerCase();
  // The live catalogue, not the frozen researched list: anything KP adds while
  // logging has to be here too, or Plan and Track disagree about what exists.
  const singleItems = catalog.filter((food) => food.category !== "Meal" && food.category !== "Composite");
  const matched = singleItems.filter((food) => (filter === "All" || (filter === "Yours" ? isOwnedFood(food) : food.category === filter)) && (!query || [food.name, food.brand, ...food.aliases].filter(Boolean).join(" ").toLowerCase().includes(query)));
  const shown = sortByFullness ? [...matched].sort((a, b) => estimateSatiety(b) - estimateSatiety(a) || b.protein - a.protein) : matched;
  return (
    <>
      <SectionHeading eyebrow="Plan · Items" title="Start with the exact thing" description="Search products you buy and raw ingredients you can find around Bengaluru. Anything missing you can add here, and it is ready to log in Track straight away." action={<div className="heading-buttons"><span className="prototype-badge">{singleItems.length} items</span><button className="button primary" onClick={onCreate}>＋ New item</button></div>} />
      <PlanSummary entries={planned} onRemove={onRemove} />
      <section className="item-search-hero surface-card">
        <div className="catalogue-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search products and ingredients" placeholder="Search Nandini milk, chia, chicken, paneer…" /></div>
        <div className="filter-row" aria-label="Item filters">
          {(["All", "Yours", "Ordered", "Product", "Ingredient", "OrderedFood"] as const).map((item) => <button className={`chip ${filter === item ? "active" : ""}`} key={item} onClick={() => setFilter(item)} aria-pressed={filter === item}>{item === "OrderedFood" ? "Ready meals" : item}</button>)}
          <button className={`chip ${sortByFullness ? "active" : ""}`} onClick={() => setSortByFullness((value) => !value)} aria-pressed={sortByFullness}>Most filling first</button>
        </div>
      </section>
      <div className="item-catalogue-grid">{shown.map((food) => <article className="item-card surface-card" key={food.id}>
        <div className="item-card-head"><span className={`trust-mark ${food.source.trust === "Label mirror" ? "review" : ""}`}>{food.source.trust}</span>{isOwnedFood(food) ? <span className="owned-tag">Yours</span> : null}{food.category === "OrderedFood" ? <span className="owned-tag ready">Ready meal</span> : null}<small>{food.availability}</small></div>
        <div><span className="item-brand">{food.brand ?? food.category}</span><h2>{food.name}</h2><p>Per {food.amount} {food.unit}</p></div>
        <div className="item-nutrition"><strong>{Math.round(food.calories)}<small> kcal</small></strong><span>{food.protein}g <small>protein</small></span><span>{food.carbs}g <small>carbs</small></span><span>{food.fat}g <small>fat</small></span><span>{food.fiberDeclared === false ? "—" : `${food.fiber}g`} <small>{food.fiberDeclared === false ? "fibre not declared" : "fibre"}</small></span></div>
        <div className="fullness-line" title="Estimated from protein, fibre and energy density"><i className="fullness-track"><span style={{ width: `${estimateSatiety(food)}%` }} /></i><small>{satietyLabel(estimateSatiety(food))} · est. {estimateSatiety(food)}/100</small></div>
        <div className="item-card-actions">{food.source.url ? <a href={food.source.url} target="_blank" rel="noreferrer">Source ↗</a> : <span className="personal-source">{food.source.label}</span>}<button className="text-button" onClick={() => onEdit(food)}>Edit</button><button className="text-button" onClick={() => onCopy(food)}>Copy</button>{isOwnedFood(food) ? <button className="text-button danger" onClick={() => onDelete(food)} aria-label={`Delete ${foodLabel(food)}`}>Delete</button> : null}<button className="button primary" onClick={() => onPlan(food)}>＋ Plan this</button></div>
      </article>)}</div>
      {shown.length === 0 ? <div className="empty-state"><strong>No item matches yet.</strong><span>Try a broader name, or add the exact thing in your kitchen.</span><div className="empty-actions"><button className="button secondary" onClick={() => { setSearch(""); setFilter("All"); }}>Clear search</button><button className="button primary" onClick={onCreate}>＋ New item</button></div></div> : null}
      <div className="research-footnote"><span>Research base</span><a href={SOURCE_LINKS.ifct} target="_blank" rel="noreferrer">ICMR–NIN IFCT</a><a href={SOURCE_LINKS.usda} target="_blank" rel="noreferrer">USDA FoodData Central</a><a href={SOURCE_LINKS.fssai} target="_blank" rel="noreferrer">FSSAI labelling</a></div>
    </>
  );
}

/** A blank or non-numeric box means "no bound", not zero. */
function boundFrom(value: string): number | undefined {
  if (value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function TargetFilters({ target, onChange, onClear }: { target: Record<"maxCalories" | "minProtein" | "maxProtein", string>; onChange: (key: "maxCalories" | "minProtein" | "maxProtein", value: string) => void; onClear: () => void }) {
  const fields: Array<{ key: "maxCalories" | "minProtein" | "maxProtein"; label: string; suffix: string; placeholder: string }> = [
    { key: "maxCalories", label: "Calories at most", suffix: "kcal", placeholder: "500" },
    { key: "minProtein", label: "Protein at least", suffix: "g", placeholder: "50" },
    { key: "maxProtein", label: "Protein at most", suffix: "g", placeholder: "70" },
  ];
  const active = fields.some((field) => target[field.key].trim() !== "");
  return (
    <section className="target-filters surface-card" aria-label="Nutrition target">
      <div className="target-filters-head">
        <div><span className="eyebrow">Fit my numbers</span><h2>Set a calorie ceiling and a protein window</h2></div>
        {active ? <button className="text-button" onClick={onClear}>Clear numbers</button> : null}
      </div>
      <div className="target-fields">
        {fields.map((field) => (
          <label key={field.key}>
            <span>{field.label}</span>
            <div><input type="number" min={0} inputMode="numeric" value={target[field.key]} placeholder={field.placeholder} onChange={(event) => onChange(field.key, event.target.value)} /><i>{field.suffix}</i></div>
          </label>
        ))}
      </div>
    </section>
  );
}

export function MealsView({ onRecipe, planned, catalog, userMeals, onPlan, onPlanFood, onRemove, onCreateMeal, onEditMeal, onCopyMeal, onDeleteMeal }: {
  onRecipe: (recipe: Recipe) => void;
  planned: PlannedEntry[];
  catalog: Food[];
  userMeals: UserMeal[];
  onPlan: (recipe: Recipe) => void;
  onPlanFood: (food: Food) => void;
  onRemove: (index: number) => void;
  onCreateMeal: () => void;
  onEditMeal: (meal: UserMeal) => void;
  onCopyMeal: (meal: UserMeal) => void;
  onDeleteMeal: (meal: UserMeal) => void;
}) {
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState({ maxCalories: "", minProtein: "", maxProtein: "" });
  const [sortByFullness, setSortByFullness] = useState(false);
  const bounds: NutritionTarget = { maxCalories: boundFrom(target.maxCalories), minProtein: boundFrom(target.minProtein), maxProtein: boundFrom(target.maxProtein) };
  const query = search.trim().toLowerCase();
  const matchesText = (food: Food) => !query || [food.name, food.brand, food.variant, ...food.aliases].join(" ").toLowerCase().includes(query);
  // KP's own saved meals, shown as meals rather than buried in the logger.
  const ownMeals = userMeals
    .map((meal) => ({ meal, food: userMealToNutritionItem(meal) }))
    .filter(({ food }) => matchesText(food) && matchesNutritionTarget(food, bounds));
  // A ready-to-eat pack carries one nutrition label, so it stays a product —
  // but it is eaten as a meal, so it belongs in this list too.
  const preparedMeals = catalog.filter((food) => food.category === "OrderedFood" && matchesText(food) && matchesNutritionTarget(food, bounds));
  const matched = recipes.filter((recipe) => matchesRecipe(recipe, search, filter) && matchesNutritionTarget(recipe, bounds));
  const shown = sortByFullness
    ? [...matched].sort((a, b) => estimateSatiety(b) - estimateSatiety(a) || b.protein - a.protein)
    : matched;
  return (
    <>
      <SectionHeading eyebrow="Plan · Meals" title="Healthy food with actual receipts" description="Creative Indian-first meals calculated from weighed ingredients, with cooking oil counted and the evidence trail kept visible." action={<div className="heading-buttons"><span className="prototype-badge">{recipes.length + ownMeals.length + preparedMeals.length} meals</span><button className="button primary" onClick={onCreateMeal}>＋ New meal</button></div>} />
      <PlanSummary entries={planned} onRemove={onRemove} />
      <section className="discover-hero dark-card">
        <div><span className="eyebrow bright">Curated in Bengaluru</span><h2>Joy first.<br />Numbers intact.</h2><p>Brownies, chia bowls, paneer, rajma and cauliflower rice—built from ingredients you can realistically source in India.</p></div>
        <div className="hero-search"><label htmlFor="recipe-search">What do you feel like eating?</label><div><span>⌕</span><input id="recipe-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search brownies, chia, chicken, breakfast…" /></div></div>
        <div className="hero-stat"><strong>{recipes.filter((recipe) => recipe.tags.includes("High protein")).length}</strong><span>meals with at least<br />25 g protein</span></div>
      </section>
      <TargetFilters target={target} onChange={(key, value) => setTarget((current) => ({ ...current, [key]: value }))} onClear={() => setTarget({ maxCalories: "", minProtein: "", maxProtein: "" })} />
      <div className="filter-row meal-filter-row" aria-label="Meal filters">
        {["All", "High protein", "Low fat", "High fibre", "Vegetarian", "Vegan", "30 min or less"].map((item) => <button className={`chip ${filter === item ? "active" : ""}`} key={item} onClick={() => setFilter(item)} aria-pressed={filter === item}>{item}</button>)}
        <button className={`chip ${sortByFullness ? "active" : ""}`} onClick={() => setSortByFullness((value) => !value)} aria-pressed={sortByFullness}>Most filling first</button>
      </div>
      <div className="filter-definition"><span><b>High protein</b> 25g+</span><span><b>Low fat</b> ≤10g</span><span><b>High fibre</b> 8g+</span><small>Transparent app filters, not regulatory label claims.</small></div>
      <div className="result-count">{shown.length} of {recipes.length} meals{hasNutritionTarget(bounds) ? " fit your numbers" : ""}</div>
      {ownMeals.length > 0 || preparedMeals.length > 0 ? (
        <section className="own-meals">
          <div className="section-title-row"><div><span className="eyebrow">Yours and ready to eat</span><h2>{ownMeals.length} saved · {preparedMeals.length} ready meals</h2></div></div>
          <div className="own-meal-grid">
            {ownMeals.map(({ meal, food }) => (
              <article className="own-meal-card surface-card" key={meal.id}>
                <div className="item-card-head"><span className="owned-tag">Yours</span><small>{meal.components.length} item{meal.components.length === 1 ? "" : "s"}</small></div>
                <h3>{meal.name}</h3>
                <div className="item-nutrition"><strong>{Math.round(food.calories)}<small> kcal</small></strong><span>{food.protein.toFixed(1)}g <small>protein</small></span><span>{food.carbs.toFixed(1)}g <small>carbs</small></span><span>{food.fat.toFixed(1)}g <small>fat</small></span></div>
                <div className="item-card-actions"><button className="text-button" onClick={() => onEditMeal(meal)}>Edit</button><button className="text-button" onClick={() => onCopyMeal(meal)}>Copy</button><button className="text-button danger" onClick={() => onDeleteMeal(meal)} aria-label={`Delete the meal ${meal.name}`}>Delete</button><button className="button primary" onClick={() => onPlanFood(food)}>＋ Plan this</button></div>
              </article>
            ))}
            {preparedMeals.map((food) => (
              <article className="own-meal-card surface-card" key={food.id}>
                <div className="item-card-head"><span className="owned-tag ready">Ready meal</span><small>{food.availability}</small></div>
                <h3>{foodLabel(food)}</h3>
                <div className="item-nutrition"><strong>{Math.round(food.calories)}<small> kcal</small></strong><span>{food.protein}g <small>protein</small></span><span>{food.carbs}g <small>carbs</small></span><span>{food.fat}g <small>fat</small></span></div>
                <div className="item-card-actions"><small className="prepared-note">Also under Items</small><button className="button primary" onClick={() => onPlanFood(food)}>＋ Plan this</button></div>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      <div className="recipe-grid">{shown.map((recipe) => <RecipeCard recipe={recipe} onOpen={onRecipe} onPlan={onPlan} key={recipe.id} />)}</div>
      {shown.length === 0 ? <div className="empty-state"><strong>Nothing fits those numbers yet.</strong><span>{hasNutritionTarget(bounds) ? "Widen the calorie ceiling or the protein window—the catalogue is still small." : "Try a broader search or clear the active filter."}</span><button className="button secondary" onClick={() => { setSearch(""); setFilter("All"); setTarget({ maxCalories: "", minProtein: "", maxProtein: "" }); }}>Clear filters</button></div> : null}
      <div className="research-footnote"><span>Built from</span><a href={SOURCE_LINKS.ninGuidelines} target="_blank" rel="noreferrer">ICMR–NIN 2024 guidance</a><a href={SOURCE_LINKS.ifct} target="_blank" rel="noreferrer">Indian Food Composition Tables</a><a href={SOURCE_LINKS.usda} target="_blank" rel="noreferrer">USDA FoodData Central</a></div>
    </>
  );
}

/** Plan's door into MealComposer: saves a Meal for later without logging it. */
export function PlanMealBuilder({ initial, copying = false, catalog, dayKey, onClose, onSave }: {
  initial: UserMeal | null;
  copying?: boolean;
  catalog: Food[];
  dayKey: string;
  onClose: () => void;
  onSave: (meal: UserMeal) => void;
}) {
  const creating = initial === null || copying;
  const [name, setName] = useState(initial ? (copying ? `${initial.name.slice(0, Math.max(0, MAX_MEAL_NAME_LENGTH - 5))} copy` : initial.name) : "");
  const [items, setItems] = useState<TrayItem[]>(() => (initial ? initial.components.map((food, index) => ({ key: `saved-${index}-${food.id}`, food: { ...food } })) : []));
  const [search, setSearch] = useState("");
  const choices = search.trim() ? getShownSingleItems(catalog, "all", search).slice(0, 6) : [];

  const save = () => {
    const built = createUserMeal(name, items, freshUnique(), dayKey);
    if (!built) return;
    // Editing keeps the original identity so a meal updates in place.
    onSave(creating || !initial ? built : { ...built, id: initial.id, createdAt: initial.createdAt });
  };

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="food-dialog plan-meal-dialog" role="dialog" aria-modal="true" aria-labelledby="plan-meal-title">
        <header>
          <div><span className="eyebrow">Plan · Meals</span><h2 id="plan-meal-title">{copying ? "Copy meal" : creating ? "Build a meal" : "Edit meal"}</h2></div>
          <button className="close-button" onClick={onClose} aria-label="Close meal builder">×</button>
        </header>
        <div className="plan-meal-body">
          <MealComposer
            name={name}
            onNameChange={setName}
            items={items}
            onItemsChange={setItems}
            editableAmounts
            tone="light"
            headerLabel={copying ? "New copy" : creating ? "New Meal" : "Editing Meal"}
            emptyHint="Add the Single Items this Meal is made of. Each keeps its own snapshot, so correcting an item later never rewrites a Meal you already logged."
            submitLabel={creating ? "Save meal" : "Save changes"}
            onSubmit={save}
          >
            <div className="component-search">
              <span>⌕</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search an item to add…" aria-label="Search items to add to this meal" />
            </div>
            {choices.length > 0 ? (
              <div className="component-choices">
                {choices.map((food) => (
                  <button key={food.id} onClick={() => { setItems((current) => addToTray(current, food, freshTrayId())); setSearch(""); }}>
                    <span>{foodLabel(food)}</span><small>{Math.round(food.calories)} kcal / {food.amount} {food.unit}</small><b>＋</b>
                  </button>
                ))}
              </div>
            ) : null}
          </MealComposer>
        </div>
      </section>
    </div>
  );
}

export function RecipeDrawer({ recipe, onClose, onPlan }: { recipe: Recipe | null; onClose: () => void; onPlan: (recipe: Recipe) => void }) {
  if (!recipe) return null;
  return (
    <div className="dialog-backdrop drawer-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <aside className="recipe-drawer" role="dialog" aria-modal="true" aria-labelledby="recipe-title">
        <button className="close-button" onClick={onClose} aria-label="Close recipe">×</button>
        <div className={`drawer-art ${recipe.art}`}><span>{recipe.time}</span><b>{recipe.protein}g protein</b></div>
        <div className="drawer-copy"><div className="recipe-tags">{recipe.tags.map((tag) => <span key={tag}>{tag}</span>)}</div><h2 id="recipe-title">{recipe.name}</h2><p>{recipe.description}</p>
          <div className="drawer-macros"><span><strong>{recipe.calories}</strong><small>kcal</small></span><span><strong>{recipe.protein}g</strong><small>protein</small></span><span><strong>{recipe.carbs}g</strong><small>carbs</small></span><span><strong>{recipe.fat}g</strong><small>fat</small></span><span><strong>{recipe.fiber}g</strong><small>fibre</small></span></div>
          <section><span className="eyebrow">Ingredients</span>{recipe.ingredients.map((ingredient) => <div className="ingredient" key={ingredient}><i>✓</i><span>{ingredient}</span></div>)}</section>
          <section className="recipe-method"><span className="eyebrow">Method</span>{recipe.method.map((step, index) => <div className="ingredient" key={step}><i>{index + 1}</i><span>{step}</span></div>)}</section>
          <div className="source-note"><i>i</i><span><strong>How the numbers were built</strong>{recipe.sourceNote}</span></div>
          <button className="button lime full" onClick={() => { onPlan(recipe); onClose(); }}>＋ Add meal to plan</button>
        </div>
      </aside>
    </div>
  );
}
