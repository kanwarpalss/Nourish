import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { exactCardIqMatches, referenceCardIqMatches } from "../app/cardiq-food";
import { nutritionItems, usablePackSizes } from "../app/nutrition-data";
import { getQuantityLimit } from "../app/prototype-logic";
import { articles, filterExistingPhotoMap } from "../scripts/source-wikipedia-photos.mjs";

const byId = new Map(nutritionItems.map((food) => [food.id, food]));

test("catalogue identities, sources and quantities are structurally complete", () => {
  const ids = nutritionItems.map((food) => food.id);
  assert.equal(new Set(ids).size, ids.length, "catalogue ids must be unique");

  for (const food of nutritionItems) {
    assert.match(food.source.url, /^https:\/\//, `${food.id}: source must be an HTTPS page`);
    for (const field of ["amount", "calories", "protein", "carbs", "fat", "fiber"] as const) {
      assert.ok(Number.isFinite(food[field]) && food[field] >= 0, `${food.id}: ${field} must be finite and non-negative`);
    }
    if ((food.category === "Ordered" || food.category === "Product") && food.brand !== "Generic") {
      assert.ok(food.variant.trim(), `${food.id}: a branded product needs its exact variant or an explicit not-identified note`);
    }
    for (const conversion of food.conversions ?? []) {
      assert.ok(Number.isFinite(conversion.basisAmount) && conversion.basisAmount > 0, `${food.id}: ${conversion.unit} conversion must be positive`);
    }
    if (food.imageUrl?.startsWith("/food-images/")) {
      const path = fileURLToPath(new URL(`../public${food.imageUrl}`, import.meta.url));
      assert.ok(existsSync(path), `${food.id}: local image file is missing`);
    } else if (food.imageUrl) {
      assert.match(food.imageUrl, /^https:\/\//, `${food.id}: remote image must use HTTPS`);
    }
  }
});

test("every exact CardIQ title lands on a real, fully named catalogue variant", () => {
  const retailerTitles = exactCardIqMatches.map(([, title]) => title);
  assert.equal(new Set(retailerTitles).size, retailerTitles.length, "exact retailer titles must be unique");
  for (const [foodId] of exactCardIqMatches) {
    const food = byId.get(foodId);
    assert.ok(food, `${foodId}: exact purchase target is missing`);
    assert.ok(food.variant.trim(), `${foodId}: exact purchase target has no variant`);
  }
});

test("every reference CardIQ title lands on a real Reference-tier ingredient", () => {
  const retailerTitles = referenceCardIqMatches.map(([, title]) => title);
  assert.equal(new Set(retailerTitles).size, retailerTitles.length, "reference retailer titles must be unique");
  for (const [foodId] of referenceCardIqMatches) {
    const food = byId.get(foodId);
    assert.ok(food, `${foodId}: reference purchase target is missing`);
    assert.equal(food.category, "Ingredient", `${foodId}: reference purchase target must be an open ingredient`);
    assert.equal(food.source.trust, "Reference", `${foodId}: reference purchase target must retain Reference provenance`);
  }
});

test("known cross-object photo corruptions and unsafe duplicate products cannot return", () => {
  const wrongFragments: Record<string, string[]> = {
    tomato: ["ars_cucumber"],
    onion: ["pepper"],
    broccoli: ["courge", "calabash"],
    oil: ["huevo_frito", "fried_egg"],
    almonds: ["skippy"],
    "greek-yogurt-nonfat": ["reis", "brown_rice"],
    tofu: ["panir", "paneer"],
    potato: ["sprout"],
    lettuce: ["solanum", "eggplant"],
    "coconut-water": ["murukku"],
    "rice-flour": ["tamarind"],
    "kurkure-masala-munch": ["kurkure_logo", "wordmark"],
  };
  for (const [id, fragments] of Object.entries(wrongFragments)) {
    const image = byId.get(id)?.imageUrl?.toLowerCase() ?? "";
    for (const fragment of fragments) assert.ok(!image.includes(fragment), `${id}: inherited wrong photo fragment ${fragment}`);
  }
  for (const removed of ["cola-zero-sugar", "cola-classic", "kinley-strong-soda", "epigamia-turbo-shake", "monk-fruit-sweetener", "coca-cola-zero-250"]) {
    assert.equal(byId.has(removed), false, `${removed}: ambiguous or duplicate record must stay removed`);
  }
});

/**
 * A pack size changes how much you drank, never what a millilitre of it contains. Splitting
 * one product across a record per pack duplicates the same panel, and duplicated numbers
 * drift apart the moment one copy is corrected — which is the whole reason this is a rule
 * and not a preference. Genuinely different formulations (Zero Sugar vs Diet vs Original)
 * keep their own records, because those panels really do differ.
 */
test("one product is one record: pack size never earns a second catalogue entry", () => {
  const byProduct = new Map<string, typeof nutritionItems>();
  for (const food of nutritionItems) {
    // Different flavours/formulations may legitimately publish the same panel; the
    // variant is part of product identity, while pack size is not.
    const key = `${food.brand}|${food.name}|${food.variant}|${food.amount}${food.unit}|${food.calories}|${food.protein}|${food.carbs}|${food.fat}|${food.fiber}`.toLowerCase();
    byProduct.set(key, [...(byProduct.get(key) ?? []), food]);
  }
  for (const [key, group] of byProduct) {
    assert.equal(group.length, 1, `${key}: identical panel split across ${group.map((food) => food.id).join(", ")} — give the one record a pack size instead`);
  }

  // The specific split this rule was written for.
  const zero = byId.get("coca-cola-zero")!;
  assert.deepEqual(zero.packSizes?.map((pack) => pack.amount), [250, 750, 2000]);
  assert.equal(zero.variant, "Zero Sugar", "the variant names the formulation, not a pack");

  // …and the distinction it must not overreach into.
  assert.notEqual(byId.get("coca-cola-original")!.calories, zero.calories, "Original and Zero Sugar are different panels and stay separate records");
  assert.ok(byId.has("diet-coke"), "Diet Coke is its own formulation, not a Zero Sugar pack");
});

test("a declared pack size must be usable, or it must not render at all", () => {
  for (const food of nutritionItems) {
    if (!food.packSizes) continue;
    const usable = usablePackSizes(food);
    assert.equal(usable.length, food.packSizes.length, `${food.id}: every declared pack size must survive validation`);
    const limit = getQuantityLimit(food.basis?.unit ?? food.unit);
    for (const pack of usable) {
      assert.ok(pack.amount > 0 && pack.amount <= limit, `${food.id}: "${pack.label}" is outside what that unit can log`);
    }
  }

  // Junk is dropped rather than rendered as a chip that would fill an impossible amount.
  const junk = usablePackSizes({ packSizes: [
    { label: "", amount: 250 },
    { label: "negative", amount: -1 },
    { label: "infinite", amount: Number.POSITIVE_INFINITY },
    { label: "nan", amount: Number.NaN },
    { label: "over the ceiling", amount: 5001 },
    { label: "ok", amount: 250 },
    { label: "ok", amount: 250 },
  ] as never });
  assert.deepEqual(junk, [{ label: "ok", amount: 250 }], "only the one sane, non-duplicated pack survives");
  assert.deepEqual(usablePackSizes({ packSizes: undefined }), []);
  assert.deepEqual(usablePackSizes({ packSizes: "not an array" as never }), []);
});

test("the unresolved Nutri Hatch panel cannot enter the loggable catalogue", () => {
  // Its published 647 kcal conflicts with the listed macros, and its old 6/30-piece
  // shortcuts filled 6/30 grams. Keep the research record, not a loggable number.
  assert.equal(byId.has("nutri-hatch-white-eggs"), false);
  assert.equal(exactCardIqMatches.some(([id]) => id === "nutri-hatch-white-eggs"), false);
});

test("high-risk corrected packs retain their exact size and disclosure state", () => {
  const chana = byId.get("24-mantra-kabuli-chana")!;
  assert.equal(chana.variant, "908 g (2 lb) pouch");
  assert.equal(chana.conversions?.find((item) => item.unit === "pack")?.basisAmount, 908);

  const bambino = byId.get("bambino-vermicelli")!;
  assert.equal(bambino.variant, "Plain · 450 g pack · dry");
  assert.equal(bambino.fiberDeclared, false, "an omitted panel field is unknown, not zero");

  assert.match(byId.get("sids-farm-high-protein-milk")?.imageUrl ?? "", /sidsfarm\.com/);
  assert.match(byId.get("milkymist-greek-yogurt")?.imageUrl ?? "", /890\/408\/330\/2292/);
  assert.match(byId.get("health-factory-protein-bread")?.imageUrl ?? "", /890\/800\/905\/9246/);
});

test("automatic Wikipedia sourcing excludes branded and state-sensitive foods", () => {
  const forbidden = [
    "coca-cola-original", "coca-cola-zero", "diet-coke", "parle-g", "maggi-masala-noodles",
    "chicken-breast", "chicken-curry-cut-raw", "whole-egg", "brown-rice", "rice-white-cooked",
    "moong-dal-cooked", "green-peas-cooked", "coriander-powder", "tamarind-pulp",
  ];
  for (const id of forbidden) assert.equal(Object.hasOwn(articles, id), false, `${id}: exact visual form cannot be inferred from an article lead image`);
  assert.deepEqual(filterExistingPhotoMap({
    cucumber: "https://images.test/cucumber.jpg",
    "coca-cola-zero": "https://images.test/coke.jpg",
    "monk-fruit-sweetener": "https://images.test/plant.jpg",
    tofu: "not-https",
  }), { cucumber: "https://images.test/cucumber.jpg" }, "a stale resume file cannot reintroduce retired, branded or malformed candidates");
});
