"use client";

/** What every screen shares: the catalogue lists, food labels, thumbnails, and the small bars and headings. */

import { useState } from "react";
import { FoodIcon, foodIconKey } from "./food-icon";
import { type UserMeal } from "./logging-session";
import { defaultCompositeItems, findComponentFood } from "./composite-foods";
import { foodImageUrlForDisplay, isAutoLoadedFoodImage } from "./log-photos";
import { type SavedTargets } from "./local-nutrition-state";
import { loggableMeals } from "./day-history";
import { scaleNutrition } from "./prototype-logic";
import { meals, nutritionItems, type Meal, type NutritionItem } from "./nutrition-data";

export type MacroKey = "protein" | "carbs" | "fat";
export type Food = NutritionItem;
export type Recipe = Meal;
export type PlannedEntry = Pick<Meal, "id" | "name" | "calories" | "protein" | "carbs" | "fat" | "fiber"> & { serving: string; kind: "food" | "meal"; fiberDeclared?: boolean };
export type TargetValues = Omit<SavedTargets, "updatedAt">;

export const foods = nutritionItems;
export const recipes = meals;
const compositeItems = defaultCompositeItems();
/** The meal shown as an example on Today. Falls back to the first recipe if the id changes. */
export const suggestedMeal = recipes.find((recipe) => recipe.id === "cauli-chicken") ?? recipes[0];
export const baseLogFoods = [...compositeItems, ...foods, ...loggableMeals];

export function foodLabel(food: Pick<Food, "brand" | "name" | "variant">) {
  return [food.brand.trim() === "Generic" ? "" : food.brand, food.name, food.variant].map((part) => part.trim()).filter(Boolean).join(" · ");
}

export function fiberLabel(food: Pick<Food, "fiber" | "fiberDeclared">, digits = 1) {
  return food.fiberDeclared === false ? "not declared" : `${food.fiber.toFixed(digits)} g`;
}

export function foodAtBasis(food: Food): Food {
  if (!food.basis) return food;
  return { ...food, amount: food.basis.amount, unit: food.basis.unit ?? food.unit, calories: food.basis.calories, protein: food.basis.protein, carbs: food.basis.carbs, fat: food.basis.fat, fiber: food.basis.fiber, basis: undefined };
}

/**
 * A real photo when the food has one, a drawn icon when it does not. A broken
 * link falls back to the icon instead of leaving a torn image in the list.
 */
export function FoodThumb({ food }: { food: Pick<Food, "name" | "brand" | "category" | "imageUrl"> & { aliases?: string[] } }) {
  const [failed, setFailed] = useState(false);
  if (food.imageUrl && isAutoLoadedFoodImage(food.imageUrl) && !failed) {
    return <span className="food-thumb"><img src={foodImageUrlForDisplay(food.imageUrl)} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} /></span>;
  }
  return <span className={`food-thumb icon ${foodIconKey(food)}`}><FoodIcon name={foodIconKey(food)} /></span>;
}

export function templateComponent(foodId: string, amount: number): Food | null {
  const food = findComponentFood(foodId);
  return food ? scaleNutrition(food, amount) : null;
}

/** Existing calculated dishes become ordinary flat Meals in Log Food. */
export const builtInUserMeals: UserMeal[] = [
  ...compositeItems.map((food) => ({
    id: `builtin-${food.id}`,
    name: food.name,
    createdAt: "2026-08-08",
    components: (food.components ?? []).flatMap((component) => {
      const item = templateComponent(component.foodId, component.amount);
      return item ? [item] : [];
    }),
  })),
  ...recipes.map((meal) => ({
    id: `builtin-meal-${meal.id}`,
    name: meal.name,
    createdAt: "2026-08-08",
    components: meal.nutritionBasis.flatMap((component) => {
      const item = templateComponent(component.foodId, component.amount);
      return item ? [item] : [];
    }),
  })),
].filter((meal) => meal.components.length > 0);

/** "9 Aug" — used on axes and chips where a full date would crowd the layout. */
export function formatShortDate(dayKey: string | undefined) {
  if (!dayKey) return "";
  return new Date(`${dayKey}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function MacroBar({ label, value, target, tone }: { label: string; value: number; target: number; tone: MacroKey }) {
  const percent = Math.min(100, Math.round((value / target) * 100));
  return (
    <div className="macro-row">
      <div className="macro-label">
        <span><i className={`macro-dot ${tone}`} />{label}</span>
        <strong>{Math.round(value)}<small> / {target}g</small></strong>
      </div>
      <div className="progress-track" role="progressbar" aria-label={`${label}: ${Math.round(value)} of ${target} grams`} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={target}>
        <span className={tone} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function SectionHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return (
    <header className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action ? <div className="heading-action">{action}</div> : null}
    </header>
  );
}
