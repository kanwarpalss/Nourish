export type NutritionSource = {
  label: string;
  url: string;
  // "Estimated" marks a log entry KP corrected or renamed by hand at log time — the fourth
  // provenance tier named in .claude/CLAUDE.md invariant 3. It is set only on a resolved log
  // entry (day-history.ts), never on a catalogue food, so the researched value for future
  // logs of the same food is never silently overwritten by one day's correction.
  trust: "Official label" | "Reference" | "Label mirror" | "Estimated" | "Personal";
};

export type NutritionUnit = "g" | "ml" | "scoop" | "pack" | "piece" | "serving";

export type NutritionConversion = {
  unit: NutritionUnit;
  /** How much of the nutrition-basis unit one of this unit contains. */
  basisAmount: number;
  label?: string;
};

/** One size a product is sold in. `amount` is in the food's basis unit. */
export type PackSize = { label: string; amount: number };

export const MAX_PACK_SIZES = 6;
export const MAX_PACK_SIZE_LABEL_LENGTH = 32;

/**
 * Pack chips only ever prefill a quantity, so a malformed one must simply not render —
 * it can never reach the diary, because the amount it fills still goes through
 * `isQuantityValid` before anything is logged.
 */
export function usablePackSizes(food: Pick<NutritionItem, "packSizes">): PackSize[] {
  if (!Array.isArray(food.packSizes)) return [];
  const seen = new Set<string>();
  return food.packSizes
    .filter((pack): pack is PackSize => Boolean(pack) && typeof pack === "object"
      && typeof pack.label === "string" && pack.label.trim().length > 0 && pack.label.length <= MAX_PACK_SIZE_LABEL_LENGTH
      && Number.isFinite(pack.amount) && pack.amount > 0 && pack.amount <= 5000)
    .filter((pack) => {
      const key = `${pack.label.trim()}|${pack.amount}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_PACK_SIZES);
}

export type NutritionItem = {
  id: string;
  name: string;
  brand: string;
  variant: string;
  amount: number;
  unit: NutritionUnit;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  /** False means the pack did not print fibre; zero is used only as a conservative lower bound. */
  fiberDeclared?: boolean;
  /**
   * `Ordered` is the legacy name for packaged groceries discovered through cardIQ.
   * New restaurant/menu entries use `OrderedFood`; keeping the values distinct prevents
   * Nandini milk from becoming an ordered meal merely because it came from Instamart.
   */
  category: "Ordered" | "Product" | "Ingredient" | "OrderedFood" | "Meal" | "Composite";
  availability: string;
  common?: boolean;
  aliases: string[];
  /** Hot-linked photo. Absent means the food falls back to a drawn icon. */
  imageUrl?: string;
  source: NutritionSource;
  /** True when the label's stated calories differ from protein×4 + carbs×4 + fat×9 by >10%. */
  energyMacroMismatch?: boolean;
  /** Absolute percentage difference between stated calories and protein/carbs/fat energy. */
  energyMacroDifferencePercent?: number;
  conversions?: NutritionConversion[];
  /**
   * The pack sizes this product is sold in, expressed in the item's own basis unit.
   *
   * A logging shortcut, never a second nutrition record: tapping one fills that amount, so
   * the diary still stores a real volume or weight. Nutrition per 100 ml/g is identical
   * across packs of the same formulation, which is exactly why a pack size must never earn
   * its own catalogue entry — Coca-Cola Zero Sugar is one product whether the bottle holds
   * 250 ml or 750 ml. A genuinely different formulation (Zero Sugar vs Diet vs Original)
   * still gets its own record, because those numbers really do differ.
   */
  packSizes?: PackSize[];
  basis?: { amount: number; unit?: NutritionUnit; calories: number; protein: number; carbs: number; fat: number; fiber: number };
  /** Present on composite dishes: the weighed parts this food was calculated from. */
  components?: Array<{ foodId: string; amount: number }>;
};

export type Meal = {
  id: string;
  name: string;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  time: string;
  totalMinutes: number;
  tags: string[];
  art: string;
  description: string;
  ingredients: string[];
  nutritionBasis: Array<{ foodId: string; amount: number }>;
  method: string[];
  sourceNote: string;
};

export const SOURCE_LINKS = {
  ifct: "https://www.nin.res.in/ebooks/IFCT2017_16122024.pdf",
  // The versioned PDF filename rotted to a 404. This viewer page is the stable landing
  // page for the 2024 guidelines and does not carry a build date in its URL.
  ninGuidelines: "https://www.nin.res.in/dietaryguidelines/index.html",
  usda: "https://fdc.nal.usda.gov/",
  fssai: "https://fssai.gov.in/upload/uploadfiles/files/Chapter%202_1%20%28Dairy%20products%20and%20analogues%29.pdf",
};

const usdaSource: NutritionSource = { label: "USDA FoodData Central", url: SOURCE_LINKS.usda, trust: "Reference" };
const ifctSource: NutritionSource = { label: "ICMR–NIN Indian Food Composition Tables 2017", url: SOURCE_LINKS.ifct, trust: "Reference" };

/**
 * FSSAI defines the fat and solids-not-fat boundaries for milk grades; it does not
 * publish one universal calorie/protein/carb panel for every brand. These are therefore
 * typical category references only. The exact pack in KP's hand always wins.
 */
const fssaiGradeSource: NutritionSource = { label: "FSSAI grade definition + typical macros · confirm your pack", url: SOURCE_LINKS.fssai, trust: "Reference" };

/**
 * Values transcribed from a published nutrition panel found online rather than from the
 * pack in KP's hand. Open Food Facts entries carry a barcode and a photograph of the
 * actual label, which is the strongest of these; brand and aggregator pages are weaker.
 *
 * The label values are retained as printed, even when label arithmetic is not internally
 * consistent. The app checks protein x4 + total carbohydrate x4 + fat x9: up to 10% is
 * treated as ordinary label rounding, while a larger gap is exposed with a visible `*`.
 * See data/NUTRITION_SOURCES.md for the evidence and disclosure policy.
 */
const labelMirror = (label: string, url: string): NutritionSource => ({ label, url, trust: "Label mirror" });
/** A real published panel used as a category reference — a different brand's pack, not KP's own. */
const referencedPanel = (label: string, url: string): NutritionSource => ({ label, url, trust: "Reference" });

const nutritionSeedItems: Array<Omit<NutritionItem, "brand" | "variant"> & { brand?: string; variant?: string }> = [
  {
    id: "nandini-goodlife-toned",
    imageUrl: "https://www.bbassets.com/media/uploads/p/m/100285703_15-nandini-goodlife-toned-milk.jpg",
    name: "GoodLife UHT toned milk",
    brand: "Nandini",
    variant: "1 L carton",
    amount: 100,
    unit: "ml",
    calories: 60,
    protein: 3.3,
    carbs: 4.8,
    fat: 3.1,
    fiber: 0,
    category: "Ordered",
    availability: "BigBasket · Bengaluru",
    common: true,
    aliases: ["milk", "toned milk", "good life", "kmf"],
    conversions: [{ unit: "pack", basisAmount: 1000, label: "1 carton" }],
    source: { label: "Current retailer label · KMF product", url: "https://www.bigbasket.com/pd/100285703/nandini-goodlife-toned-milk-1-l-carton/", trust: "Label mirror" },
  },
  {
    id: "epigamia-natural-greek",
    imageUrl: "https://www.bbassets.com/media/uploads/p/m/40046546_6-epigamia-greek-yogurt-natural.jpg",
    name: "Natural Greek yogurt",
    brand: "Epigamia",
    variant: "Natural · legacy 90 g cup",
    amount: 90,
    unit: "g",
    calories: 64,
    protein: 7,
    carbs: 3,
    fat: 2,
    fiber: 0,
    category: "Ordered",
    availability: "Instamart-style quick commerce",
    common: true,
    aliases: ["greek yoghurt", "curd", "dahi", "epigamia"],
    source: { label: "Product-label mirror · recheck exact pack", url: "https://www.eatthismuch.com/calories/greek-yogurt-natural-1806163", trust: "Label mirror" },
  },
  {
    id: "muscleblaze-biozyme-whey",
    imageUrl: "https://www.bbassets.com/media/uploads/p/m/40230229_1-muscleblaze-biozyme-whey-protein-improves-protein-absorption-by-50-rich-milk-chocolate.jpg",
    name: "Biozyme Whey · Rich Milk Chocolate",
    brand: "MuscleBlaze",
    variant: "Rich Milk Chocolate · 33 g scoop",
    amount: 1,
    unit: "scoop",
    calories: 131.68,
    protein: 25,
    carbs: 3.87,
    fat: 1.76,
    fiber: 0,
    category: "Ordered",
    availability: "Amazon India / brand store",
    common: true,
    aliases: ["whey", "protein powder", "biozyme", "shake"],
    source: { label: "MuscleBlaze official · 33 g scoop", url: "https://biozyme.muscleblaze.com/what-is-biozyme-whey.php", trust: "Official label" },
  },
  {
    id: "amul-high-protein-buttermilk",
    name: "High Protein Buttermilk",
    brand: "Amul",
    variant: "200 ml carton",
    amount: 1,
    unit: "pack",
    calories: 108,
    protein: 15,
    carbs: 8,
    fat: 1,
    fiber: 0,
    category: "Product",
    availability: "Amul online · India",
    common: true,
    aliases: ["chaas", "buttermilk", "protein drink"],
    source: { label: "Amul official · 200 ml pack", url: "https://shop.amul.com/en/product/amul-high-protein-buttermilk-200-ml-or-pack-of-30", trust: "Official label" },
  },
  {
    id: "amul-high-protein-paneer",
    imageUrl: "https://shop.amul.com/s/62fa94df8c13af2e242eba16/671b30a3caec6f032c8154ed/01-hero-image_amul-high-protein-paneer-400g.png",
    name: "High Protein Paneer",
    brand: "Amul",
    variant: "400 g tin",
    amount: 100,
    unit: "g",
    calories: 170,
    protein: 25,
    carbs: 4,
    fat: 6,
    fiber: 0,
    category: "Product",
    availability: "Amul online · India",
    common: true,
    aliases: ["low fat paneer", "cottage cheese", "amul paneer"],
    conversions: [{ unit: "pack", basisAmount: 400, label: "1 tin" }],
    source: { label: "Amul official · current 400 g tin", url: "https://shop.amul.com/en/product/amul-high-protein-paneer-400-g-or-pack-of-2", trust: "Official label" },
  },
  { id: "banana", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/31/Cavendish_banana_from_Maracaibo.jpg/330px-Cavendish_banana_from_Maracaibo.jpg", name: "Banana · medium", amount: 118, unit: "g", calories: 105, protein: 1.3, carbs: 27, fat: 0.4, fiber: 3.1, category: "Ingredient", availability: "Bengaluru staple", common: true, aliases: ["kela", "fruit"], conversions: [{ unit: "piece", basisAmount: 118, label: "1 medium banana" }], source: usdaSource },
  { id: "chia", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Chia_Seeds_with_the_word_Chia_spelled_out.jpg/330px-Chia_Seeds_with_the_word_Chia_spelled_out.jpg", name: "Chia seeds", amount: 25, unit: "g", calories: 122, protein: 4.1, carbs: 10.5, fat: 7.7, fiber: 8.6, category: "Ingredient", availability: "BigBasket · Bengaluru", common: true, aliases: ["seeds", "omega 3", "pudding"], source: usdaSource },
  { id: "oats", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Rolled_oats.jpg/330px-Rolled_oats.jpg", name: "Rolled oats · dry", amount: 40, unit: "g", calories: 152, protein: 5.3, carbs: 27.1, fat: 2.6, fiber: 4, category: "Ingredient", availability: "Widely available in India", aliases: ["oatmeal", "porridge"], source: usdaSource },
  { id: "cauliflower", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Chou-fleur_02.jpg/500px-Chou-fleur_02.jpg", name: "Cauliflower · raw", amount: 250, unit: "g", calories: 63, protein: 4.8, carbs: 12.4, fat: 0.7, fiber: 5, category: "Ingredient", availability: "Bengaluru produce", aliases: ["gobi", "cauliflower rice", "vegetable"], source: usdaSource },
  { id: "chicken-breast", name: "Chicken breast · cooked", amount: 150, unit: "g", calories: 248, protein: 46.5, carbs: 0, fat: 5.4, fiber: 0, category: "Ingredient", availability: "Bengaluru poultry / quick commerce", aliases: ["boneless chicken", "roasted chicken"], source: usdaSource },
  { id: "rajma-cooked", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6a/Rajma_Red_Kidney_Bean_dish_India.jpg/330px-Rajma_Red_Kidney_Bean_dish_India.jpg", name: "Rajma · cooked", amount: 150, unit: "g", calories: 191, protein: 13, carbs: 34.2, fat: 0.8, fiber: 9.6, category: "Ingredient", availability: "Bengaluru staple", aliases: ["kidney beans", "beans"], source: usdaSource },
  { id: "quinoa-cooked", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Red_quinoa.png/330px-Red_quinoa.png", name: "Quinoa · cooked", amount: 150, unit: "g", calories: 180, protein: 6.6, carbs: 31.9, fat: 2.9, fiber: 4.2, category: "Ingredient", availability: "BigBasket / supermarkets", aliases: ["grain", "seed"], source: usdaSource },
  { id: "spinach", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Spinach_leaves.jpg/330px-Spinach_leaves.jpg", name: "Spinach · raw", amount: 100, unit: "g", calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4, fiber: 2.2, category: "Ingredient", availability: "Bengaluru produce", aliases: ["palak", "greens"], source: usdaSource },
  { id: "egg-whites", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Bowl_of_egg_whites.jpg/330px-Bowl_of_egg_whites.jpg", name: "Egg whites", amount: 100, unit: "g", calories: 52, protein: 10.9, carbs: 0.7, fat: 0.2, fiber: 0, category: "Ingredient", availability: "Bengaluru staple", aliases: ["eggs", "albumen"], conversions: [{ unit: "piece", basisAmount: 33, label: "1 large egg white" }], source: usdaSource },
  { id: "cocoa", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Cocoa_powder.jpg/330px-Cocoa_powder.jpg", name: "Unsweetened cocoa powder", amount: 20, unit: "g", calories: 46, protein: 3.9, carbs: 11.6, fat: 2.7, fiber: 7.4, category: "Ingredient", availability: "Baking aisle / online India", aliases: ["cacao", "chocolate", "brownie"], source: usdaSource },
  { id: "chickpeas-cooked", name: "Chickpeas · cooked", amount: 100, unit: "g", calories: 164, protein: 8.9, carbs: 27.4, fat: 2.6, fiber: 7.6, category: "Ingredient", availability: "Bengaluru staple", aliases: ["chana", "kabuli chana", "garbanzo"], source: usdaSource },
  { id: "green-peas-cooked", name: "Green peas · cooked", amount: 100, unit: "g", calories: 84, protein: 5.4, carbs: 15.6, fat: 0.4, fiber: 5.5, category: "Ingredient", availability: "Bengaluru produce / frozen aisle", aliases: ["matar", "peas"], source: usdaSource },
  { id: "mango", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Mango_and_cross_sections.jpg/330px-Mango_and_cross_sections.jpg", name: "Mango · raw", amount: 150, unit: "g", calories: 90, protein: 1.2, carbs: 22.5, fat: 0.6, fiber: 2.4, category: "Ingredient", availability: "Seasonal Bengaluru produce", aliases: ["aam", "fruit"], source: usdaSource },
  { id: "strawberries", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Organic-strawberries_Canada.jpg/330px-Organic-strawberries_Canada.jpg", name: "Strawberries · raw", amount: 100, unit: "g", calories: 32, protein: 0.7, carbs: 7.7, fat: 0.3, fiber: 2, category: "Ingredient", availability: "Seasonal / frozen Bengaluru", aliases: ["berries", "fruit"], source: usdaSource },
  { id: "pomegranate", name: "Pomegranate arils", amount: 100, unit: "g", calories: 83, protein: 1.7, carbs: 18.7, fat: 1.2, fiber: 4, category: "Ingredient", availability: "Bengaluru produce", aliases: ["anar", "fruit"], source: usdaSource },
  { id: "papaya", name: "Papaya · raw", amount: 100, unit: "g", calories: 43, protein: 0.5, carbs: 10.8, fat: 0.3, fiber: 1.7, category: "Ingredient", availability: "Bengaluru produce", common: true, aliases: ["papaya", "papita", "kappalanga", "omakka", "lady red papaya"], source: usdaSource },
  // --- Fifth research pass (2026-09-04): generic reference ingredients for the raw produce
  // that fills most of the remaining unmatched cardIQ rows. Never cardIQ-matched (a purchase
  // stays a manual pick) — these exist so the food is searchable at all. (Avocado, guava and
  // mint already existed earlier in this file — found by the duplicate-id test, not added
  // again here.)
  { id: "watermelon", name: "Watermelon · raw", amount: 100, unit: "g", calories: 30, protein: 0.6, carbs: 7.6, fat: 0.15, fiber: 0.4, category: "Ingredient", availability: "Bengaluru produce", aliases: ["watermelon", "tarbuj"], source: usdaSource },
  { id: "mushroom-button", name: "Button mushroom · raw", amount: 100, unit: "g", calories: 22, protein: 3.1, carbs: 3.3, fat: 0.3, fiber: 1, category: "Ingredient", availability: "Bengaluru quick commerce", aliases: ["mushroom", "button mushroom"], source: usdaSource },
  { id: "okra", name: "Okra · raw", amount: 100, unit: "g", calories: 33, protein: 1.9, carbs: 7.5, fat: 0.2, fiber: 3.2, category: "Ingredient", availability: "Bengaluru produce", aliases: ["okra", "bhindi", "ladies finger", "ladys finger"], source: usdaSource },
  { id: "blueberries", name: "Blueberries · raw", amount: 100, unit: "g", calories: 57, protein: 0.74, carbs: 14.5, fat: 0.33, fiber: 2.4, category: "Ingredient", availability: "Imported / frozen Bengaluru", aliases: ["blueberries", "berries"], source: usdaSource },
  { id: "coconut-fresh", name: "Coconut meat · raw", amount: 100, unit: "g", calories: 354, protein: 3.3, carbs: 15.2, fat: 33.5, fiber: 9, category: "Ingredient", availability: "Bengaluru produce", aliases: ["coconut", "fresh coconut"], source: usdaSource },
  { id: "tender-coconut-water", name: "Tender coconut water", amount: 100, unit: "ml", calories: 19, protein: 0.72, carbs: 3.71, fat: 0.2, fiber: 1.1, category: "Ingredient", availability: "Bengaluru produce", aliases: ["coconut water", "tender coconut", "elaneer"], source: usdaSource },
  { id: "orange", name: "Orange · raw", amount: 100, unit: "g", calories: 47, protein: 0.94, carbs: 11.75, fat: 0.12, fiber: 2.4, category: "Ingredient", availability: "Bengaluru produce", aliases: ["orange", "mini orange", "santra"], source: usdaSource },
  { id: "sweet-corn", name: "Sweet corn · raw", amount: 100, unit: "g", calories: 86, protein: 3.27, carbs: 18.7, fat: 1.35, fiber: 2, category: "Ingredient", availability: "Bengaluru produce", aliases: ["sweet corn", "corn", "makka"], source: usdaSource },
  { id: "apple", name: "Apple · raw", amount: 100, unit: "g", calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fiber: 2.4, category: "Ingredient", availability: "Bengaluru produce", common: true, aliases: ["apple", "shimla apple", "seb"], source: usdaSource },
  { id: "chicken-liver-raw", name: "Chicken liver · raw", amount: 100, unit: "g", calories: 111, protein: 16.9, carbs: 0.73, fat: 4.8, fiber: 0, category: "Ingredient", availability: "Bengaluru poultry / quick commerce", aliases: ["chicken liver"], source: usdaSource },
  { id: "chicken-thigh-boneless-raw", name: "Chicken thigh · boneless, skinless, raw", amount: 100, unit: "g", calories: 121, protein: 20.1, carbs: 0, fat: 4.1, fiber: 0, category: "Ingredient", availability: "Bengaluru poultry / quick commerce", aliases: ["chicken thigh", "boneless chicken thigh"], source: usdaSource },
  // Bone-in cuts (curry cut, leg quarter, drumstick with bone, "chicken bones", "soup
  // pieces") are deliberately NOT added: bone content varies by cut and butcher enough that
  // a per-100g figure without a real manufacturer panel would be a guess dressed as a fact.
  { id: "chicken-breast-boneless-raw", name: "Chicken breast · boneless, skinless, raw", amount: 100, unit: "g", calories: 120, protein: 22.5, carbs: 0, fat: 2.62, fiber: 0, category: "Ingredient", availability: "Bengaluru poultry / quick commerce", common: true, aliases: ["chicken breast", "boneless chicken breast", "raw chicken breast"], source: usdaSource },
  { id: "chicken-leg-boneless-raw", name: "Chicken leg · boneless, skinless, raw", amount: 100, unit: "g", calories: 119, protein: 20.4, carbs: 0, fat: 3.8, fiber: 0, category: "Ingredient", availability: "Bengaluru poultry / quick commerce", aliases: ["chicken leg", "boneless chicken leg"], source: usdaSource },
  { id: "cucumber", name: "Cucumber · raw", amount: 100, unit: "g", calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1, fiber: 0.5, category: "Ingredient", availability: "Bengaluru produce", aliases: ["kheera", "salad", "kachumber"], source: usdaSource },
  { id: "tomato", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Tomato_je.jpg/500px-Tomato_je.jpg", name: "Tomato · raw", amount: 100, unit: "g", calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2, category: "Ingredient", availability: "Bengaluru produce", aliases: ["tamatar", "salad", "kachumber"], source: usdaSource },
  { id: "capsicum", name: "Green capsicum · raw", amount: 100, unit: "g", calories: 20, protein: 0.9, carbs: 4.6, fat: 0.2, fiber: 1.7, category: "Ingredient", availability: "Bengaluru produce", aliases: ["bell pepper", "shimla mirch"], source: usdaSource },
  { id: "red-capsicum", name: "Red capsicum · raw", amount: 100, unit: "g", calories: 31, protein: 1, carbs: 6, fat: 0.3, fiber: 2.1, category: "Ingredient", availability: "Bengaluru produce", aliases: ["red bell pepper", "red shimla mirch", "red capsicum"], source: usdaSource },
  { id: "onion", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Mixed_onions.jpg/500px-Mixed_onions.jpg", name: "Onion · raw", amount: 100, unit: "g", calories: 40, protein: 1.1, carbs: 9.3, fat: 0.1, fiber: 1.7, category: "Ingredient", availability: "Bengaluru produce", aliases: ["pyaaz", "salad", "kachumber"], source: usdaSource },
  { id: "carrot", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Vegetable-Carrot-Bundle-wStalks.jpg/500px-Vegetable-Carrot-Bundle-wStalks.jpg", name: "Carrot · raw", amount: 100, unit: "g", calories: 41, protein: 0.9, carbs: 9.6, fat: 0.2, fiber: 2.8, category: "Ingredient", availability: "Bengaluru produce", aliases: ["gajar", "vegetable"], source: usdaSource },
  { id: "green-beans", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/Heaps_of_beans.jpg/500px-Heaps_of_beans.jpg", name: "Green beans · raw", amount: 100, unit: "g", calories: 31, protein: 1.8, carbs: 7, fat: 0.2, fiber: 2.7, category: "Ingredient", availability: "Bengaluru produce", aliases: ["french beans", "beans", "vegetable"], source: usdaSource },
  { id: "bottle-gourd", name: "Bottle gourd · raw", amount: 100, unit: "g", calories: 14, protein: 0.6, carbs: 3.4, fat: 0.1, fiber: 0.5, category: "Ingredient", availability: "Bengaluru produce", aliases: ["lauki", "doodhi", "sorekaayi"], source: usdaSource },
  { id: "broccoli", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/Broccoli_and_cross_section_edit.jpg/500px-Broccoli_and_cross_section_edit.jpg", name: "Broccoli · raw", amount: 100, unit: "g", calories: 34, protein: 2.8, carbs: 6.6, fat: 0.4, fiber: 2.6, category: "Ingredient", availability: "Bengaluru produce / quick commerce", aliases: ["broccoli", "vegetable"], source: usdaSource },
  { id: "pumpkin", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/FrenchMarketPumpkinsB.jpg/500px-FrenchMarketPumpkinsB.jpg", name: "Pumpkin · raw", amount: 100, unit: "g", calories: 26, protein: 1, carbs: 6.5, fat: 0.1, fiber: 0.5, category: "Ingredient", availability: "Bengaluru produce", aliases: ["kaddu", "squash"], source: usdaSource },
  // Counted in pieces, not grams: "how many calories in one egg" should not require KP to
  // know that a large egg is about 50 g of edible portion.
  { id: "whole-egg", name: "Whole egg · large", amount: 1, unit: "piece", calories: 72, protein: 6.3, carbs: 0.4, fat: 4.8, fiber: 0, category: "Ingredient", availability: "1 large egg · about 50 g edible", common: true, aliases: ["egg", "anda", "eggs", "boiled egg"], source: usdaSource },
  { id: "oil", name: "Cooking oil · reference", amount: 5, unit: "g", calories: 45, protein: 0, carbs: 0, fat: 5, fiber: 0, category: "Ingredient", availability: "Bengaluru staple", aliases: ["measured oil", "fat"], conversions: [{ unit: "ml", basisAmount: 0.92, label: "1 ml" }], source: usdaSource },
  { id: "peanut-butter", name: "Peanut butter · smooth", amount: 32, unit: "g", calories: 188, protein: 8, carbs: 6, fat: 16, fiber: 1.9, category: "Ingredient", availability: "Widely available in India", aliases: ["groundnut butter", "spread"], source: usdaSource },
  { id: "almonds", name: "Almonds", amount: 28, unit: "g", calories: 164, protein: 6, carbs: 6.1, fat: 14.2, fiber: 3.5, category: "Ingredient", availability: "Bengaluru staple", aliases: ["badam", "nuts"], source: usdaSource },
  { id: "flax", name: "Flax seeds", amount: 20, unit: "g", calories: 107, protein: 3.7, carbs: 5.8, fat: 8.4, fiber: 5.5, category: "Ingredient", availability: "Online / supermarkets India", aliases: ["alsi", "seeds", "linseed"], source: usdaSource },
  { id: "sweet-potato", name: "Sweet potato · cooked", amount: 200, unit: "g", calories: 180, protein: 4, carbs: 41.4, fat: 0.3, fiber: 6.6, category: "Ingredient", availability: "Bengaluru produce", aliases: ["shakarkandi", "root vegetable"], source: usdaSource },
  // Raw and cooked sweet potato are distinct nutrition states, not duplicate records.
  { id: "sweet-potato-raw", name: "Sweet potato · raw", amount: 100, unit: "g", calories: 86, protein: 1.57, carbs: 20.12, fat: 0.05, fiber: 3, category: "Ingredient", availability: "Bengaluru produce", aliases: ["shakarkandi", "raw sweet potato", "root vegetable"], source: usdaSource },
  // Colour and plant part are meaningful food identities: neither is a pack-size variant.
  { id: "yellow-capsicum", name: "Yellow capsicum · raw", amount: 100, unit: "g", calories: 27, protein: 1, carbs: 6.32, fat: 0.21, fiber: 0.9, category: "Ingredient", availability: "Bengaluru produce", aliases: ["yellow bell pepper", "yellow shimla mirch"], source: usdaSource },
  { id: "spring-onion", name: "Spring onion · raw", amount: 100, unit: "g", calories: 32, protein: 1.83, carbs: 7.34, fat: 0.19, fiber: 2.6, category: "Ingredient", availability: "Bengaluru produce", aliases: ["green onion", "scallion", "onion spring"], source: usdaSource },
  { id: "brown-rice", name: "Brown rice · cooked", amount: 150, unit: "g", calories: 185, protein: 3.9, carbs: 38.4, fat: 1.6, fiber: 2.4, category: "Ingredient", availability: "Widely available in India", aliases: ["whole grain rice", "chawal"], source: usdaSource },
  { id: "greek-yogurt-nonfat", name: "Greek yogurt · non-fat reference", amount: 200, unit: "g", calories: 118, protein: 20.4, carbs: 7.2, fat: 0.8, fiber: 0, category: "Ingredient", availability: "Use exact local pack when available", aliases: ["strained yogurt", "hung curd", "dahi"], source: usdaSource },

  // --- Milk-grade references. They help with rough manual logging, but never auto-match a
  // commercial purchase because the legal grade does not define one universal macro panel.
  { id: "milk-toned", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Glass_of_Milk_%2833657535532%29.jpg/500px-Glass_of_Milk_%2833657535532%29.jpg", name: "Toned milk · category reference", amount: 100, unit: "ml", calories: 59, protein: 3.2, carbs: 4.8, fat: 3.0, fiber: 0, category: "Ingredient", availability: "FSSAI grade: at least 3.0% fat and 8.5% SNF; pack may differ", common: true, aliases: ["milk", "doodh", "amul taaza", "nandini"], source: fssaiGradeSource },
  { id: "milk-double-toned", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Glass_of_Milk_%2833657535532%29.jpg/500px-Glass_of_Milk_%2833657535532%29.jpg", name: "Double toned milk · category reference", amount: 100, unit: "ml", calories: 47, protein: 3.4, carbs: 5.1, fat: 1.5, fiber: 0, category: "Ingredient", availability: "FSSAI grade: at least 1.3% fat and 9.0% SNF; pack may differ", aliases: ["milk", "doodh", "low fat milk"], source: fssaiGradeSource },
  { id: "milk-skimmed", name: "Skimmed milk · category reference", amount: 100, unit: "ml", calories: 36, protein: 3.5, carbs: 5.0, fat: 0.2, fiber: 0, category: "Ingredient", availability: "FSSAI grade: no more than 0.5% fat; pack may differ", aliases: ["milk", "skim", "slim n trim", "fat free milk"], source: fssaiGradeSource },
  { id: "milk-full-cream", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Glass_of_Milk_%2833657535532%29.jpg/500px-Glass_of_Milk_%2833657535532%29.jpg", name: "Full cream milk · category reference", amount: 100, unit: "ml", calories: 88, protein: 3.4, carbs: 5.1, fat: 6.0, fiber: 0, category: "Ingredient", availability: "FSSAI grade: at least 6.0% fat and 9.0% SNF; pack may differ", aliases: ["milk", "doodh", "whole milk"], source: fssaiGradeSource },
  { id: "milk-cow-whole", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Glass_of_Milk_%2833657535532%29.jpg/500px-Glass_of_Milk_%2833657535532%29.jpg", name: "Whole cow milk · farm fresh", amount: 100, unit: "ml", calories: 73, protein: 3.3, carbs: 4.8, fat: 4.5, fiber: 0, category: "Ingredient", availability: "About 4.5% fat, unstandardised", aliases: ["milk", "cow milk", "sids farm", "akshayakalpa", "country delight"], source: ifctSource },

  // --- Curd, paneer, cheese
  { id: "curd-dahi", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ed/Curd_Setting.jpg/500px-Curd_Setting.jpg", name: "Curd · dahi, set from toned milk", amount: 100, unit: "g", calories: 57, protein: 3.1, carbs: 4.5, fat: 3.0, fiber: 0, category: "Ingredient", availability: "Bengaluru staple", common: true, aliases: ["dahi", "yogurt", "yoghurt", "nandini curd", "sids farm curd"], source: ifctSource },
  { id: "paneer-whole-milk", name: "Paneer · whole milk", amount: 100, unit: "g", calories: 296, protein: 18.9, carbs: 1.2, fat: 24.0, fiber: 0, category: "Ingredient", availability: "Bengaluru staple", aliases: ["cottage cheese", "malai paneer", "heritage", "nandini paneer"], source: ifctSource },
  { id: "tofu", name: "Tofu · firm", amount: 100, unit: "g", calories: 83, protein: 8.1, carbs: 1.9, fat: 4.8, fiber: 0.3, category: "Ingredient", availability: "Quick commerce Bengaluru", aliases: ["soya paneer", "bean curd", "vegan paneer", "soyarich"], source: usdaSource },
  { id: "cheese-processed", name: "Processed cheese · block or cube", amount: 100, unit: "g", calories: 313, protein: 20.0, carbs: 2.0, fat: 25.0, fiber: 0, category: "Ingredient", availability: "Amul / D'lecta style", aliases: ["cheese", "cheddar", "cheese cube", "cheese block"], source: usdaSource },
  { id: "cheese-slice", name: "Cheese slice", amount: 1, unit: "piece", calories: 63, protein: 4.0, carbs: 0.4, fat: 5.0, fiber: 0, category: "Ingredient", availability: "About 20 g per slice", aliases: ["cheese", "laughing cow", "sandwich cheese"], source: usdaSource },
  { id: "dairy-cream", name: "Dairy cream · 25% fat", amount: 100, unit: "ml", calories: 247, protein: 2.1, carbs: 3.5, fat: 25.0, fiber: 0, category: "Ingredient", availability: "UHT cream, Bengaluru", aliases: ["cream", "malai", "dlecta", "milky mist cream"], source: usdaSource },

  // --- Grains and flours. Atta is the base for chapati.
  { id: "atta-whole-wheat", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/Atta_flour.jpg/500px-Atta_flour.jpg", name: "Whole wheat atta · flour", amount: 100, unit: "g", calories: 321, protein: 12.1, carbs: 69.4, fat: 1.7, fiber: 11.4, category: "Ingredient", availability: "Chakki atta, Bengaluru staple", common: true, aliases: ["atta", "wheat flour", "gehu", "chapati flour", "roti flour"], source: ifctSource },
  { id: "rice-white-cooked", name: "White rice · cooked", amount: 150, unit: "g", calories: 195, protein: 4.0, carbs: 42.3, fat: 0.3, fiber: 0.6, category: "Ingredient", availability: "Bengaluru staple", aliases: ["chawal", "rice", "steamed rice"], source: usdaSource },
  { id: "poha-dry", name: "Poha · flattened rice, dry", amount: 100, unit: "g", calories: 346, protein: 6.6, carbs: 77.3, fat: 1.2, fiber: 2.5, category: "Ingredient", availability: "Bengaluru staple", aliases: ["poha", "avalakki", "flattened rice"], source: ifctSource },
  { id: "vermicelli-dry", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Fideo_%28coiled_vermicelli%29.JPG/500px-Fideo_%28coiled_vermicelli%29.JPG", name: "Vermicelli · roasted, dry", amount: 100, unit: "g", calories: 356, protein: 12.4, carbs: 71.5, fat: 1.5, fiber: 3.0, category: "Ingredient", availability: "Bengaluru staple", aliases: ["semiya", "sevai", "vermicelli"], source: ifctSource },
  { id: "bread-whole-wheat", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/Vegan_no-knead_whole_wheat_bread_loaf%2C_September_2010.jpg/500px-Vegan_no-knead_whole_wheat_bread_loaf%2C_September_2010.jpg", name: "Whole wheat bread · 1 slice", amount: 1, unit: "piece", calories: 74, protein: 3.6, carbs: 12.3, fat: 1.0, fiber: 2.0, category: "Ingredient", availability: "About 30 g per slice", aliases: ["bread", "brown bread", "atta bread", "zero maida"], source: usdaSource },
  { id: "bread-white", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Wei%C3%9Fbrot-1.jpg/500px-Wei%C3%9Fbrot-1.jpg", name: "White or sourdough bread · 1 slice", amount: 1, unit: "piece", calories: 80, protein: 2.9, carbs: 15.0, fat: 0.7, fiber: 0.8, category: "Ingredient", availability: "About 30 g per slice", aliases: ["bread", "sourdough", "sandwich bread", "pav"], source: usdaSource },

  // --- Pulses. Dry and cooked are kept separate because the difference is roughly 3x.
  { id: "moong-dal-dry", name: "Moong dal · dry", amount: 100, unit: "g", calories: 348, protein: 24.5, carbs: 59.0, fat: 1.2, fiber: 16.3, category: "Ingredient", availability: "Bengaluru staple", aliases: ["moong", "mung", "green gram", "dal"], source: ifctSource },
  { id: "moong-dal-cooked", name: "Moong dal · cooked", amount: 100, unit: "g", calories: 105, protein: 7.0, carbs: 19.1, fat: 0.4, fiber: 7.6, category: "Ingredient", availability: "Bengaluru staple", aliases: ["moong", "mung", "dal", "cooked dal"], source: ifctSource },
  { id: "toor-dal-cooked", name: "Toor dal · cooked", amount: 100, unit: "g", calories: 116, protein: 6.8, carbs: 20.6, fat: 0.4, fiber: 6.7, category: "Ingredient", availability: "Bengaluru staple", aliases: ["arhar", "tur", "dal", "sambar dal"], source: ifctSource },
  { id: "chana-dal-cooked", name: "Chana dal · cooked", amount: 100, unit: "g", calories: 121, protein: 6.8, carbs: 21.0, fat: 1.9, fiber: 5.8, category: "Ingredient", availability: "Bengaluru staple", aliases: ["chana", "bengal gram", "dal"], source: ifctSource },
  { id: "besan", name: "Besan · gram flour", amount: 100, unit: "g", calories: 387, protein: 22.4, carbs: 57.8, fat: 6.7, fiber: 10.8, category: "Ingredient", availability: "Bengaluru staple", aliases: ["besan", "gram flour", "chickpea flour"], source: ifctSource },
  { id: "chickpeas-dry", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Chickpea_BNC.jpg/500px-Chickpea_BNC.jpg", name: "Chickpeas · dry, uncooked", amount: 100, unit: "g", calories: 378, protein: 20.5, carbs: 62.9, fat: 6.0, fiber: 12.2, category: "Ingredient", availability: "Bengaluru staple", aliases: ["chana", "kabuli chana", "garbanzo", "chickpea"], source: usdaSource },
  { id: "sprouts-moong", name: "Moong sprouts · raw", amount: 100, unit: "g", calories: 30, protein: 3.0, carbs: 5.9, fat: 0.2, fiber: 1.8, category: "Ingredient", availability: "Bengaluru quick commerce", aliases: ["sprouts", "mixed sprouts", "moong sprouts"], source: usdaSource },

  // --- Produce and snacks appearing in KP's orders
  { id: "potato", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Patates.jpg/500px-Patates.jpg", name: "Potato · raw", amount: 100, unit: "g", calories: 77, protein: 2.0, carbs: 17.5, fat: 0.1, fiber: 2.2, category: "Ingredient", availability: "Bengaluru produce", aliases: ["aloo", "aloo gadde", "potato"], source: usdaSource },
  { id: "beetroot", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/Detroitdarkredbeets.png/500px-Detroitdarkredbeets.png", name: "Beetroot · raw", amount: 100, unit: "g", calories: 43, protein: 1.6, carbs: 9.6, fat: 0.2, fiber: 2.8, category: "Ingredient", availability: "Bengaluru produce", aliases: ["chukandar", "beet"], source: usdaSource },
  { id: "brinjal", name: "Brinjal · raw", amount: 100, unit: "g", calories: 25, protein: 1.0, carbs: 5.9, fat: 0.2, fiber: 3.0, category: "Ingredient", availability: "Bengaluru produce", aliases: ["baingan", "eggplant", "badanekaayi", "aubergine"], source: usdaSource },
  { id: "lettuce", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/da/Iceberg_lettuce_in_SB.jpg/500px-Iceberg_lettuce_in_SB.jpg", name: "Lettuce · raw", amount: 100, unit: "g", calories: 15, protein: 1.4, carbs: 2.9, fat: 0.2, fiber: 1.3, category: "Ingredient", availability: "Bengaluru quick commerce", aliases: ["lettuce", "romaine", "salad leaves"], source: usdaSource },
  { id: "avocado", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Persea_americana_fruit_2.JPG/500px-Persea_americana_fruit_2.JPG", name: "Avocado · raw", amount: 100, unit: "g", calories: 160, protein: 2.0, carbs: 8.5, fat: 14.7, fiber: 6.7, category: "Ingredient", availability: "Bengaluru quick commerce", aliases: ["avocado", "butter fruit", "hass"], source: usdaSource },
  { id: "guava", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/88/Guava_pink_fruit.jpg/500px-Guava_pink_fruit.jpg", name: "Guava · raw", amount: 100, unit: "g", calories: 68, protein: 2.6, carbs: 14.3, fat: 1.0, fiber: 5.4, category: "Ingredient", availability: "Bengaluru produce", aliases: ["amrood", "seebe hannu", "guava"], source: usdaSource },
  { id: "makhana", name: "Makhana · fox nuts", amount: 30, unit: "g", calories: 104, protein: 2.9, carbs: 23.1, fat: 0.1, fiber: 4.5, category: "Ingredient", availability: "Bengaluru quick commerce", common: true, aliases: ["makhana", "phool makhana", "fox nuts", "lotus seeds", "nuts about you"], source: ifctSource },
  { id: "peanuts-raw", name: "Peanuts · raw", amount: 30, unit: "g", calories: 170, protein: 7.7, carbs: 4.8, fat: 14.7, fiber: 2.6, category: "Ingredient", availability: "Bengaluru staple", aliases: ["moongphali", "groundnut", "peanut"], source: usdaSource },
  { id: "chicken-curry-cut-raw", name: "Chicken · raw, curry cut skinless", amount: 100, unit: "g", calories: 143, protein: 20.5, carbs: 0, fat: 6.6, fiber: 0, category: "Ingredient", availability: "Bengaluru poultry", aliases: ["chicken", "murgh", "curry cut", "sabzi chicken"], source: usdaSource },

  // --- Branded products KP repeatedly buys, transcribed from published nutrition panels.
  // The 225 g tub (barcode 8904083302346) declares an identical panel to the 100 g cup, so
  // it is a pack size on this record rather than a new one. The 700 g tub (barcode …438)
  // declares a different panel (80.2 kcal, 8.6 g protein) and stays its own record.
  { id: "milkymist-greek-yogurt", imageUrl: "https://images.openfoodfacts.org/images/products/890/408/330/2292/front_en.31.400.jpg", name: "Greek yogurt", brand: "Milky Mist", variant: "Natural", amount: 100, unit: "g", calories: 77.8, protein: 8, carbs: 6.5, fat: 2.2, fiber: 0, category: "Ordered", availability: "Amazon · exact barcode-backed panel, sold as 100 g and 225 g", common: true, aliases: ["greek yogurt", "greek yoghurt", "milky mist", "milkymist", "curd", "dahi"], packSizes: [{ label: "100 g cup", amount: 100 }, { label: "225 g tub", amount: 225 }], source: labelMirror("Pack label · Open Food Facts, barcode 8904083302292", "https://world.openfoodfacts.org/product/8904083302292") },
  { id: "health-factory-protein-bread", imageUrl: "https://images.openfoodfacts.org/images/products/890/800/905/9246/front_en.8.400.jpg", name: "Zero Maida Protein Bread", brand: "The Health Factory", variant: "250 g loaf", amount: 100, unit: "g", calories: 242, protein: 15.24, carbs: 41.5, fat: 1.68, fiber: 4.88, category: "Ordered", availability: "Amazon · exact 250 g barcode-backed loaf", aliases: ["protein bread", "zero maida", "health factory", "bread"], conversions: [{ unit: "pack", basisAmount: 250, label: "1 loaf" }], source: labelMirror("Manufacturer identity + barcode-backed panel", "https://www.thehealthfactory.in/products/zero-maida-super-fibre-bread-copy") },
  { id: "cosmix-plant-protein", name: "No-Nonsense Plant Protein", brand: "Cosmix", variant: "Classic Unflavoured · 38 g scoop", amount: 1, unit: "scoop", calories: 145, protein: 23.5, carbs: 11.7, fat: 0.2, fiber: 0, category: "Ordered", availability: "Reference only; KP's Indonesian Cacao purchase is a different variant", aliases: ["cosmix", "plant protein", "vegan protein", "pea protein"], source: labelMirror("Published panel · 38 g scoop, Classic Unflavoured", "https://www.fatsecret.co.in/calories-nutrition/cosmix/no-nonsense-plant-protein/1-serving") },
  { id: "so-good-oat-unsweetened", imageUrl: "https://vegandaily.in/cdn/shop/files/40291203_5-so-good-plant-based-oat-beverage-unsweetened-creamy-rich-in-calcium-vitamins.png?v=1776155085&width=500", name: "Plant-Based Oat Beverage", brand: "So Good", variant: "Unsweetened Creamy · 200 ml carton", amount: 100, unit: "ml", calories: 59, protein: 1, carbs: 6.9, fat: 3, fiber: 0, category: "Ordered", availability: "Amazon · exact Unsweetened 200 ml carton", aliases: ["oat milk", "oat beverage", "so good", "plant milk", "dairy free milk"], conversions: [{ unit: "pack", basisAmount: 200, label: "1 carton" }], source: labelMirror("Current exact 200 ml retailer panel", "https://www.amazon.in/So-Good-Unsweetened-Preservatives-Cholesterol/dp/B0BR3RPBS5") },

  // --- Branded snacks and staples KP buys, transcribed from published panels.
  { id: "parle-g", name: "Parle-G glucose biscuits", brand: "Parle", variant: "Original · pack size not identified", amount: 100, unit: "g", calories: 454, protein: 6.9, carbs: 77.3, fat: 13, fiber: 0, category: "Ordered", availability: "Reference panel only; no purchase auto-match", aliases: ["parle g", "glucose biscuit", "biscuit", "parleg"], source: labelMirror("Published panel · Parle-G Original", "https://www.fatsecret.co.in/calories-nutrition/parle/parle-g-biscuits/100g") },
  { id: "maggi-masala-noodles", name: "2-Minute Instant Noodles", brand: "MAGGI", variant: "Favourite Masala Taste", amount: 100, unit: "g", calories: 384, protein: 8.2, carbs: 59.6, fat: 12.5, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon 12-cake multipack · current retailer panel", aliases: ["maggi", "noodles", "instant noodles", "masala noodles", "favourite masala"], packSizes: [{ label: "70 g cake", amount: 70 }, { label: "75 g cake", amount: 75 }, { label: "12 × 70 g pouch", amount: 840 }, { label: "12 × 75 g pouch", amount: 900 }], source: labelMirror("Current retailer nutrition panel · MAGGI Favourite Masala", "https://instamart.in/p/maggi-2-minute-instant-noodles-made-with-quality-spices-TNMFP0OWT3") },
  { id: "milkymist-skyr", name: "Skyr", brand: "Milky Mist", variant: "Natural · 225 g and 700 g tubs", amount: 100, unit: "g", calories: 101, protein: 11, carbs: 9.5, fat: 2.1, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket and Zepto · exact Natural Skyr product", aliases: ["milky mist skyr", "skyr yogurt", "high protein yogurt", "icelandic yogurt"], packSizes: [{ label: "225 g tub", amount: 225 }, { label: "700 g tub", amount: 700 }], source: labelMirror("Exact Natural Skyr panel mirror", "https://www.fatsecret.co.in/calories-nutrition/milky-mist/skyr-high-protein-plain-yogurt/100g?frc=True") },
  // --- Eighth research pass (2026-09-07): exact merchant identity plus a compatible panel.
  { id: "nandini-shubham-milk", name: "Shubham Milk", brand: "Nandini", variant: "Pasteurised standardised milk · 500 ml pouch", amount: 100, unit: "ml", calories: 73, protein: 3.3, carbs: 4.7, fat: 4.6, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact 500 ml pouch", aliases: ["nandini shubham milk", "shubham milk", "standardised milk"], packSizes: [{ label: "500 ml pouch", amount: 500 }], source: { label: "Nandini manufacturer nutrition panel", url: "https://manmul.coop/product/nandini-shubham-milk/", trust: "Official label" } },
  { id: "theobroma-whole-wheat-bread", name: "100% Whole Wheat Bread", brand: "Theobroma", variant: "Zero Maida · 250 g loaf", amount: 100, unit: "g", calories: 206, protein: 6.8, carbs: 37, fat: 3.2, fiber: 6.1, category: "Ordered", availability: "BigBasket · exact 250 g loaf", aliases: ["theobroma bread", "whole wheat bread", "zero maida bread"], packSizes: [{ label: "250 g loaf", amount: 250 }], source: labelMirror("Exact manufacturer product page with published label panel", "https://flowcery.com/products/theobroma-zero-maida-100-whole-wheat-bread-250-g") },
  { id: "millets-more-ragi-kurmura", name: "Ragi Kurmura", brand: "Millets & More", variant: "Ragi puffed grain · 200 g pack", amount: 100, unit: "g", calories: 378, protein: 7, carbs: 98, fat: 0.4, fiber: 12, category: "Ordered", availability: "BigBasket · exact 200 g pack", aliases: ["millets more ragi kurmura", "ragi kurmura", "ragi puffed grain"], packSizes: [{ label: "200 g pack", amount: 200 }], source: labelMirror("Exact product panel mirror", "https://www.mynetdiary.com/food/calories-in-ragi-kurmura-by-millets-more-serving-50438632-0.html") },
  { id: "toyo-kombucha-exotic-peach", name: "Kombucha", brand: "Toyo", variant: "Exotic Peach · low sugar · 330 ml bottle", amount: 100, unit: "ml", calories: 26.72, protein: 0.67, carbs: 6.01, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact 330 ml Exotic Peach bottle", aliases: ["toyo kombucha", "exotic peach kombucha", "peach kombucha"], packSizes: [{ label: "330 ml bottle", amount: 330 }], source: labelMirror("Exact product panel mirror", "https://sipdirect.com/products/toyo-kombucha-exotic-peach-sparkling-tea-drink") },
  { id: "fortune-sonamasoori-supreme-rice", name: "Sona Masoori Supreme Rice", brand: "Fortune", variant: "Raw white rice · 5 kg pack", amount: 100, unit: "g", calories: 349, protein: 8.2, carbs: 78, fat: 0.5, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact Sona Masoori Supreme title", aliases: ["fortune sona masoori", "sona masoori rice", "supreme rice"], packSizes: [{ label: "5 kg pack", amount: 5000 }], source: labelMirror("Current retailer nutrition panel · Fortune Sona Masoori Supreme Rice", "https://instamart.in/p/fortune-sonamasoori-supreme-rice-P9NO8D70PM") },
  { id: "dlecta-dairy-cream", name: "Dairy Cream", brand: "D'lecta", variant: "UHT sterilised · 25% milk fat · 200 ml carton", amount: 100, unit: "ml", calories: 246, protein: 2, carbs: 3.2, fat: 25, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 200 ml carton", aliases: ["dlecta cream", "d lecta dairy cream", "dairy cream"], packSizes: [{ label: "200 ml carton", amount: 200 }], source: labelMirror("Exact product panel mirror", "https://flowcery.com/products/dlecta-dairy-fresh-cream") },
  { id: "noice-5-seed-multigrain-bread", name: "5 Seed Multigrain Bread", brand: "NOICE", variant: "Zero Maida · 250 g loaf", amount: 100, unit: "g", calories: 310, protein: 10.03, carbs: 56.86, fat: 4.75, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 5 Seed Multigrain Bread title", aliases: ["noice bread", "5 seed bread", "multigrain bread", "zero maida bread"], packSizes: [{ label: "250 g loaf", amount: 250 }], source: labelMirror("Exact product panel mirror", "https://flowcery.com/products/noice-5-seed-multigrain-bread-zero-maida") },
  { id: "drix-better-cola", name: "Prebiotic Soda", brand: "DRIX", variant: "Better Cola · no added sugar · 250 ml can", amount: 100, unit: "ml", calories: 8, protein: 0, carbs: 3, fat: 0, fiber: 2, category: "Ordered", availability: "Instamart · exact 250 ml Better Cola can", aliases: ["drix", "drix cola", "better cola", "prebiotic soda"], packSizes: [{ label: "250 ml can", amount: 250 }], source: labelMirror("Exact label panel mirror", "https://goodbite.ai/product/drix-better-cola-prebiotic-soda") },
  { id: "rawpop-citrus-burst", name: "POP! Citrus Burst Prebiotic Soda", brand: "Raw Pressery", variant: "250 mL can", amount: 100, unit: "ml", calories: 9.73, protein: 0.004, carbs: 2.38, fat: 0.02, fiber: 2.06, category: "Ordered", availability: "Instamart · exact 250 mL can, back-of-pack panel", common: true, aliases: ["raw pop", "raw pressery", "citrus burst", "prebiotic soda"], conversions: [{ unit: "pack", basisAmount: 250, label: "1 can" }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://www.swiggy.com/instamart/search?custom_back=true&query=RAW%20POP%20Citrus%20Burst%20Prebiotic%20Soda") },
  { id: "rawpop-ginger-ale", name: "POP! Ginger Ale Prebiotic Soda", brand: "Raw Pressery", variant: "250 mL can", amount: 100, unit: "ml", calories: 11.96, protein: 0.04, carbs: 2.9, fat: 0.04, fiber: 2.11, category: "Ordered", availability: "Instamart · exact 250 mL can, back-of-pack panel", common: true, aliases: ["raw pop", "raw pressery", "ginger ale", "prebiotic soda"], conversions: [{ unit: "pack", basisAmount: 250, label: "1 can" }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://www.swiggy.com/instamart/search?custom_back=true&query=RAW%20POP%20Ginger%20Ale%20Prebiotic%20Soda") },
  { id: "noice-whole-wheat-bread", name: "Whole Wheat Bread", brand: "NOICE", variant: "Zero Maida · 250 g loaf", amount: 100, unit: "g", calories: 296, protein: 8.53, carbs: 54.48, fat: 4.87, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 250 g loaf, back-of-pack panel", common: true, aliases: ["noice bread", "whole wheat bread", "zero maida bread"], conversions: [{ unit: "pack", basisAmount: 250, label: "1 loaf" }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://www.swiggy.com/instamart/p/noice-whole-wheat-bread-zero-maida-QSSBJ7IY6B") },
  { id: "cadbury-dairy-milk", name: "Dairy Milk chocolate", brand: "Cadbury", variant: "Original", amount: 100, unit: "g", calories: 532, protein: 7.8, carbs: 60.4, fat: 29.2, fiber: 0, category: "Ordered", availability: "Instamart · exact 20.2 g Cricket Pack bar, barcode-backed panel", aliases: ["cadbury", "dairy milk", "chocolate", "cricket pack"], conversions: [{ unit: "pack", basisAmount: 20.2, label: "1 bar" }], source: labelMirror("Pack label · Open Food Facts, barcode 7622202245558", "https://world.openfoodfacts.org/product/7622202245558") },
  { id: "lays-potato-chips", name: "Potato Chips", brand: "Lay's", variant: "India's Magic Masala", amount: 100, unit: "g", calories: 555, protein: 6.9, carbs: 51.4, fat: 35.7, fiber: 0, category: "Ordered", availability: "Instamart · exact flavour, published panel", aliases: ["lays", "chips", "crisps", "potato chips"], conversions: [{ unit: "pack", basisAmount: 52, label: "1 pack" }], source: labelMirror("Published panel · India's Magic Masala", "https://www.nutritionix.com/i/lays/potato-chips-indias-magic-masala/5c67b60aabe9573e67448639") },
  // Only the pure Banana Oat title matches. Combo packs (Banana Oat + Choco Ragi together)
  // and the standalone Choco Ragi title stay unmatched — different flavour, unchecked panel.
  { id: "slurrp-farm-cookies", name: "Multigrain Cookies", brand: "Slurrp Farm", variant: "Banana Oat · 80 g pack", amount: 100, unit: "g", calories: 492, protein: 5, carbs: 70, fat: 21.32, fiber: 1.11, category: "Ordered", availability: "Amazon · exact Banana Oat 80 g title", aliases: ["slurrp farm", "cookies", "banana oat cookies"], conversions: [{ unit: "pack", basisAmount: 80, label: "1 pack" }], source: labelMirror("Published panel · Banana Oat variant", "https://www.amazon.in/Slurrp-Farm-Healthy-Wholegrain-Transfat/dp/B01M0YIW34") },

  // --- Generic Indian staples, spices and produce from composition tables.
  { id: "rusk-toast", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/79/Zwieback-1.jpg/500px-Zwieback-1.jpg", name: "Rusk · bakery toast", amount: 100, unit: "g", calories: 407, protein: 13.5, carbs: 72.3, fat: 7.2, fiber: 2.5, category: "Ingredient", availability: "Bengaluru bakeries", aliases: ["rusk", "toast", "iyengar"], source: usdaSource },
  { id: "murukku", name: "Murukku · fried snack", amount: 100, unit: "g", calories: 500, protein: 10, carbs: 60, fat: 24, fiber: 4, category: "Ingredient", availability: "Deep-fried; varies 450–570 kcal by recipe", aliases: ["murukku", "chakli", "mixture", "namkeen", "madras mixture"], source: ifctSource },
  { id: "coconut-water", name: "Coconut water", amount: 100, unit: "ml", calories: 19, protein: 0.72, carbs: 3.71, fat: 0.2, fiber: 1.1, category: "Ingredient", availability: "Bengaluru staple", aliases: ["coconut water", "nariyal pani", "tender coconut"], source: usdaSource },
  { id: "lemongrass", name: "Lemongrass · raw", amount: 100, unit: "g", calories: 99, protein: 1.8, carbs: 25.3, fat: 0.5, fiber: 0, category: "Ingredient", availability: "Bengaluru produce", aliases: ["lemon grass", "lemongrass", "citronella"], source: usdaSource },
  { id: "lemon", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e4/P1030323.JPG/500px-P1030323.JPG", name: "Lemon · raw", amount: 100, unit: "g", calories: 29, protein: 1.1, carbs: 9.3, fat: 0.3, fiber: 2.8, category: "Ingredient", availability: "Bengaluru produce", aliases: ["lemon", "nimbu", "lime"], source: usdaSource },
  { id: "ginger", name: "Ginger · raw", amount: 100, unit: "g", calories: 80, protein: 1.8, carbs: 17.8, fat: 0.8, fiber: 2, category: "Ingredient", availability: "Bengaluru produce", aliases: ["ginger", "adrak", "shunti"], source: usdaSource },
  { id: "coriander-leaves", name: "Coriander leaves · raw", amount: 100, unit: "g", calories: 23, protein: 2.1, carbs: 3.7, fat: 0.5, fiber: 2.8, category: "Ingredient", availability: "Bengaluru produce", aliases: ["coriander", "dhania", "cilantro", "kottambari"], source: usdaSource },
  { id: "mint-leaves", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Mentha_spicata-IMG_6186.jpg/500px-Mentha_spicata-IMG_6186.jpg", name: "Mint leaves · raw", amount: 100, unit: "g", calories: 44, protein: 3.3, carbs: 8.4, fat: 0.7, fiber: 6.8, category: "Ingredient", availability: "Bengaluru produce", aliases: ["mint", "pudina"], source: usdaSource },
  { id: "sugar-white", name: "Sugar · white granulated", amount: 100, unit: "g", calories: 400, protein: 0, carbs: 100, fat: 0, fiber: 0, category: "Ingredient", availability: "Bengaluru staple", aliases: ["sugar", "cheeni", "granulated sugar"], source: usdaSource },
  { id: "tamarind-pulp", name: "Tamarind · seedless pulp", amount: 100, unit: "g", calories: 239, protein: 2.8, carbs: 62.5, fat: 0.6, fiber: 5.1, category: "Ingredient", availability: "Bengaluru staple", aliases: ["tamarind", "imli", "emli", "puli"], source: usdaSource },
  { id: "rice-flour", name: "Rice flour", amount: 100, unit: "g", calories: 366, protein: 5.9, carbs: 80.1, fat: 1.4, fiber: 2.4, category: "Ingredient", availability: "Bengaluru staple", aliases: ["rice flour", "akki hittu", "chawal atta"], source: usdaSource },
  { id: "corn-starch", name: "Corn starch · cornflour, dry", amount: 100, unit: "g", calories: 381, protein: 0.3, carbs: 91.3, fat: 0.1, fiber: 0.9, category: "Ingredient", availability: "Baking aisle", aliases: ["corn starch", "cornflour", "corn flour"], source: usdaSource },
  { id: "kala-chana-dry", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Chickpea_BNC.jpg/500px-Chickpea_BNC.jpg", name: "Kala chana · black chickpea, dry", amount: 100, unit: "g", calories: 360, protein: 17.1, carbs: 60.9, fat: 5.3, fiber: 12, category: "Ingredient", availability: "Bengaluru staple", aliases: ["kala chana", "black chana", "bengal gram", "chana"], source: ifctSource },
  { id: "chilli-powder", imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/BolivianChilePowder2.JPG/500px-BolivianChilePowder2.JPG", name: "Red chilli powder", amount: 100, unit: "g", calories: 282, protein: 12, carbs: 49.7, fat: 14.3, fiber: 34.8, category: "Ingredient", availability: "Bengaluru staple · used in grams", aliases: ["chilli powder", "lal mirch", "red chilli", "chili"], source: usdaSource },
  { id: "red-chilli-dried", name: "Red chilli · dried, whole", amount: 100, unit: "g", calories: 318, protein: 12, carbs: 56.6, fat: 17.3, fiber: 27.2, category: "Ingredient", availability: "Dried whole red chilli reference", aliases: ["whole red chilli", "dry red chilli", "lal mirch", "red chilli", "chili"], source: { label: "USDA National Nutrient Database · dried red/cayenne pepper", url: "https://www.ars.usda.gov/ARSUserFiles/80400535/Data/SR/SR28/reports/sr28fg02.pdf", trust: "Reference" } },
  { id: "cumin-seed", name: "Cumin · jeera", amount: 100, unit: "g", calories: 375, protein: 17.8, carbs: 44.2, fat: 22.3, fiber: 10.5, category: "Ingredient", availability: "Bengaluru staple · used in grams", aliases: ["jeera", "cumin", "jeera powder", "jeera whole"], source: usdaSource },
  { id: "coriander-powder", name: "Coriander powder · dhania", amount: 100, unit: "g", calories: 298, protein: 12.4, carbs: 55, fat: 17.8, fiber: 41.9, category: "Ingredient", availability: "Bengaluru staple · used in grams", aliases: ["coriander powder", "dhania powder", "malli"], source: usdaSource },
  { id: "tea-brewed", name: "Tea · brewed, no milk", amount: 100, unit: "ml", calories: 1, protein: 0, carbs: 0.3, fat: 0, fiber: 0, category: "Ingredient", availability: "Leaf tea, black, unsweetened", aliases: ["tea", "chai", "leaf tea", "black tea"], source: usdaSource },

  // Exact retailer-title products. These are intentionally separate from generic/category
  // references: cardIQ may attach them only when brand, item and variant all match.
  // --- Seventh research pass (2026-09-06): panels came from exact merchant listings.
  { id: "catch-dal-makhani-masala", name: "Dal Makhani Masala", brand: "Catch", variant: "Jain blended masala", amount: 100, unit: "g", calories: 350, protein: 10, carbs: 55, fat: 12, fiber: 6, category: "Ordered", availability: "Amazon · exact 100 g box", aliases: ["catch dal makhani", "dal makhani masala", "catch masala"], packSizes: [{ label: "100 g box", amount: 100 }], source: labelMirror("Current retailer nutrition panel · Catch Dal Makhani Masala", "https://instamart.in/p/catch-dal-makhani-masala-YSOVL48KO9") },
  { id: "only-earth-oats-shake-cold-coffee", name: "Oats Shake", brand: "Only Earth", variant: "Cold Coffee · plant-based", amount: 100, unit: "ml", calories: 64, protein: 1.54, carbs: 13, fat: 1.25, fiber: 0, category: "Ordered", availability: "Amazon · exact 165 ml Cold Coffee carton", aliases: ["only earth", "only earth cold coffee", "oats shake", "plant based cold coffee"], packSizes: [{ label: "165 ml carton", amount: 165 }, { label: "5 × 165 ml pack", amount: 825 }], source: labelMirror("Current retailer nutrition panel · Only Earth Oats Shake Cold Coffee", "https://instamart.in/p/only-earth-oats-shake-cold-coffee-plant-based-lactose-free-NX11L8QFR8") },
  { id: "organic-tattva-kala-chana", name: "Kala Chana", brand: "Organic Tattva", variant: "Organic black chana", amount: 100, unit: "g", calories: 397.91, protein: 18.81, carbs: 66.09, fat: 3.53, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 500 g product; panel also listed on 1 kg pack", aliases: ["organic tattva kala chana", "organic black chana", "black chickpea"], packSizes: [{ label: "500 g pouch", amount: 500 }, { label: "1 kg pouch", amount: 1000 }], source: labelMirror("Current retailer nutrition panel · Organic Tattva Kala Chana", "https://instamart.in/p/organic-tattva-kala-chana-LGZKP6ZNIG") },
  { id: "parrys-white-label-sugar", name: "White Label Sugar", brand: "Parry's", variant: "Refined white sugar", amount: 100, unit: "g", calories: 400, protein: 0, carbs: 99.95, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 1 kg bag", aliases: ["parrys sugar", "parry sugar", "white label sugar", "refined sugar"], packSizes: [{ label: "1 kg bag", amount: 1000 }], source: labelMirror("Current retailer nutrition panel · Parry's White Label Sugar", "https://instamart.in/p/parry-s-white-label-sugar-FXKC7SHNLH") },
  { id: "sids-farm-skim-milk", name: "Skim Milk", brand: "Sid's Farm", variant: "0.5% fat", amount: 100, unit: "ml", calories: 41, protein: 3.6, carbs: 5.7, fat: 0.3, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 500 ml pack", aliases: ["sids farm skim milk", "sid's farm skim milk", "skim milk"], packSizes: [{ label: "500 ml pouch", amount: 500 }], source: labelMirror("Current retailer nutrition panel · Sid's Farm Skim Milk", "https://flowcery.com/products/sids-farm-skim-milk") },
  { id: "protein-chef-5-super-foods-bread", name: "5 Super Foods Protein Multigrain Bread", brand: "Protein Chef", variant: "No Maida · 270 g loaf", amount: 100, unit: "g", calories: 291.7, protein: 15, carbs: 37.9, fat: 8.9, fiber: 6.9, category: "Ordered", availability: "Amazon · exact unsized purchase title", aliases: ["protein chef", "5 super foods bread", "protein multigrain bread", "brown bread"], packSizes: [{ label: "270 g loaf", amount: 270 }], source: labelMirror("Current retailer nutrition panel · Protein Chef 5 Super Foods Bread", "https://instamart.in/p/58g-protein-multigrain-bread-no-maida-wheat-bread-GYWA669WU5") },
  { id: "safe-harvest-seedless-tamarind", name: "Seedless Tamarind", brand: "Safe Harvest", variant: "Seedless & defibered", amount: 100, unit: "g", calories: 239, protein: 2.8, carbs: 62, fat: 0.6, fiber: 5, category: "Ordered", availability: "Amazon · exact 500 g seedless tamarind", aliases: ["safe harvest tamarind", "seedless tamarind", "seedless emli", "imly"], packSizes: [{ label: "200 g pouch", amount: 200 }, { label: "500 g pouch", amount: 500 }], source: labelMirror("Current retailer nutrition panel · Safe Harvest Seedless Tamarind", "https://instamart.in/p/safe-harvest-seedless-tamarind-0VMG3T7L9M") },
  { id: "sids-farm-cow-milk", name: "Tested Cow Milk", brand: "Sid's Farm", variant: "Pasteurised cow milk", amount: 100, unit: "ml", calories: 63, protein: 3.2, carbs: 4.7, fat: 3.5, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 500 ml cow milk", aliases: ["sids farm cow milk", "sid's farm cow milk", "tested cow milk"], packSizes: [{ label: "500 ml pouch", amount: 500 }], source: labelMirror("Current retailer nutrition panel · Sid's Farm Tested Cow Milk", "https://instamart.in/p/sid-s-farm-cow-milk-8JLT1KJL54") },
  { id: "so-good-oat-caramel", name: "Plant-Based Oat Beverage", brand: "So Good", variant: "Caramel · dairy-free", amount: 100, unit: "ml", calories: 72, protein: 1, carbs: 11.7, fat: 2.4, fiber: 0.3, category: "Ordered", availability: "Amazon · exact 200 ml Caramel purchase; panel also listed on 1 L carton", aliases: ["so good caramel", "oat caramel", "caramel oat beverage", "plant based oat milk"], packSizes: [{ label: "200 ml carton", amount: 200 }, { label: "1 L carton", amount: 1000 }], source: labelMirror("Current retailer nutrition panel · So Good Oat Beverage Caramel", "https://instamart.in/p/so-good-oat-beverage-caramel-O79N9F4XO1") },
  { id: "health-factory-whole-wheat-bread", name: "Whole Wheat Bread", brand: "The Health Factory", variant: "Zero Maida · 350 g loaf", amount: 100, unit: "g", calories: 252.44, protein: 12.32, carbs: 44.49, fat: 2.8, fiber: 5.83, category: "Ordered", availability: "Amazon · exact 350 g whole-wheat title", aliases: ["health factory whole wheat bread", "zero maida whole wheat bread", "simply whole wheat"], packSizes: [{ label: "350 g loaf", amount: 350 }], source: labelMirror("Current retailer nutrition panel · The Health Factory Whole Wheat Bread", "https://instamart.in/p/the-health-factory-100-whole-wheat-bread-zero-maida-YL7ZNQ4NVF") },
  { id: "unibic-snappers-cream-onion", name: "Snappers Potato Crackers", brand: "Unibic", variant: "Cream & Onion", amount: 100, unit: "g", calories: 487, protein: 7.5, carbs: 67, fat: 21, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact Cream & Onion product; retailer sells 75 g pack", aliases: ["unibic snappers", "potato crackers", "cream onion crackers"], packSizes: [{ label: "75 g pack", amount: 75 }], source: labelMirror("Current retailer nutrition panel · Unibic Snappers Cream & Onion", "https://instamart.in/p/unibic-snappers-potato-crackers-cream-onion-CH5O2FJF4J") },
  { id: "soyarich-tofu-premium", name: "Premium Tofu", brand: "SoyaRich", variant: "Plain soy paneer · 200 g pouch", amount: 100, unit: "g", calories: 108.64, protein: 17.88, carbs: 4.78, fat: 2, fiber: 5.33, category: "Ordered", availability: "Amazon · exact 200 g Premium Tofu pouch", aliases: ["soyarich tofu", "soya rich tofu", "premium tofu", "soya paneer"], packSizes: [{ label: "200 g pouch", amount: 200 }], source: labelMirror("Back-of-pack nutrition panel photo · Zepto Premium Tofu carousel", "https://www.zepto.com/pn/soyarich-tofu---premium/pvid/689ff254-48d7-4a5e-af55-3b5a5d74302a") },
  { id: "weikfield-corn-starch", name: "Corn Starch Powder", brand: "Weikfield", variant: "Gluten-free cornflour", amount: 100, unit: "g", calories: 350, protein: 0, carbs: 87.2, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 500 g Corn Starch title", aliases: ["weikfield corn starch", "weikfield cornflour", "corn starch powder"], packSizes: [{ label: "100 g carton", amount: 100 }, { label: "500 g carton", amount: 500 }], source: labelMirror("Current retailer nutrition panel · Weikfield Corn Starch Powder", "https://www.bigbasket.com/pd/100005552/weikfield-cornflour-100-gm-carton/") },
  { id: "aashirvaad-roasted-vermicelli", name: "Roasted Vermicelli", brand: "Aashirvaad", variant: "Wheat · no maida", amount: 100, unit: "g", calories: 365, protein: 10, carbs: 81.6, fat: 0.4, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact 850 g roasted vermicelli title", aliases: ["aashirvaad vermicelli", "roasted vermicelli", "wheat vermicelli", "semiya"], packSizes: [{ label: "400 g pack", amount: 400 }, { label: "850 g pack", amount: 850 }], source: { label: "Aashirvaad official nutrition panel", url: "https://aashirvaad.com/our-products/vermicelli/roasted-vermicelli.html", trust: "Official label" } },
  { id: "akshayakalpa-organic-cow-milk", name: "Organic Cow Milk", brand: "Akshayakalpa", variant: "Pasteurised · 500 ml pouch", amount: 100, unit: "ml", calories: 62.8, protein: 3.2, carbs: 4.4, fat: 3.6, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact 500 ml pasteurised cow milk", aliases: ["akshayakalpa organic cow milk", "organic cow milk", "akshayakalpa pasteurised milk"], packSizes: [{ label: "500 ml pouch", amount: 500 }], source: { label: "Akshayakalpa official nutrition panel", url: "https://akshayakalpa.org/products/milk/", trust: "Official label" } },
  { id: "nandini-goodlife-slim", name: "Goodlife Slim Skimmed Milk", brand: "Nandini", variant: "UHT skimmed milk", amount: 100, unit: "ml", calories: 39, protein: 3.5, carbs: 5.1, fat: 0.5, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact 500 ml Goodlife Slim title", aliases: ["nandini slim milk", "goodlife slim", "skimmed milk", "nandini goodlife slim"], packSizes: [{ label: "500 ml pouch", amount: 500 }, { label: "1 L carton", amount: 1000 }], source: labelMirror("Current retailer nutrition panel · Nandini Goodlife Slim Skimmed Milk", "https://www.bigbasket.com/pd/242673/nandini-goodlife-skimmed-milk-500-ml-pouch/") },
  { id: "dlecta-natural-cheddar", name: "Natural Cheddar Cheese Block", brand: "D'lecta", variant: "Cow-milk cheddar · 200 g", amount: 100, unit: "g", calories: 391.6, protein: 23.69, carbs: 7, fat: 29.84, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket and Instamart · exact 200 g Natural Cheddar block", aliases: ["dlecta cheddar", "d lecta cheddar", "natural cheddar", "cheddar cheese block"], packSizes: [{ label: "200 g block", amount: 200 }], source: labelMirror("Current retailer nutrition panel · D'lecta Natural Cheddar Cheese Block", "https://www.zepto.com/pn/dlecta-natural-cheddar-cheese-block/pvid/3c9fed7e-06b8-4e26-a62e-1d62424e021f") },
  { id: "health-on-plants-classic-tofu", name: "Classic Tofu", brand: "Health on Plants", variant: "Japanese-style", amount: 100, unit: "g", calories: 174, protein: 20.6, carbs: 3.2, fat: 8.8, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 200 g Classic Tofu", aliases: ["health on plants tofu", "classic tofu", "japanese style tofu"], packSizes: [{ label: "200 g pouch", amount: 200 }], source: labelMirror("Current retailer nutrition panel · Health on Plants Classic Tofu", "https://instamart.in/p/classic-tofu-japanese-style-tofu-RBZ4ASR1FF") },
  { id: "bakers-dozen-whole-wheat-bread", name: "Zero Maida Whole Wheat Bread", brand: "The Baker's Dozen", variant: "Whole-wheat sourdough", amount: 100, unit: "g", calories: 253, protein: 10, carbs: 49, fat: 2, fiber: 10, category: "Ordered", availability: "Instamart · exact whole-wheat product; retailer lists 400 g loaf", aliases: ["baker's dozen whole wheat", "bakers dozen whole wheat", "whole wheat sourdough bread", "zero maida whole wheat"], packSizes: [{ label: "400 g loaf", amount: 400 }], source: labelMirror("Current retailer nutrition panel · The Baker's Dozen Zero Maida Whole Wheat Bread", "https://instamart.in/p/the-baker-s-dozen-zero-maida-whole-wheat-loaf-IX9W1H1UO0") },
  { id: "bakers-dozen-garlic-bread", name: "Zero Maida Garlic Bread", brand: "The Baker's Dozen", variant: "Whole-wheat garlic butter", amount: 100, unit: "g", calories: 250, protein: 8, carbs: 40, fat: 6, fiber: 3, category: "Ordered", availability: "Instamart · exact 160 g garlic bread", aliases: ["baker's dozen garlic bread", "bakers dozen garlic bread", "zero maida garlic bread"], packSizes: [{ label: "160 g pack", amount: 160 }], source: labelMirror("Current retailer nutrition panel · The Baker's Dozen Zero Maida Garlic Bread", "https://instamart.in/p/the-baker-s-dozen-zero-maida-garlic-bread-Y9UGF2KT51") },
  { id: "veeba-salsa-dip", name: "Salsa Dip", brand: "Veeba", variant: "Chunky Mexican-style", amount: 100, unit: "g", calories: 143.75, protein: 1.86, carbs: 33.65, fat: 0.19, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 360 g Salsa Dip", aliases: ["veeba salsa", "salsa dip", "chunky salsa"], packSizes: [{ label: "360 g jar", amount: 360 }], source: labelMirror("Current retailer nutrition panel · Veeba Salsa Dip", "https://instamart.in/p/veeba-salsa-dip-2CFX2NYTRR") },
  { id: "modern-whole-wheat-bread", name: "100% Whole Wheat Bread", brand: "Modern", variant: "Zero maida · no trans fat", amount: 100, unit: "g", calories: 235, protein: 9.6, carbs: 47, fat: 2.39, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact whole-wheat product; retailer lists 400 g loaf", aliases: ["modern whole wheat bread", "modern brown bread", "whole wheat bread", "zero maida whole wheat"], packSizes: [{ label: "400 g loaf", amount: 400 }], source: labelMirror("Current retailer nutrition panel · Modern 100% Whole Wheat Bread", "https://instamart.in/p/modern-100-whole-wheat-bread-zero-maida-no-trans-fat-VQ68OBONTM?storeId=1382439") },
  // --- Sixth research pass (2026-09-05): pack sizes are quantities on one formulation.
  { id: "amul-slim-n-trim", name: "Slim 'N' Trim Skimmed Milk", brand: "Amul", variant: "Skimmed milk", amount: 100, unit: "ml", calories: 46, protein: 3.2, carbs: 5, fat: 1.5, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 1 L title", aliases: ["amul slim n trim", "amul slim trim", "skim milk"], packSizes: [{ label: "1 L pouch", amount: 1000 }], source: { label: "Amul official nutrition panel", url: "https://old.amul.com/products/amul-slim-trim-info.php", trust: "Official label" } },
  { id: "amul-taaza-toned", name: "Taaza Homogenised Toned Milk", brand: "Amul", variant: "Toned milk", amount: 100, unit: "ml", calories: 58.2, protein: 3, carbs: 4.8, fat: 3, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 1 L carton title", aliases: ["amul taaza", "taaza milk", "homogenised toned milk"], packSizes: [{ label: "1 L carton", amount: 1000 }], source: { label: "Amul official nutrition panel", url: "https://old.amul.com/products/amul-uhttaaza-info.php", trust: "Official label" } },
  { id: "cosmix-indonesian-cacao", name: "No-Nonsense Plant Protein", brand: "Cosmix", variant: "Indonesian Cacao · 38 g scoop", amount: 38, unit: "g", calories: 140.63, protein: 23.43, carbs: 10.4, fat: 0.59, fiber: 3.65, category: "Ordered", availability: "Amazon · exact 1 kg Indonesian Cacao title", aliases: ["cosmix", "indonesian cacao", "no nonsense plant protein", "plant protein"], conversions: [{ unit: "scoop", basisAmount: 38, label: "1 scoop" }], packSizes: [{ label: "500 g pouch", amount: 500 }, { label: "1 kg pouch", amount: 1000 }], source: { label: "Cosmix official Nutrition Facts panel", url: "https://cosmix.in/products/real-indonesian-cacao", trust: "Official label" } },
  { id: "country-delight-cow-milk", name: "Cow Fresh Milk", brand: "Country Delight", variant: "Pasteurised cow milk", amount: 100, unit: "ml", calories: 61, protein: 2.9, carbs: 4.5, fat: 3.5, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 450 ml pouch title", aliases: ["country delight", "country delight cow milk", "cow fresh milk"], packSizes: [{ label: "450 ml pouch", amount: 450 }], source: labelMirror("Retailer nutrition panel · Zepto, 450 ml pouch", "https://www.zepto.com/pn/country-delight-cow-fresh-milk/pvid/ed495088-935c-44a9-919b-b667fde1ac87") },
  { id: "english-oven-sandwich-bread", name: "Sandwich Bread", brand: "English Oven", variant: "400 g loaf", amount: 100, unit: "g", calories: 252, protein: 7.3, carbs: 52, fat: 1.7, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 400 g Sandwich Bread title", aliases: ["english oven", "english oven sandwich bread", "sandwich bread"], packSizes: [{ label: "400 g loaf", amount: 400 }], source: labelMirror("Retailer nutrition panel · 400 g English Oven Sandwich Bread", "https://groceliaworld.com/groceries") },
  { id: "itc-farmland-frozen-green-peas", name: "Frozen Green Peas", brand: "ITC Farmland", variant: "Frozen", amount: 100, unit: "g", calories: 75, protein: 4.6, carbs: 13.5, fat: 0.3, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 1 kg frozen peas title", aliases: ["farmland peas", "itc farmland", "frozen green peas"], packSizes: [{ label: "1 kg pack", amount: 1000 }], source: labelMirror("Back-of-pack label transcription · ITC FarmLand Frozen Green Peas", "https://goodbite.ai/product/itc-farmland-frozen-green-peas") },
  { id: "heritage-fresh-paneer", name: "Fresh Paneer", brand: "Heritage", variant: "Vacuum-packed paneer", amount: 100, unit: "g", calories: 274, protein: 16, carbs: 3, fat: 22, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 200 g title", aliases: ["heritage paneer", "heritage fresh paneer", "fresh paneer"], packSizes: [{ label: "200 g pack", amount: 200 }], source: labelMirror("Retailer panel · Heritage Fresh Paneer 200 g", "https://flowcery.com/products/heritage-fresh-paneer") },
  { id: "nandini-curd", name: "Curd", brand: "Nandini", variant: "Toned-milk curd", amount: 100, unit: "g", calories: 56, protein: 3.3, carbs: 3.9, fat: 3, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon / Instamart · exact 500 g pouch title", aliases: ["nandini curd", "nandini dahi", "curd"], packSizes: [{ label: "500 g pouch", amount: 500 }], source: labelMirror("Current retailer nutrition panel · Nandini Curd", "https://instamart.in/p/nandini-curd-YRFFPQOT2G?locId=31322e38393430363533312c37372e353635363239363530") },
  { id: "nandini-toned-milk", name: "Pasteurised Toned Milk", brand: "Nandini", variant: "Toned milk", amount: 100, unit: "ml", calories: 60, protein: 3.3, carbs: 4.8, fat: 3.1, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact 500 ml pouch title", aliases: ["nandini toned milk", "nandini pasteurised toned milk", "nandini milk"], packSizes: [{ label: "500 ml pouch", amount: 500 }], source: labelMirror("Retailer nutrition panel · Zepto, 500 ml pouch", "https://www.zepto.com/pn/nandini-fresh-toned-fresh-milk-pouch/pvid/25eb526c-9c26-48cd-95a3-8e4058910f8a") },
  { id: "amul-lactose-free", name: "Lactose Free Milk", brand: "Amul", variant: "250 ml pack", amount: 250, unit: "ml", calories: 148, protein: 7.5, carbs: 12, fat: 7.8, fiber: 0, category: "Ordered", availability: "Amazon India / Amul", aliases: ["lactose free milk", "amul milk"], conversions: [{ unit: "pack", basisAmount: 250, label: "1 pack" }], source: { label: "Amul official · 250 ml pack", url: "https://uat.amul.com/products/amul-lactose-info.php", trust: "Official label" } },
  { id: "nandini-paneer", name: "Paneer", brand: "Nandini", variant: "200 g pack", amount: 100, unit: "g", calories: 297, protein: 18.6, carbs: 4.5, fat: 22.7, fiber: 0, category: "Ordered", availability: "Amazon India / JioMart", aliases: ["nandini cottage cheese", "nandini paneer"], conversions: [{ unit: "pack", basisAmount: 200, label: "1 pack" }], source: { label: "Current 200 g pack label", url: "https://www.jiomart.com/p/groceries/nandini-paneer-200-gm/490011331", trust: "Label mirror" } },
  { id: "akshayakalpa-amrutha-a2", name: "Amrutha A2 Cow Milk", brand: "Akshayakalpa", variant: "Organic · 500 ml", amount: 100, unit: "ml", calories: 61.5, protein: 3.3, carbs: 4.2, fat: 3.5, fiber: 0, category: "Ordered", availability: "Amazon India / Bengaluru", aliases: ["a2 milk", "akshayakalpa milk"], conversions: [{ unit: "pack", basisAmount: 500, label: "1 pouch" }], source: { label: "Current pack-label mirror", url: "https://flowcery.com/products/akshayakalpa-amrutha-a2-pasteurised-milk-organic", trust: "Label mirror" } },
  { id: "epigamia-turbo-cookies-cream", name: "Turbo Protein Milkshake", brand: "Epigamia", variant: "Cookies & Cream · 250 ml", amount: 250, unit: "ml", calories: 137, protein: 25, carbs: 9, fat: 0.2, fiber: 0, category: "Ordered", availability: "Amazon India / Epigamia", aliases: ["turbo milkshake", "cookies cream protein shake"], conversions: [{ unit: "pack", basisAmount: 250, label: "1 bottle" }], source: { label: "Epigamia official · current 250 ml label", url: "https://epigamiastore.com/products/copy-of-turbo-25-g-protein-milkshake-cookies-cream-250-ml-v-epigamia", trust: "Official label" } },
  { id: "yogabar-protein-shake-cold-coffee", name: "26g Protein Shake", brand: "Yogabar", variant: "Cold Coffee · 250 ml", amount: 250, unit: "ml", calories: 220, protein: 26, carbs: 26.3, fat: 1.2, fiber: 0, category: "Ordered", availability: "Amazon India / Yogabar", aliases: ["cold coffee protein shake", "yogabar shake"], conversions: [{ unit: "pack", basisAmount: 250, label: "1 bottle" }], source: { label: "Yogabar official · current 250 ml label", url: "https://www.yogabars.in/products/26g-protein-shake-cold-coffee-pack-of-24", trust: "Official label" } },
  { id: "raw-pressery-coconut-water", name: "Coconut Water", brand: "Raw Pressery", variant: "200 ml", amount: 200, unit: "ml", calories: 49.56, protein: 0.38, carbs: 11.2, fat: 0.36, fiber: 1.7, category: "Ordered", availability: "BigBasket / StarQuik", aliases: ["coconut water", "raw pressery"], conversions: [{ unit: "pack", basisAmount: 200, label: "1 pack" }], source: { label: "Current 200 ml pack label", url: "https://www.starquik.com/products/raw-pressery-coconut-water-200-ml-sc-sm57", trust: "Label mirror" } },
  { id: "amul-processed-cheese-block", name: "Processed Cheese", brand: "Amul", variant: "Plain · 200 g block or cubes", amount: 100, unit: "g", calories: 311, protein: 20, carbs: 1.5, fat: 25, fiber: 0, category: "Ordered", availability: "Amazon / BigBasket / Instamart · same plain processed-cheese panel", aliases: ["amul cheese block", "amul cheese cubes", "processed cheese", "pure milk cheese"], conversions: [{ unit: "pack", basisAmount: 200, label: "1 pack" }], source: labelMirror("Current retailer nutrition panel · Amul Pure Milk Cheese Cubes", "https://instamart.in/p/amul-cheese-cubes-C32IEXMFJG?locId=MjMuMzgwNDE2MzMsODUuMzQyODkwMDUw") },
  { id: "dlecta-natural-feta", name: "Natural Feta Cheese", brand: "D'lecta", variant: "Greek-style feta", amount: 100, unit: "g", calories: 262.56, protein: 16.4, carbs: 3.34, fat: 20.4, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact 100 g natural feta title", aliases: ["dlecta feta", "d lecta feta", "natural feta cheese", "feta cheese"], packSizes: [{ label: "100 g pouch", amount: 100 }, { label: "250 g pouch", amount: 250 }], source: labelMirror("Current retailer nutrition panel · D'lecta Natural Feta Cheese", "https://www.zepto.com/pn/dlecta-natural-feta-cheese-blocks/pvid/3bb12c45-6c0f-44bc-a60a-8b2e7684c29f") },
  { id: "aashirvaad-organic-whole-wheat-atta", name: "Organic Whole Wheat Atta", brand: "Aashirvaad", variant: "100% organic whole wheat", amount: 100, unit: "g", calories: 343, protein: 10.6, carbs: 77.6, fat: 1.6, fiber: 10.6, category: "Ordered", availability: "Instamart · exact organic whole-wheat atta title; panel on 5 kg pack", aliases: ["aashirvaad organic atta", "aashirvaad organic whole wheat atta", "organic whole wheat flour", "organic atta"], packSizes: [{ label: "5 kg bag", amount: 5000 }], source: labelMirror("Current retailer nutrition panel · Aashirvaad Organic Whole Wheat Atta", "https://instamart.in/p/aashirvaad-organic-whole-wheat-atta-LBJAPXRUW7?locId=MTIuOTI5MTA3MTIsNzcuNzAzMjcxNTYw") },
  { id: "fortune-thick-poha", name: "Thick Poha", brand: "Fortune", variant: "Source of fibre and protein", amount: 100, unit: "g", calories: 361.3, protein: 7.4, carbs: 77.2, fat: 1.6, fiber: 4.3, category: "Ordered", availability: "Instamart · exact 500 g thick poha title", aliases: ["fortune thick poha", "thick poha", "rice flakes", "fortune poha"], packSizes: [{ label: "500 g pack", amount: 500 }], source: labelMirror("Current retailer nutrition panel · Fortune Thick Poha", "https://instamart.in/p/fortune-thick-poha-source-of-fibre-and-protein-ZQ0R0JSI0B?locId=MjcuMTk4MjU4ODEsNzguMDAzNzAyNzQw") },
  { id: "milky-mist-uht-cream", name: "UHT Cream", brand: "Milky Mist", variant: "25% fat cooking cream", amount: 100, unit: "ml", calories: 245, protein: 1.9, carbs: 3.2, fat: 25, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 250 ml UHT Cream", aliases: ["milky mist uht cream", "milky mist cream", "uht cream", "cooking cream"], packSizes: [{ label: "250 ml carton", amount: 250 }], source: labelMirror("Current retailer nutrition panel · Milky Mist UHT Cream", "https://instamart.in/p/milky-mist-uht-cream-U2PKXN7N08?locId=MTcuNTEyMTI2MzgsNzguNDY0MzQyMDEw") },
  { id: "britannia-laughing-cow-cheese-slices", name: "Laughing Cow Cheese Slices", brand: "Britannia", variant: "Plain processed cheese", amount: 100, unit: "g", calories: 309, protein: 17, carbs: 4, fat: 25, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact plain cheese-slices title", aliases: ["britannia laughing cow", "laughing cow cheese slices", "britannia cheese slices", "plain processed cheese slices"], packSizes: [{ label: "180 g pack", amount: 180 }, { label: "400 g pack", amount: 400 }], source: labelMirror("Current retailer nutrition panel · Britannia Laughing Cow Cheese Slices", "https://instamart.in/p/britannia-cheese-slices-6YC4HHRODF") },
  { id: "chhedas-bhel-mix", name: "Bhel Mix", brand: "Chheda's", variant: "Puffed-rice savoury mix", amount: 100, unit: "g", calories: 571.43, protein: 14.29, carbs: 64.29, fat: 28.57, fiber: 7.14, category: "Ordered", availability: "Instamart · exact 170 g Bhel Mix", aliases: ["chhedas bhel", "chheda bhel mix", "bhel mix", "puffed rice savoury mix"], packSizes: [{ label: "170 g pack", amount: 170 }], source: labelMirror("Current retailer nutrition panel · Chheda's Bhel Mix (28 g serving normalized to 100 g)", "https://instamart.in/p/chheda-s-bhel-mix-M3AVP2C2IF") },
  { id: "eat-better-co-coffee-almond-laddoo", name: "Coffee Almond Laddoo", brand: "Eat Better Co", variant: "No added sugar · dry-fruit laddoo", amount: 100, unit: "g", calories: 442.97, protein: 13.4, carbs: 55.83, fat: 20.13, fiber: 7.5, category: "Ordered", availability: "Instamart · exact 70 g Coffee Almond Laddoo", aliases: ["eat better co laddoo", "coffee almond laddoo", "dry fruit laddoo", "no added sugar laddoo"], packSizes: [{ label: "70 g pack", amount: 70 }], source: labelMirror("Current retailer nutrition panel · Eat Better Co Coffee Almond Laddoo (30 g serving normalized to 100 g)", "https://instamart.in/p/eat-better-co-coffee-almond-laddoo-no-added-sugar-dry-fruit-laddoo-healthy-snacks-N2AID4X3K5") },
  { id: "slurrp-farm-choco-ragi-cookies", name: "Choco Ragi Cookies", brand: "Slurrp Farm", variant: "No maida · no refined sugar", amount: 100, unit: "g", calories: 385, protein: 7.2, carbs: 58.7, fat: 14.2, fiber: 6.3, category: "Ordered", availability: "Amazon · exact 80 g Choco Ragi Cookies", aliases: ["slurrp farm choco ragi", "choco ragi cookies", "ragi chocolate cookies", "slurrp cookies"], packSizes: [{ label: "80 g pack", amount: 80 }], source: labelMirror("Current retailer nutrition panel · Slurrp Farm Choco Ragi Cookies", "https://www.swiggy.com/stores/instamart/item/YK743CPFWH") },
  { id: "sweet-karam-special-madras-mixture", name: "Special Madras Mixture", brand: "Sweet Karam Coffee", variant: "No palm oil · no preservatives", amount: 100, unit: "g", calories: 560, protein: 10.4, carbs: 50, fat: 35, fiber: 4, category: "Ordered", availability: "Amazon · exact Special Madras Mixture; same formulation panel on 95 g merchant pouch", aliases: ["sweet karam coffee madras mixture", "special madras mixture", "madras mixture namkeen"], packSizes: [{ label: "95 g pouch", amount: 95 }, { label: "200 g pouch", amount: 200 }], source: labelMirror("Current retailer nutrition panel · Sweet Karam Coffee Special Madras Mixture", "https://www.zepto.com/pn/sweet-karam-coffee-special-madras-mixture-no-palm-oil-no-preservatives/pvid/4150a0bf-06ee-4a1f-a373-5179d58dbe0c") },
  { id: "britannia-good-day-cashew", name: "Good Day Cashew Cookies", brand: "Britannia", variant: "Cashew · trans-fat-free", amount: 100, unit: "g", calories: 512, protein: 7, carbs: 67, fat: 24, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact Good Day Cashew Cookies title", aliases: ["britannia good day cashew", "good day cashew cookies", "good day cashew"], packSizes: [{ label: "827/905 g family pack", amount: 827 }], source: labelMirror("Current retailer nutrition panel · Britannia Good Day Cashew Cookies", "https://www.zepto.com/pn/britannia-good-day-cashew-cookies-family-pack/pvid/14e0bc82-cc56-4021-9dc6-10abc3305c32") },
  { id: "chings-original-sriracha", name: "Original Sriracha Hot Chilli Sauce", brand: "Ching's Secret", variant: "Red · 230 g bottle", amount: 100, unit: "g", calories: 159, protein: 3.6, carbs: 34.7, fat: 0.7, fiber: 2.1, category: "Ordered", availability: "Instamart · exact Original Sriracha title", aliases: ["ching s original sriracha", "chings sriracha", "original sriracha hot chilli sauce"], packSizes: [{ label: "230 g bottle", amount: 230 }], source: labelMirror("Current retailer nutrition panel · Ching's Secret Original Sriracha", "https://www.zepto.com/pn/chings-secret-original-sriracha-hot-chilli-sauce-red-dip-spread-cook-drizzle/pvid/6e4ceb40-c918-40f4-9f3b-10b12268bc20") },
  { id: "itc-master-chef-cheesy-corn-triangles", name: "Cheesy Corn Triangle Nuggets", brand: "ITC Master Chef", variant: "Frozen · cheddar cheese", amount: 100, unit: "g", calories: 215, protein: 7.8, carbs: 23, fat: 10.2, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact Cheesy Corn Triangles title", aliases: ["itc master chef cheesy corn", "cheesy corn triangles", "cheesy corn triangle nuggets"], packSizes: [{ label: "500 g pouch", amount: 500 }], source: labelMirror("Current retailer nutrition panel · ITC Master Chef Cheesy Corn Triangle Nuggets", "https://www.zepto.com/pn/itc-master-chef-cheesy-corn-triangle-nugget-goodness-of-protein-with-cheddar-cheese-28-pieces/pvid/441b9f2d-e030-4a13-a434-c02665d44616") },
  { id: "bakers-dozen-chilli-garlic-breadsticks", name: "Chilli Garlic Breadsticks", brand: "The Baker's Dozen", variant: "Zero maida · 100% wholewheat", amount: 100, unit: "g", calories: 434, protein: 12, carbs: 68, fat: 13, fiber: 3, category: "Ordered", availability: "Instamart · exact Chilli Garlic Breadsticks title", aliases: ["bakers dozen chilli garlic breadsticks", "chilli garlic breadsticks", "chilli garlic grissini"], packSizes: [{ label: "80 g pack", amount: 80 }, { label: "100 g pack", amount: 100 }], source: labelMirror("Current retailer nutrition panel · The Baker's Dozen Chilli Garlic Breadsticks", "https://www.zepto.com/pn/the-bakers-dozen-chilli-garlic-breadsticks-zero-maida-grissini-baked-snacks-healthy-snacks/pvid/814629ea-0e99-49a7-9a2c-cf15a00c3354") },
  { id: "mtr-roasted-vermicelli", name: "Roasted Vermicelli", brand: "MTR", variant: "Wheat semolina", amount: 100, unit: "g", calories: 341, protein: 8, carbs: 75, fat: 1, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact Roasted Vermicelli title", aliases: ["mtr roasted vermicelli", "mtr vermicelli", "roasted vermicelli"], packSizes: [{ label: "400 g pouch", amount: 400 }], source: labelMirror("Current retailer nutrition panel · MTR Roasted Vermicelli", "https://www.zepto.com/pn/mtr-roasted-vermicelli/pvid/676f68e5-b139-442f-85d0-e5a98df7a982") },
  // Only the 750 ml pack is evidenced by a purchase, so only that one is offered. A pack
  // chip prefills a real amount, so an unverified size would be a guess like any other.
  { id: "coca-cola-original", imageUrl: "https://www.bbassets.com/media/uploads/p/m/251023_11-coca-cola-soft-drink-original-taste.jpg", name: "Coca-Cola", brand: "Coca-Cola", variant: "Original", amount: 100, unit: "ml", calories: 44, protein: 0, carbs: 10.9, fat: 0, fiber: 0, category: "Ordered", availability: "India · panel is per 100 ml, any pack", aliases: ["coke", "cola"], packSizes: [{ label: "750 ml bottle", amount: 750 }], source: { label: "Coca-Cola India official panel", url: "https://www.coca-cola.com/in/en/brands/coca-cola/products-coca-cola", trust: "Official label" } },
  // One product, every pack. Zero Sugar's panel is identical per 100 ml whether the bottle
  // holds 250 ml or 750 ml, so the pack is a logging shortcut rather than a second record.
  // Original and Diet stay separate because their panels genuinely differ.
  { id: "coca-cola-zero", imageUrl: "https://www.bbassets.com/media/uploads/p/s/40262162_2-coca-cola-soft-drink-zero-sugar-no-calories.jpg", name: "Coca-Cola", brand: "Coca-Cola", variant: "Zero Sugar", amount: 100, unit: "ml", calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, category: "Ordered", availability: "India · sold as 250 ml, 750 ml and 8 × 250 ml packs", aliases: ["coke zero", "zero sugar cola", "coca cola zero"], packSizes: [{ label: "250 ml bottle", amount: 250 }, { label: "750 ml bottle", amount: 750 }, { label: "8 × 250 ml pack", amount: 2000 }], source: { label: "Coca-Cola India official panel", url: "https://www.coca-cola.com/in/en/brands/coca-cola/products-coca-cola-zero-sugar", trust: "Official label" } },
  { id: "sprite-zero", name: "Sprite", brand: "Coca-Cola", variant: "Zero Sugar · lemon-lime", amount: 100, unit: "ml", calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, category: "Ordered", availability: "Instamart · exact 750 ml Sprite Zero PET", aliases: ["sprite zero", "sprite zero sugar", "zero sugar lemon lime", "sprite lemon lime zero"], packSizes: [{ label: "750 ml PET bottle", amount: 750 }], source: { label: "Coca-Cola India bottler nutrition panel · Sprite Zero", url: "https://www.kandhariglobal.com/", trust: "Official label" } },
  { id: "diet-coke", imageUrl: "https://www.bbassets.com/media/uploads/p/s/100401162_20-coca-cola-diet-coke-soft-drink.jpg", name: "Diet Coke", brand: "Coca-Cola", variant: "India · 300 ml can", amount: 100, unit: "ml", calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, category: "Ordered", availability: "India · exact 300 ml retailer SKU", aliases: ["coca cola diet", "diet cola"], conversions: [{ unit: "pack", basisAmount: 300, label: "1 can" }], source: { label: "Coca-Cola India official panel", url: "https://www.coca-cola.com/in/en/brands/coca-cola/products-diet-coke", trust: "Official label" } },
  { id: "kinley-soda", name: "Soda Water", brand: "Kinley", variant: "Strong · Original · 750 ml bottle", amount: 100, unit: "ml", calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, category: "Ordered", availability: "India", aliases: ["kinley strong soda", "soda water"], conversions: [{ unit: "pack", basisAmount: 750, label: "1 bottle" }], source: { label: "Coca-Cola India official", url: "https://www.coca-cola.com/in/en/brands/kinley/product-kinley", trust: "Official label" } },

  // --- Third research pass (2026-08-10): panels found for the products KP buys that a
  // packaged-label search hadn't reached yet. Same acceptance rule as the earlier batches —
  // stated energy must agree with the macros within tolerance, checked in
  // tests/prototype-logic.test.ts.
  { id: "sids-farm-high-protein-milk", imageUrl: "https://sidsfarm.com/cdn/shop/files/High_Protein_Milk_Mockup_02_copy_1.png?v=1750918126&width=1946", name: "High Protein Milk", brand: "Sid's Farm", variant: "Fat-free, lactose-free · 250 ml can", amount: 100, unit: "ml", calories: 63.2, protein: 10, carbs: 5.46, fat: 0.2, fiber: 0, category: "Ordered", availability: "Amazon · exact 250 ml title", aliases: ["high protein milk", "sids farm", "sid's farm"], conversions: [{ unit: "pack", basisAmount: 250, label: "1 can" }], source: { label: "Sid's Farm official · 158 kcal and 25 g protein per can", url: "https://sidsfarm.com/products/high-protein-milk", trust: "Official label" } },
  { id: "act2-popcorn-sour-cream-cheese", name: "Ready to Eat Popcorn", brand: "ACT II", variant: "Sour Cream & Cheese", amount: 100, unit: "g", calories: 496, protein: 8.3, carbs: 56, fat: 29, fiber: 11.3, category: "Ordered", availability: "Instamart · exact flavour, published panel", aliases: ["act ii", "popcorn", "ready to eat popcorn"], source: labelMirror("Published panel · Sour Cream & Cheese", "https://www.fatsecret.co.in/calories-nutrition/act-ii/sour-cream-cheese/100g") },
  { id: "cadbury-nutties", imageUrl: "https://images.openfoodfacts.org/images/products/762/220/203/1618/front_en.3.400.jpg", name: "Nutties chocolate", brand: "Cadbury", variant: "Original", amount: 100, unit: "g", calories: 511, protein: 5, carbs: 67.2, fat: 24.8, fiber: 2.5, category: "Ordered", availability: "Instamart · exact product, barcode-backed panel", aliases: ["cadbury nutties", "nutties", "chocolate"], conversions: [{ unit: "pack", basisAmount: 30, label: "1 box" }], source: labelMirror("Pack label · Open Food Facts, barcode 7622202031618", "https://world.openfoodfacts.org/product/7622202031618") },
  { id: "weikfield-custard-powder", imageUrl: "https://weikfield.com/wp-content/uploads/2023/04/sKfd0o2LIuBLEudrXtgh.png", name: "Custard Powder", brand: "Weikfield", variant: "Vanilla · 100 g carton · dry", amount: 100, unit: "g", calories: 342, protein: 0.4, carbs: 88, fat: 0.1, fiber: 0, category: "Ordered", availability: "Amazon · exact 100 g Vanilla title", aliases: ["custard powder", "weikfield", "custard"], conversions: [{ unit: "pack", basisAmount: 100, label: "1 carton" }], source: labelMirror("Published dry-powder panel; manufacturer confirms variant", "https://weikfield.com/products/weikfield-custard/") },
  { id: "kurkure-masala-munch", name: "Namkeen", brand: "Kurkure", variant: "Masala Munch", amount: 100, unit: "g", calories: 555, protein: 6, carbs: 57.3, fat: 33.6, fiber: 0, category: "Ordered", availability: "Instamart · exact flavour, published panel", aliases: ["kurkure", "masala munch", "namkeen"], source: labelMirror("Published panel · Masala Munch", "https://www.fatsecret.co.in/calories-nutrition/kurkure/masala-munch/100g") },
  { id: "getaway-choc-brownie-fudge-icecream", name: "High-Protein Ice Cream", brand: "Get-A-Way", variant: "Chocolate Brownie Fudge", amount: 100, unit: "g", calories: 182, protein: 13.4, carbs: 13, fat: 8.5, fiber: 2.08, category: "Ordered", availability: "Instamart · exact flavour, published panel", aliases: ["get a way", "getaway", "ice cream", "brownie fudge"], source: labelMirror("Published panel · Chocolate Brownie Fudge", "https://www.eatthismuch.com/food/nutrition/ice-cream-chocolate-brownie-fudge,2058060/") },
  { id: "health-factory-pizza-base", name: "Zero Maida Pizza Base", brand: "The Health Factory", variant: "Zero Maida", amount: 100, unit: "g", calories: 239.7, protein: 13.4, carbs: 43.51, fat: 1.34, fiber: 6.38, category: "Ordered", availability: "Instamart · exact product, published panel", aliases: ["pizza base", "health factory", "zero maida"], source: labelMirror("Published panel", "https://www.fatsecret.co.in/calories-nutrition/the-health-factory/zero-maida-pizza-base/1-serving") },
  { id: "tang-orange-drink-mix", name: "Instant Drink Mix", brand: "Tang", variant: "Orange · dry powder", amount: 100, unit: "g", calories: 380, protein: 0, carbs: 95, fat: 0, fiber: 0, category: "Ordered", availability: "Instamart · exact flavour, published panel", aliases: ["tang", "drink mix", "orange drink"], source: labelMirror("Published panel · Orange dry powder", "https://tools.myfooddata.com/nutrition-facts/2577109/wt1") },
  { id: "pav-bread", name: "Pav · soft bread roll", amount: 100, unit: "g", calories: 288, protein: 7.6, carbs: 56.2, fat: 3.7, fiber: 0, category: "Ingredient", availability: "Reference panel (Britannia); SMOOR and other bakery pav are close in composition", aliases: ["pav", "pav bun", "bread roll", "ladi pav"], source: referencedPanel("Published panel · Britannia Pav Bread, a different brand", "https://www.fatsecret.co.in/calories-nutrition/britannia/pav-bread/100g") },
  { id: "chana-jor-namkeen", name: "Chana jor namkeen · roasted, flattened", amount: 100, unit: "g", calories: 517, protein: 15.1, carbs: 50.5, fat: 28.3, fiber: 0, category: "Ingredient", availability: "Reference panel (Haldiram's); other brands cluster within a few percent", aliases: ["chana jor", "chana jor garam", "bhujialalji"], source: referencedPanel("Published panel · Haldiram's Chana Jor Garam, a different brand", "https://tools.myfooddata.com/nutrition-facts/102136813/wt1/1") },

  // Branded cereals and pulses, 2026-08-14. These are bought by brand and every
  // one has a printed panel, so they are exact products rather than generic
  // reference grains. Photos are committed under public/food-images/ instead of
  // hot-linked, so the image cannot disappear when a retailer changes a URL.
  // Dry weight throughout: cooked weight roughly triples.
  { id: "fortune-poha-thick", imageUrl: "/food-images/fortune-poha-thick.jpg", name: "Poha · thick, dry", brand: "Fortune", variant: "Thick · 500 g pouch", amount: 100, unit: "g", calories: 361.3, protein: 7.4, carbs: 77.2, fat: 1.6, fiber: 4.3, category: "Ordered", availability: "Barcode-backed 500 g pouch, dry", common: true, aliases: ["poha", "flattened rice", "avalakki", "beaten rice", "chivda"], conversions: [{ unit: "serving", basisAmount: 50, label: "serving (50 g dry)" }, { unit: "pack", basisAmount: 500, label: "1 pouch" }], source: labelMirror("Pack label · Open Food Facts, barcode 8906008812817", "https://world.openfoodfacts.org/product/8906008812817") },
  { id: "bambino-vermicelli", name: "Long Cut Vermicelli", brand: "Bambino", variant: "Plain · 450 g pack · dry", amount: 100, unit: "g", calories: 347, protein: 10.5, carbs: 73.9, fat: 1, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Official 450 g variant; fibre is not printed on its panel", common: true, aliases: ["vermicelli", "semiya", "sevai", "shavige", "upma", "seviyan"], conversions: [{ unit: "serving", basisAmount: 60, label: "serving (60 g dry)" }, { unit: "pack", basisAmount: 450, label: "1 pack" }], source: { label: "Bambino official panel · fibre not declared", url: "https://bambinopasta.in/products/bambino-long-cut-vermicelli", trust: "Official label" } },
  { id: "24-mantra-kabuli-chana", imageUrl: "/food-images/24-mantra-kabuli-chana.jpg", name: "Organic Kabuli Chana · dry", brand: "24 Mantra Organic", variant: "908 g (2 lb) pouch", amount: 100, unit: "g", calories: 342.9, protein: 22.9, carbs: 60, fat: 5.7, fiber: 14.3, category: "Ordered", availability: "Barcode-backed 908 g pouch, dry", common: true, aliases: ["kabuli chana", "chickpea", "chana", "chole", "garbanzo", "organic chickpea"], conversions: [{ unit: "pack", basisAmount: 908, label: "1 pouch" }], source: labelMirror("Pack label · Open Food Facts, barcode 8904083512219 · dry weight", "https://world.openfoodfacts.org/product/8904083512219") },
  // One nutrition label for a whole cooked dish: an exact product, not a recipe.
  { id: "mtr-poha-instant", imageUrl: "/food-images/mtr-poha-instant.jpg", name: "3 Minute Breakfast Poha", brand: "MTR", variant: "60 g single-serve pouch", amount: 1, unit: "pack", calories: 149, protein: 2.9, carbs: 24.2, fat: 4.3, fiber: 1.1, category: "Ordered", availability: "Barcode-backed 60 g pouch", aliases: ["instant poha", "mtr poha", "ready to eat", "breakfast pouch"], conversions: [{ unit: "g", basisAmount: 1 / 60, label: "g of the pouch" }], source: labelMirror("Pack label · Open Food Facts, barcode 8901042967325 · whole 60 g pouch", "https://world.openfoodfacts.org/product/8901042967325") },

  // --- Fourth research pass (2026-09-04): first batch of Instamart cardIQ purchases,
  // sourced from the retailer's own back-of-pack panel photo on the product listing
  // (per project rule: merchant's own images first). Images parked; only text data
  // this pass. Same acceptance rule as earlier batches.
  { id: "noice-chocolate-chip-whey-protein-bar", name: "Chocolate Chip Whey Protein Bar", brand: "NOICE", variant: "10 g Protein · Date Sweetened · 40 g bar", amount: 40, unit: "g", calories: 140, protein: 10.0, carbs: 18.92, fat: 2.96, fiber: 6.52, category: "Ordered", availability: "Instamart · exact 40 g bar, back-of-pack panel", common: true, aliases: ["noice", "noice protein bar", "chocolate chip protein bar", "whey protein bar"], conversions: [{ unit: "piece", basisAmount: 40, label: "1 bar" }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://www.swiggy.com/instamart/p/noice-chocolate-chip-whey-protein-bar-10g-protein-140-calories-date-sweetened-689X2GOAAV") },
  { id: "noice-chocolate-fudge-whey-protein-bar", name: "Chocolate Fudge Whey Protein Bar", brand: "NOICE", variant: "10 g Protein · Zero Added Sugar · 40 g bar", amount: 40, unit: "g", calories: 146, protein: 10.0, carbs: 18.61, fat: 3.57, fiber: 7.88, category: "Ordered", availability: "Instamart · exact 40 g bar, back-of-pack panel", common: true, aliases: ["noice", "noice protein bar", "chocolate fudge protein bar", "whey protein bar"], conversions: [{ unit: "piece", basisAmount: 40, label: "1 bar" }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://www.swiggy.com/instamart/p/noice-chocolate-fudge-10g-whey-protein-bar-zero-sugar-146-calories-11QNE2WTGX") },
  { id: "peping-strawberry-cream-prebiotic-fizz", name: "Strawberry Cream Prebiotic Fizz", brand: "Peping", variant: "250 mL can", amount: 250, unit: "ml", calories: 33.4, protein: 0, carbs: 10.84, fat: 0, fiber: 5.0, category: "Ordered", availability: "Instamart · exact 250 mL can, back-of-pack panel", common: true, aliases: ["peping", "prebiotic soda", "strawberry cream fizz", "fizz"], conversions: [{ unit: "pack", basisAmount: 250, label: "1 can" }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://instamart-media-assets.swiggy.com/swiggy/image/upload/NI_CATALOG/IMAGES/CIW/2026/5/26/cec3b2c8-7546-40d6-bb97-2e0e2ca33208_196673_7.png") },
  { id: "noice-greek-yogurt", name: "Greek Yogurt", brand: "NOICE", variant: "6.6 g Protein Per Pack · 100 g cup", amount: 100, unit: "g", calories: 68, protein: 6.64, carbs: 5.64, fat: 2.14, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 100 g cup, back-of-pack panel", common: true, aliases: ["noice yogurt", "noice greek yogurt", "greek yogurt", "curd", "dahi"], conversions: [{ unit: "pack", basisAmount: 100, label: "1 cup" }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://www.swiggy.com/instamart/item/GWM6NG8AIU") },
  { id: "noice-high-protein-paneer", name: "High Protein Paneer", brand: "NOICE", variant: "50 g Protein Per Pack · 200 g tub", amount: 100, unit: "g", calories: 187, protein: 26.89, carbs: 3.80, fat: 7.21, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 200 g tub, back-of-pack panel", common: true, aliases: ["noice paneer", "noice", "high protein paneer", "cottage cheese"], conversions: [{ unit: "pack", basisAmount: 200, label: "1 tub" }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://instamart.in/p/noice-high-protein-paneer-50g-protein-per-pack-J6K2GFOHL3") },
  // The bare "Milky Mist Greek Yoghurt" purchase title now maps to the exact 225 g product
  // record: the manufacturer lists 225 g and 700 g as pack sizes, while the 700 g barcode
  // remains a separate record because its panel differs (80.2 vs 77.8 kcal per 100 g).
  // "Pepsi Imported Zero Sugar" is a separate imported SKU with its own listing and is not
  // assumed to share this panel — only the domestic "Pepsi Zero Sugar Soft Drink" title.
  { id: "parle-g-glucose", name: "Parle-G Original Glucose Biscuits", brand: "Parle", variant: "Original", amount: 100, unit: "g", calories: 454, protein: 6.9, carbs: 77.3, fat: 13, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact retailer panel, sold in multiple pack sizes", common: true, aliases: ["parle g", "parle-g", "glucose biscuits", "parle glucose"], packSizes: [{ label: "250 g pack", amount: 250 }, { label: "800 g pack", amount: 800 }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://www.swiggy.com/instamart/p/parle-g-glucose-P7K39U3YI8") },
  { id: "pepsi-zero-sugar", name: "Pepsi Zero Sugar", brand: "Pepsi", variant: "Zero Sugar", amount: 100, unit: "ml", calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, category: "Ordered", availability: "India · sold as 300 ml and 400 ml", aliases: ["pepsi zero", "pepsi black", "zero sugar cola"], packSizes: [{ label: "300 ml bottle", amount: 300 }, { label: "400 ml bottle", amount: 400 }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing (domestic SKU, not the imported one)", "https://www.swiggy.com/instamart/p/pepsi-zero-sugar-soft-drink-MVNFVI0KMO") },
  { id: "so-good-oat-barista", name: "Plant-Based Oat Beverage", brand: "So Good", variant: "Barista Edition", amount: 100, unit: "ml", calories: 56, protein: 1.1, carbs: 6.2, fat: 3.0, fiber: 0.7, category: "Ordered", availability: "Amazon India · exact retailer panel, sold as 200 ml and 1 L", common: true, aliases: ["so good", "oat milk", "oat beverage", "barista oat"], packSizes: [{ label: "200 ml carton", amount: 200 }, { label: "1 L carton", amount: 1000 }], source: labelMirror("Manufacturer panel photo (Life Health Foods) · Amazon listing", "https://www.amazon.in/So-Good-Preservatives-Cholesterol-Smoothies/dp/B0CW9RD1BK") },
  { id: "milkymist-uht-lactose-free-milk", name: "UHT Lactose Free Toned Milk", brand: "Milky Mist", variant: "250 ml tetra pack", amount: 100, unit: "ml", calories: 58, protein: 3.0, carbs: 5.0, fat: 3.0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 250 ml pack, back-of-pack panel", common: true, aliases: ["milky mist lactose free", "lactose free milk", "milky mist"], packSizes: [{ label: "250 ml pack", amount: 250 }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://www.swiggy.com/instamart/p/milky-mist-uht-lactose-free-tonned-milk-8GX2XO6WVK") },
  { id: "milkymist-greek-yoghurt-700g", name: "Greek Yoghurt", brand: "Milky Mist", variant: "700 g tub", amount: 100, unit: "g", calories: 80.2, protein: 8.6, carbs: 6.5, fat: 2.2, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 700 g tub, barcode 8904083302438", aliases: ["milky mist greek yoghurt", "milky mist", "greek yogurt", "greek yoghurt"], conversions: [{ unit: "pack", basisAmount: 700, label: "1 tub" }], source: labelMirror("Back-of-pack nutrition panel photo · Instamart listing", "https://www.swiggy.com/instamart/p/milky-mist-greek-yoghurt-OD6326SCO9") },
  // --- Ninth research pass (2026-09-08): 30 more exact cardIQ purchase titles.
  { id: "24-mantra-organic-raw-peanut", name: "Organic Raw Peanut", brand: "24 Mantra Organic", variant: "Raw whole peanut · 500 g and 1 kg packs", amount: 100, unit: "g", calories: 540, protein: 23.7, carbs: 27.7, fat: 39.5, fiber: 10.3, fiberDeclared: true, category: "Ordered", availability: "Zepto · exact Organic Raw Peanut panel", aliases: ["24 mantra", "raw peanut", "peanuts", "groundnut"], packSizes: [{ label: "500 g pack", amount: 500 }, { label: "1 kg pack", amount: 1000 }], source: labelMirror("Exact merchant nutrition panel", "https://www.zepto.com/pn/24-mantra-organic-raw-peanut/pvid/ee720898-fb1b-40ca-9705-70be0bf76594") },
  { id: "mtr-chilli-powder", name: "Chilli Powder", brand: "MTR", variant: "Red chilli powder · 100 g and 250 g packs", amount: 100, unit: "g", calories: 435.01, protein: 14.12, carbs: 51.14, fat: 19.33, fiber: 31.07, fiberDeclared: true, category: "Ordered", availability: "Starquik · exact MTR chilli panel", aliases: ["mtr chilli", "red chilli powder", "lal mirch", "chilli powder"], packSizes: [{ label: "100 g pack", amount: 100 }, { label: "250 g pack", amount: 250 }], source: labelMirror("Exact merchant nutrition panel", "https://www.starquik.com/products/mtr-chilli-powder-100-gm") },
  { id: "tata-sampann-fine-besan", name: "Whole Chana Dal Fine Besan", brand: "Tata Sampann", variant: "100% Chana Dal · 500 g and 1 kg packs", amount: 100, unit: "g", calories: 384, protein: 21.5, carbs: 62.3, fat: 5.4, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Zepto · exact 100% Chana Dal Fine Besan panel", aliases: ["tata sampann besan", "fine besan", "gram flour", "chana dal besan"], packSizes: [{ label: "500 g pack", amount: 500 }, { label: "1 kg pack", amount: 1000 }], source: labelMirror("Exact merchant nutrition panel", "https://www.zepto.com/pn/tata-sampann-100-chana-dal-fine-besan/pvid/4f369899-59a5-4be6-a03b-812952277617") },
  { id: "tata-sampann-moong-dal", name: "Unpolished Moong Dal", brand: "Tata Sampann", variant: "Split yellow moong · 500 g and 1 kg packs", amount: 100, unit: "g", calories: 347, protein: 24, carbs: 63, fat: 1, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact Unpolished Moong Dal panel; fibre not declared", aliases: ["tata sampann moong dal", "unpolished moong", "moong dal", "yellow moong"], packSizes: [{ label: "500 g pack", amount: 500 }, { label: "1 kg pack", amount: 1000 }], source: labelMirror("Exact retailer nutrition panel · fibre not declared", "https://instamart.in/p/tata-sampann-unpolished-moong-dal-SRT6H6INB4") },
  { id: "tata-sampann-moong-chilka", imageUrl: "https://www.tatanutrikorner.com/cdn/shop/files/Tata-Sampann-Moong-Dal-Chilka--500g-_FOP_-with-Sanjeev-kapoor_81937d76-4b3e-45f0-9a82-2c5aca5d1141.png?v=1748858295&width=1445", name: "Unpolished Moong Dal · Chilka", brand: "Tata Sampann", variant: "Green gram with husk · 500 g pack", amount: 100, unit: "g", calories: 347, protein: 25.73, carbs: 59.74, fat: 0.61, fiber: 18.06, fiberDeclared: true, category: "Ordered", availability: "BigBasket · exact Moong Dal/Chilka 500 g product; panel mirror", aliases: ["tata sampann moong chilka", "moong dal chilka", "green moong chilka", "moong dal with husk"], packSizes: [{ label: "500 g pack", amount: 500 }], source: labelMirror("Exact Tata Sampann Moong Chilka nutrition panel; manufacturer product identity", "https://www.justgotochef.in/products/tata-sampann-high-protein-moong-chilka-pack-500-grams") },
  { id: "right-shift-navrattan", name: "High Protein Roasted Mix", brand: "Right Shift", variant: "Navrattan · roasted, no palm oil · 250 g pack", amount: 100, unit: "g", calories: 449, protein: 20.52, carbs: 54.3, fat: 18.6, fiber: 8.9, fiberDeclared: true, category: "Ordered", availability: "Instamart · exact Navrattan panel", aliases: ["right shift", "navrattan", "roasted mix", "protein namkeen"], packSizes: [{ label: "250 g pack", amount: 250 }], source: labelMirror("Exact merchant nutrition panel", "https://instamart.in/p/right-shift-high-protein-roasted-mix-navrattan-70-less-sat-fat-KC33OJ7OQA") },
  { id: "britannia-breakfast-slice-bread", name: "Breakfast Slice Bread", brand: "Britannia", variant: "Healthy Slice · 450 g loaf", amount: 100, unit: "g", calories: 256, protein: 7, carbs: 52.5, fat: 2, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 450 g Healthy Slice loaf", aliases: ["britannia bread", "breakfast slice", "healthy slice bread"], packSizes: [{ label: "450 g loaf", amount: 450 }], source: labelMirror("Exact retailer nutrition panel", "https://instamart.in/p/britannia-breakfast-slice-bread-YJB68TQGMX") },
  { id: "brik-oven-sourdough-bread", name: "Artisanal Sourdough Bread", brand: "Brik Oven", variant: "Freshly baked · 400 g loaf", amount: 100, unit: "g", calories: 557, protein: 6, carbs: 57.3, fat: 33.7, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 400 g loaf", aliases: ["brik oven", "sourdough bread", "artisanal bread"], packSizes: [{ label: "400 g loaf", amount: 400 }], source: labelMirror("Exact retailer nutrition panel", "https://instamart.in/p/brik-oven-artisanal-sourdough-bread-freshly-baked-QAGA9CL65V") },
  { id: "catch-jeera-powder", name: "Jeera Powder", brand: "Catch", variant: "Ground cumin · 50 g, 100 g and 500 g packs", amount: 100, unit: "g", calories: 475.5, protein: 18.57, carbs: 43.02, fat: 25.46, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Catch official product identity plus exact panel mirror", aliases: ["catch jeera", "jeera powder", "cumin powder"], packSizes: [{ label: "50 g pack", amount: 50 }, { label: "100 g pack", amount: 100 }, { label: "500 g pack", amount: 500 }], source: labelMirror("Exact product panel mirror", "https://www.fruugo.co.uk/cuminzira-ground-100-g-jeera-powder-catch/p-437649645-917180473") },
  { id: "catch-jeera-whole", name: "Jeera Whole", brand: "Catch", variant: "Whole cumin · 100 g, 200 g and 500 g packs", amount: 100, unit: "g", calories: 266.3, protein: 19.4, carbs: 15, fat: 14.3, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Swiggy Instamart identity plus exact panel mirror", aliases: ["catch jeera", "whole cumin", "jeera whole"], packSizes: [{ label: "100 g pack", amount: 100 }, { label: "200 g pack", amount: 200 }, { label: "500 g pack", amount: 500 }], source: labelMirror("Exact product panel mirror", "https://www.justgotochef.com/public/products/catch-jeera-whole-pack-100-grams") },
  { id: "supreme-harvest-rice-flour", name: "Rice Flour", brand: "Supreme Harvest", variant: "Finely milled · 1 kg pack", amount: 100, unit: "g", calories: 366, protein: 6.7, carbs: 80, fat: 1, fiber: 1.3, fiberDeclared: true, category: "Ordered", availability: "Instamart · exact 1 kg product; merchant panel marked approximate", aliases: ["supreme harvest", "rice flour"], packSizes: [{ label: "1 kg pack", amount: 1000 }], source: labelMirror("Exact merchant nutrition panel (approximate values)", "https://instamart.in/p/supreme-harvest-rice-flour-7IV7V85O3J?storeId=1380712") },
  { id: "amul-diced-cheese-blend", name: "Diced Cheese Blend", brand: "Amul", variant: "Mozzarella and Cheddar · 1 kg pack", amount: 100, unit: "g", calories: 289, protein: 23, carbs: 2, fat: 21, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Zepto · exact 1 kg diced Mozzarella and Cheddar blend", aliases: ["amul diced cheese", "mozzarella cheddar", "cheese blend"], packSizes: [{ label: "1 kg pack", amount: 1000 }], source: labelMirror("Exact merchant nutrition panel", "https://www.zepto.com/pn/amul-diced-cheese-blend/pvid/3eb079f0-ff8b-4147-8d19-82a0f3115770") },
  { id: "organic-tattva-whole-wheat-flour", name: "Whole Wheat Flour", brand: "Organic Tattva", variant: "Chakki Atta · 0% Maida · 1 kg and 5 kg packs", amount: 100, unit: "g", calories: 393.34, protein: 12.01, carbs: 77.05, fat: 1.76, fiber: 10.58, fiberDeclared: true, category: "Ordered", availability: "Zepto · exact Chakki Atta product", aliases: ["organic tattva atta", "whole wheat flour", "chakki atta"], packSizes: [{ label: "1 kg pack", amount: 1000 }, { label: "5 kg pack", amount: 5000 }], source: labelMirror("Exact merchant nutrition panel", "https://www.zepto.com/pn/organic-tattva-chakki-whole-wheat-atta-bag-chemical-free/pvid/3587eb86-cc71-4dda-aee1-786f8e1ae3dc") },
  { id: "sids-farm-cow-curd", name: "Cow Curd", brand: "Sid's Farm", variant: "Made from tested milk · 400 g cup", amount: 100, unit: "g", calories: 70.4, protein: 3.4, carbs: 5.2, fat: 4, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Exact Cow Curd product panel mirror", aliases: ["sid's farm curd", "sids farm curd", "cow curd", "dahi"], packSizes: [{ label: "400 g cup", amount: 400 }], source: labelMirror("Exact product panel mirror", "https://zyloai.app/product-calories/518449") },
  { id: "sids-farm-toned-milk", name: "Tested Toned Milk", brand: "Sid's Farm", variant: "No antibiotics, hormones or preservatives · 500 ml pouch", amount: 100, unit: "ml", calories: 59, protein: 3, carbs: 5, fat: 3, fiber: 0, fiberDeclared: true, category: "Ordered", availability: "Zepto exact product identity plus published label panel", aliases: ["sid's farm milk", "sids farm toned milk", "toned milk"], packSizes: [{ label: "500 ml pouch", amount: 500 }], source: labelMirror("Exact product panel mirror", "https://goodbite.ai/product/sids-farm-toned-milk") },
  { id: "smoor-bakeshop-pav-buns", name: "Pav Buns", brand: "SMOOR Bakeshop", variant: "Fresh pav buns · 300 g pack", amount: 100, unit: "g", calories: 610, protein: 20.7333, carbs: 106.0667, fat: 14.3667, fiber: 11.4333, fiberDeclared: true, category: "Ordered", availability: "Swiggy Instamart · exact 300 g pack", aliases: ["smoor", "pav buns", "bread buns"], packSizes: [{ label: "300 g pack", amount: 300 }], source: labelMirror("Exact merchant nutrition panel", "https://www.swiggy.com/stores/instamart/p/smoor-bakeshop-pav-buns-GQHJOJYHKF") },
  { id: "noice-french-sourdough-bread", name: "French Sourdough Bread", brand: "NOICE", variant: "Freshly made · sliced small-size · 250 g loaf", amount: 100, unit: "g", calories: 230, protein: 8, carbs: 45, fat: 1.5, fiber: 3, fiberDeclared: true, category: "Ordered", availability: "Instamart · exact 250 g small loaf", aliases: ["noice", "french sourdough", "sourdough bread"], packSizes: [{ label: "250 g loaf", amount: 250 }], source: labelMirror("Exact merchant nutrition panel", "https://instamart.in/p/noice-sourdough-bread-freshly-made-8ZXTT2708S") },
  { id: "peping-lemon-breeze", name: "Prebiotic Digestive Drink", brand: "Peping", variant: "Lemon Breeze · 250 ml can", amount: 100, unit: "ml", calories: 11.968, protein: 0, carbs: 3.752, fat: 0, fiber: 1.52, fiberDeclared: true, category: "Ordered", availability: "Peping official · exact 250 ml can", aliases: ["peping", "lemon breeze", "prebiotic drink", "digestive drink"], packSizes: [{ label: "250 ml can", amount: 250 }], source: { label: "Peping official nutrition panel", url: "https://peping.in/products/fizz-lemon-breeze", trust: "Official label" } },
  { id: "peping-watermelon-zing", name: "Prebiotic Digestive Drink", brand: "Peping", variant: "Watermelon Zing · 250 ml can", amount: 100, unit: "ml", calories: 13.12, protein: 0, carbs: 4.068, fat: 0, fiber: 1.52, fiberDeclared: true, category: "Ordered", availability: "Peping official · exact 250 ml can", aliases: ["peping", "watermelon zing", "prebiotic drink", "digestive drink"], packSizes: [{ label: "250 ml can", amount: 250 }], source: { label: "Peping official nutrition panel", url: "https://peping.in/products/fizz-watermelon-zing", trust: "Official label" } },
  { id: "powerade-fruit-punch", name: "Fruit Punch Sports Drink", brand: "Powerade", variant: "ION4 · 500 ml PET bottle", amount: 100, unit: "ml", calories: 22, protein: 0, carbs: 5.6, fat: 0, fiber: 0, fiberDeclared: true, category: "Ordered", availability: "BigBasket/Blinkit India identity plus exact 500 ml label mirror", aliases: ["powerade", "fruit punch", "sports drink", "ion4"], packSizes: [{ label: "500 ml PET bottle", amount: 500 }], source: labelMirror("Exact Fruit Punch nutrition panel mirror", "https://www.qualityfoods.com/product/powerade-ion4-sports-drink-fruit-punch-id-00067000004827") },
  { id: "toyo-kombucha-ginger-lemon", name: "Kombucha", brand: "Toyo", variant: "Ginger Lemon · low sugar · 330 ml bottle", amount: 100, unit: "ml", calories: 26.72, protein: 0.67, carbs: 6.01, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket and Toyo official · exact 330 ml bottle", aliases: ["toyo kombucha", "ginger lemon kombucha", "kombucha"], packSizes: [{ label: "330 ml bottle", amount: 330 }], source: labelMirror("Exact product panel mirror", "https://sipdirect.com/products/toyo-kombucha-ginger-lemon-sparkling-tea-drink") },
  { id: "tata-sampann-chhole-masala", name: "Chhole Masala", brand: "Tata Sampann", variant: "Punjabi chhole spice blend · 100 g pack", amount: 100, unit: "g", calories: 416, protein: 13.6, carbs: 56, fat: 15, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Exact product panel mirror", aliases: ["tata sampann", "chhole masala", "chole masala"], packSizes: [{ label: "100 g pack", amount: 100 }], source: labelMirror("Exact product panel mirror", "https://eu.dookan.com/products/tata-sampann-chhole-masala-100g") },
  { id: "organic-tattva-moong-whole", name: "Organic Whole Moong", brand: "Organic Tattva", variant: "Green sabut moong · 500 g pack", amount: 100, unit: "g", calories: 349, protein: 24, carbs: 61, fat: 1, fiber: 4, fiberDeclared: true, category: "Ordered", availability: "Exact 500 g whole-moong product panel mirror", aliases: ["organic tattva", "whole moong", "sabut moong", "green gram"], packSizes: [{ label: "500 g pack", amount: 500 }], source: labelMirror("Exact product panel mirror", "https://www.justgotochef.com/products/organic-tattva-moong-dal-whole-pack-500-grams") },
  { id: "hersheys-chocolate-syrup", name: "Chocolate Flavored Syrup", brand: "HERSHEY'S", variant: "Chocolate · 180 g, 600 g and 1.3 kg bottles", amount: 100, unit: "g", calories: 280, protein: 1.5, carbs: 67, fat: 0.9, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "HERSHEY'S India official identity plus merchant back-label photo", aliases: ["hershey's", "chocolate syrup", "syrup"], packSizes: [{ label: "180 g bottle", amount: 180 }, { label: "600 g bottle", amount: 600 }, { label: "1.3 kg bottle", amount: 1300 }], source: labelMirror("Merchant back-label photo · Swiggy Instamart", "https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2025/8/6/f7dcdc8f-1501-4a92-b32e-cb43857ea83b_794_2.png") },
  { id: "nandus-chicken-breast-boneless", name: "Chicken Breast Boneless", brand: "Nandu's", variant: "Skinless, halal · 450 g pack", amount: 100, unit: "g", calories: 120, protein: 25, carbs: 0, fat: 2, fiber: 0, fiberDeclared: true, category: "Ordered", availability: "Instamart · exact 450 g fresh pack", aliases: ["nandus", "chicken breast", "boneless chicken", "skinless chicken"], packSizes: [{ label: "450 g pack", amount: 450 }, { label: "500 g pack", amount: 500 }], source: labelMirror("Exact merchant nutrition panel", "https://instamart.in/p/nandus-chicken-breast-boneless-TK7MQCCJD7") },
  { id: "cosmix-nnpp-pro-kerala-vanilla-bean", name: "No-Nonsense Plant Protein PRO", brand: "Cosmix", variant: "Kerala Vanilla Bean PRO · fermented yeast protein · 38 g scoop", amount: 1, unit: "scoop", calories: 138.9, protein: 25.5, carbs: 9.0, fat: 0.9, fiber: 3.2, category: "Ordered", availability: "Cosmix official site · exact Kerala Vanilla Bean PRO variant", common: true, aliases: ["cosmix", "cosmix pro", "kerala vanilla bean", "yeast protein", "plant protein"], source: { label: "Cosmix official · Nutrition Facts panel", url: "https://cosmix.in/products/no-nonsense-plant-protein-pro-kerala-vanilla-bean", trust: "Official label" } },
  // --- Tenth research pass (2026-09-08): exact pending cardIQ products with full
  // merchant/manufacturer panels. The calorie arithmetic marker is derived below, so
  // printed values remain intact even when a panel's calories and macros diverge.
  { id: "amul-vanilla-royale", name: "Vanilla Royale Ice Cream", brand: "Amul", variant: "Vanilla Royale · 500 ml tub", amount: 100, unit: "g", calories: 219, protein: 3.7, carbs: 21.8, fat: 13, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact 500 ml Vanilla Royale tub; 100 g panel basis", aliases: ["amul vanilla royale", "vanilla ice cream", "amul ice cream"], packSizes: [{ label: "500 ml tub", amount: 500 }], source: labelMirror("Exact product nutrition panel · Amul Parlour menu", "https://www.swiggy.com/city/hubli/amul-parlour-akshay-colony-rest1393511") },
  { id: "davidoff-espresso-57", name: "Espresso 57 Instant Coffee", brand: "Davidoff", variant: "Dark & Chocolatey · 100 g jar", amount: 100, unit: "g", calories: 313, protein: 22, carbs: 45, fat: 0.5, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact Espresso 57 100 g jar; dry powder panel", aliases: ["davidoff", "espresso 57", "instant coffee", "coffee powder"], packSizes: [{ label: "100 g jar", amount: 100 }], source: labelMirror("Exact retailer nutrition panel", "https://www.zepto.com/pn/davidoff-espresso-57-instant-coffee-1112-intensity/pvid/57a29b86-86d6-4f86-8beb-761653b459d4") },
  { id: "go-zero-raspberry-duet", name: "Raspberry Duet Ice Cream Stick", brand: "Go Zero", variant: "Guilt Free · 60 ml stick", amount: 1, unit: "piece", calories: 60, protein: 1.3, carbs: 12.9, fat: 2.5, fiber: 2.5, fiberDeclared: true, category: "Ordered", availability: "BigBasket · exact Raspberry Duet 60 ml stick; per-stick panel", aliases: ["go zero", "raspberry duet", "ice cream stick", "guilt free ice cream"], conversions: [{ unit: "piece", basisAmount: 1, label: "1 stick" }], source: labelMirror("Exact merchant nutrition panel", "https://blinkit.com/prn/go-zero-raspberry-duet-low-calorie-guilt-free-ice-cream-stick/prid/538862") },
  { id: "pluckk-frozen-mixed-berries", name: "Frozen Mixed Berries", brand: "Pluckk", variant: "Imported berry blend · 200 g and 500 g packs", amount: 100, unit: "g", calories: 47, protein: 0.8, carbs: 8.3, fat: 0.3, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact 200 g pack; label panel mirror", aliases: ["pluckk", "mixed berries", "frozen berries", "berry blend"], packSizes: [{ label: "200 g pack", amount: 200 }, { label: "500 g pouch", amount: 500 }], source: labelMirror("Exact product label panel mirror", "https://goodbite.ai/product/pluckk-frozen-mixed-berries") },
  { id: "sweet-karam-andhra-murukku", name: "Andhra Spicy Murukku", brand: "Sweet Karam Coffee", variant: "No palm oil · 95 g pouch", amount: 100, unit: "g", calories: 521, protein: 7.1, carbs: 58.9, fat: 28.7, fiber: 3, fiberDeclared: true, category: "Ordered", availability: "Amazon · exact Andhra Spicy Murukku 95 g pouch", aliases: ["sweet karam coffee", "andhra murukku", "murukku", "chakli"], packSizes: [{ label: "95 g pouch", amount: 95 }], source: labelMirror("Exact merchant nutrition panel", "https://www.zepto.com/pn/sweet-karam-coffee-andhra-spicy-murukku-crisps-chakli-namkeen-snacks/pvid/dba0e8bf-17ac-4217-941e-59601dd9836a") },
  { id: "tata-sampann-green-moong-whole", name: "Unpolished Green Moong Dal", brand: "Tata Sampann", variant: "Whole · 500 g pack", amount: 100, unit: "g", calories: 347, protein: 24, carbs: 59, fat: 1, fiber: 15, fiberDeclared: true, category: "Ordered", availability: "Amazon · exact whole green moong 500 g pack", aliases: ["tata sampann green moong", "whole moong", "sabut moong", "green gram"], packSizes: [{ label: "500 g pack", amount: 500 }], source: labelMirror("Exact merchant nutrition panel", "https://blinkit.com/prn/tata-sampann-whole-unpolished-dal-green-moong-sabut-pesulu/prid/39492") },
  { id: "everest-coriander-powder", name: "Coriander Powder", brand: "Everest", variant: "Dhania · 500 g pack", amount: 100, unit: "g", calories: 500, protein: 20, carbs: 60, fat: 20, fiber: 60, fiberDeclared: true, category: "Ordered", availability: "Instamart · exact 500 g Everest coriander powder panel, scaled from 5 g serving", aliases: ["everest", "coriander powder", "dhania powder", "coriander"], packSizes: [{ label: "500 g pack", amount: 500 }], source: labelMirror("Exact merchant nutrition panel · values scaled from 5 g serving", "https://instamart.in/p/everest-coriander-powder-LWEOGUNV2O") },
  // --- Eleventh research pass (2026-09-08): exact panels recovered from merchant
  // carousel/back-label photos. These are item-level records; bottle/pouch sizes are
  // only pack shortcuts and do not create duplicate formulations.
  { id: "zoff-tandoori-chicken-marinade", name: "Tandoori Chicken Marinade Mix", brand: "Zoff", variant: "Tandoori chicken · 20 g/25 g pouch; panel basis 12.5 g", amount: 12.5, unit: "g", calories: 50, protein: 1, carbs: 3.5, fat: 3.5, fiber: 3, fiberDeclared: true, category: "Ordered", availability: "BigBasket · exact Zoff Tandoori Chicken Marinade Mix", aliases: ["zoff", "tandoori marinade", "chicken marinade mix", "tandoori chicken masala"], packSizes: [{ label: "20 g pouch", amount: 20 }, { label: "25 g pouch", amount: 25 }], source: labelMirror("Exact merchant label panel · 12.5 g serving", "https://www.jiomart.com/p/groceries/zoff-tandoori-chicken-marinade-mix-masala-25-g/611441578") },
  { id: "noice-mango-kombucha", name: "Mango Kombucha", brand: "NOICE", variant: "No artificial flavours · 200 ml bottle", amount: 100, unit: "ml", calories: 36, protein: 0, carbs: 8.97, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 200 ml Mango Kombucha bottle", aliases: ["noice", "mango kombucha", "kombucha"], packSizes: [{ label: "200 ml bottle", amount: 200 }], source: labelMirror("Merchant back-label photo · Instamart", "https://www.swiggy.com/instamart/p/noice-mango-kombucha-no-artificial-flavours-QAEN3LVZWF") },
  { id: "noice-pineapple-kombucha", name: "Pineapple Kombucha", brand: "NOICE", variant: "No artificial flavours · 200 ml bottle", amount: 100, unit: "ml", calories: 19, protein: 0, carbs: 4.82, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 200 ml Pineapple Kombucha bottle", aliases: ["noice", "pineapple kombucha", "kombucha"], packSizes: [{ label: "200 ml bottle", amount: 200 }], source: labelMirror("Merchant back-label photo · Instamart", "https://www.swiggy.com/instamart/p/noice-pineapple-kombucha-no-artificial-flavours-8T72HSZXOI") },
  { id: "noice-kokum-jeera-soda", name: "Kokum Jeera Soda", brand: "NOICE", variant: "With real kokum extract · 250 ml can", amount: 100, unit: "ml", calories: 50, protein: 0, carbs: 12.38, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 250 ml Kokum Jeera Soda can", aliases: ["noice", "kokum jeera soda", "kokum soda", "jeera soda"], packSizes: [{ label: "250 ml can", amount: 250 }], source: labelMirror("Merchant back-label photo · Instamart", "https://www.swiggy.com/instamart/p/noice-kokum-jeera-soda-with-real-kokum-extract-no-artificial-flavours-K8K6GV4TWW") },
  { id: "noice-fresh-lime-soda", name: "Fresh Lime Soda", brand: "NOICE", variant: "No preservatives · 200 ml bottle", amount: 100, unit: "ml", calories: 54, protein: 0, carbs: 13.5, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 200 ml Fresh Lime Soda bottle", aliases: ["noice", "fresh lime soda", "lime soda"], packSizes: [{ label: "200 ml bottle", amount: 200 }], source: labelMirror("Merchant back-label photo · standalone soda panel", "https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2026/3/18/2630e3f3-877f-4e29-872c-33fe29743be8_615039-2.png") },
  { id: "society-tea-leaf", name: "Tea Leaf Tea", brand: "Society", variant: "Black leaf tea · 250 g pack", amount: 100, unit: "g", calories: 303, protein: 18, carbs: 56, fat: 0.8, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact Society Tea Leaf Tea pack; 100 g panel basis", aliases: ["society tea", "tea leaf tea", "black tea", "chai"], packSizes: [{ label: "250 g pack", amount: 250 }], source: labelMirror("Merchant back-label photo · Society Tea Leaf Tea", "https://www.hitstationery.in/product/30613672/Society-Tea-Leaf-Tea") },
  { id: "fresh-export-eggs-30", name: "Fresh Export Eggs", brand: "Fresh Eggs", variant: "White eggs · 30-piece pack; panel basis 1 egg", amount: 1, unit: "piece", calories: 72, protein: 6.2, carbs: 0, fat: 4.75, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact Fresh Export Eggs 30-piece pack", aliases: ["fresh eggs", "export eggs", "white eggs", "eggs"], packSizes: [{ label: "30-piece pack", amount: 30 }], source: labelMirror("Exact merchant nutrition panel · per egg", "https://instamart.in/p/fresh-eggs-fresh-export-eggs-pack-of-30-NSFHI5JKG4") },
  // Research retained for rechecking, but quarantined below: 647 kcal / 100 g is
  // incompatible with the stated P/C/F (~159 kcal). The old 6/30-piece chips were
  // also gram amounts without any established edible-weight conversion.
  { id: "nutri-hatch-white-eggs", imageUrl: "https://www.starquik.com/cdn/shop/files/SQ153011.jpg?v=1750942188&width=416", name: "White Eggs", brand: "Nutri Hatch", variant: "Fresh white eggs · pack of 6; panel basis as published by retailer", amount: 100, unit: "g", calories: 647, protein: 14.75, carbs: 1.12, fat: 10.6, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Starquik · panel basis requires confirmation", aliases: ["nutri hatch", "nutri hatch white eggs", "white eggs", "eggs"], source: labelMirror("Retailer panel transcription; published energy/basis needs confirmation", "https://www.starquik.com/products/nutri-hatch-white-eggs-pack-of-6") },
  { id: "zoff-green-cardamom", imageUrl: "https://zofffoods.com/cdn/shop/files/green_elaichi_by_ZOFF.png?v=1768927780&width=1445", name: "Green Cardamom", brand: "Zoff", variant: "Whole green cardamom · 25 g pack", amount: 100, unit: "g", calories: 311, protein: 11, carbs: 68, fat: 7, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact ZOFF Green Cardamom 25 g pack; published energy/macro mismatch retained", aliases: ["zoff", "zoff green cardamom", "green cardamom", "elaichi", "cardamom"], packSizes: [{ label: "25 g pack", amount: 25 }, { label: "50 g pack", amount: 50 }, { label: "100 g pack", amount: 100 }], source: labelMirror("Exact Instamart nutrition panel; Zoff manufacturer product identity", "https://www.swiggy.com/instamart/p/zoff-green-cardamom-0FDTMHRNF8") },
  { id: "sweetmate-monk-fruit", name: "Monk Fruit Natural Sweetener", brand: "Sweetmate", variant: "Erythritol blend · 200 g pouch; panel basis 4 g", amount: 4, unit: "g", calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact Sweetmate Monk Fruit Natural Sweetener 200 g pouch", aliases: ["sweetmate", "monk fruit", "natural sweetener", "sugar substitute"], packSizes: [{ label: "200 g pouch", amount: 200 }], source: { label: "Sweetmate official nutrition panel", url: "https://sweetmate.in/products/monk-fruit-powder", trust: "Official label" } },
  { id: "zeeero-monk-fruit", name: "Monk Fruit with Allulose Sweetener", brand: "Zeeero", variant: "Without erythritol · 250 g jar; panel basis 5 g", amount: 5, unit: "g", calories: 0, protein: 0, carbs: 4.9, fat: 0, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Amazon · exact Zeeero Monk Fruit Without Erythritol 250 g jar", aliases: ["zeeero", "monk fruit", "allulose", "sugar substitute"], packSizes: [{ label: "250 g jar", amount: 250 }], source: { label: "Zeeero official back-label photo", url: "https://zeeero.in/products/zeeero-monk-fruit-sweetener-without-erythritol-monkfruit-sweetener-with-zero-calories-1-1-sugar-replacer-monk-sugar-monk-fruit-powder-no-preservatives", trust: "Official label" } },
  { id: "del-monte-thousand-island-dressing", name: "Thousand Island Dressing", brand: "Del Monte", variant: "280 g squeeze bottle", amount: 100, unit: "g", calories: 456, protein: 1.1, carbs: 20.7, fat: 44.8, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "BigBasket · exact 280 g Del Monte bottle", aliases: ["del monte", "thousand island dressing", "salad dressing"], packSizes: [{ label: "280 g bottle", amount: 280 }], source: labelMirror("Exact merchant back-label photo · per 100 g", "https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2024/12/26/31d01458-7e13-4399-a19d-4b1fda41dc59_121969_2.png") },
  { id: "noice-fresh-malai-paneer", name: "Fresh Malai Paneer", brand: "NOICE", variant: "Handmade daily · 200 g pack", amount: 100, unit: "g", calories: 285, protein: 19.03, carbs: 3.6, fat: 21.6, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 200 g Fresh Malai Paneer pack", aliases: ["noice", "fresh malai paneer", "paneer"], packSizes: [{ label: "200 g pack", amount: 200 }], source: labelMirror("Exact merchant back-label photo · per 100 g", "https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2026/2/27/080e827b-5b43-4683-a656-b1198643bfb3_86726-Bangalore-A3.png") },
  { id: "noice-idli-dosa-batter", name: "Idli Dosa Batter", brand: "NOICE", variant: "Fresh stone-ground · 500 g pouch", amount: 100, unit: "g", calories: 129, protein: 4.5, carbs: 27.6, fat: 0.07, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact 500 g Idli Dosa Batter pouch", aliases: ["noice", "idli dosa batter", "idli batter", "dosa batter"], packSizes: [{ label: "500 g pouch", amount: 500 }], source: { label: "NOICE official nutrition panel photo", url: "https://cdn.prod.website-files.com/6a5b138085ae6471da1ffa4c/6a5b138085ae6471da2001d2_6a144085ae43b748f757ee6c_7bdd8658-1e06-47bf-b0d7-7cecd3f2de5f_430198_1_AL7.png", trust: "Official label" } },
  { id: "noice-punjabi-garlic-kulcha", name: "Punjabi Garlic Kulcha", brand: "NOICE", variant: "Freshly made · 150 g x 2 pack", amount: 100, unit: "g", calories: 306, protein: 7.92, carbs: 48.27, fat: 9.04, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact Punjabi Garlic Kulcha 150 g x 2 pack", aliases: ["noice", "punjabi garlic kulcha", "kulcha", "garlic kulcha"], packSizes: [{ label: "150 g x 2 pack", amount: 300 }], source: labelMirror("Exact merchant back-label photo · per 100 g", "https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2025/8/22/84bc4d61-c0b5-4614-a08f-42092f91a37c_PHIQK6T56B_blr7.png") },
  { id: "noice-jeera-coriander-kulcha", name: "Jeera Coriander Kulcha", brand: "NOICE", variant: "Freshly made · 150 g x 2 pack", amount: 100, unit: "g", calories: 273, protein: 8.31, carbs: 50.77, fat: 4.12, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Instamart · exact Jeera Coriander Kulcha 150 g x 2 pack", aliases: ["noice", "jeera coriander kulcha", "kulcha", "coriander kulcha"], packSizes: [{ label: "150 g x 2 pack", amount: 300 }], source: { label: "NOICE official nutrition panel photo · per 100 g; fibre not declared", url: "https://www.noice.in/products/jeera-coriander-kulcha", trust: "Official label" } },
  { id: "sweet-karam-kai-murukku", name: "Kai Murukku", brand: "Sweet Karam Coffee", variant: "No palm oil · 150 g pouch", amount: 100, unit: "g", calories: 526, protein: 7, carbs: 60, fat: 28.7, fiber: 2, fiberDeclared: true, category: "Ordered", availability: "Amazon · exact Kai Murukku 150 g pouch", aliases: ["sweet karam coffee", "kai murukku", "murukku", "chakli"], packSizes: [{ label: "150 g pouch", amount: 150 }], source: { label: "Sweet Karam Coffee official nutrition panel photo", url: "https://sweetkaramcoffee.in/products/buy-kai-murukku-online", trust: "Official label" } },
  { id: "breadberry-berry-buns", name: "Berry Buns", brand: "Breadberry", variant: "Cranberry and raisin buns · 360 g pack", amount: 100, unit: "g", calories: 328.74, protein: 6.27, carbs: 51.79, fat: 10.53, fiber: 1.76, fiberDeclared: true, category: "Ordered", availability: "BigBasket · exact Berry Buns 360 g pack", aliases: ["breadberry", "berry buns", "cranberry buns", "raisin buns"], packSizes: [{ label: "360 g pack", amount: 360 }], source: labelMirror("Exact merchant carousel back-label panel · per 100 g", "https://www.bbassets.com/media/uploads/p/l/40353229-2_3-breadberry-berry-buns.jpg") },
  { id: "theobroma-cheese-crackers", name: "Cheese Crackers", brand: "Theobroma", variant: "Eggless · 100 g pack", amount: 100, unit: "g", calories: 514.4, protein: 15.5, carbs: 38.7, fat: 33, fiber: 0, fiberDeclared: false, category: "Ordered", availability: "Theobroma · exact 100 g Cheese Crackers pack; fibre not declared", aliases: ["theobroma", "cheese crackers", "eggless cheese crackers", "crackers"], packSizes: [{ label: "100 g pack", amount: 100 }], source: { label: "Theobroma official August 2026 Nutrition and Allergen Guide · per 100 g", url: "https://cdn.shopify.com/s/files/1/0521/3929/4884/files/Theobroma_Nutrition_and_Allergen_Guide_Final_Aug2026.pdf", trust: "Official label" } },
];

/**
 * Older reference ingredients did not carry a commercial brand. The editor still requires
 * a visible identity, so they receive the explicit "Generic" brand instead of an empty or
 * ambiguous field. Every commercial product keeps its real brand and optional variant.
 */
export function calculateNutritionEnergy(food: Pick<NutritionItem, "protein" | "carbs" | "fat">) {
  return food.protein * 4 + food.carbs * 4 + food.fat * 9;
}

export function nutritionEnergyDifferencePercent(food: Pick<NutritionItem, "calories" | "protein" | "carbs" | "fat">) {
  if (!Number.isFinite(food.calories) || food.calories < 0) return 0;
  const macroEnergy = calculateNutritionEnergy(food);
  if (food.calories === 0) return macroEnergy === 0 ? 0 : 100;
  return Math.abs(food.calories - macroEnergy) / food.calories * 100;
}

/** Retain disputed source research without exposing its numbers for logging. */
const quarantinedNutritionIds = new Set(["nutri-hatch-white-eggs"]);

export const nutritionItems: NutritionItem[] = nutritionSeedItems.filter((item) => !quarantinedNutritionIds.has(item.id)).map((item) => {
  const energyMacroDifferencePercent = nutritionEnergyDifferencePercent(item);
  const packaged = item.source.trust === "Official label" || item.source.trust === "Label mirror";
  return {
    ...item,
    brand: item.brand?.trim() || "Generic",
    variant: item.variant?.trim() || "",
    energyMacroDifferencePercent,
    energyMacroMismatch: packaged && energyMacroDifferencePercent > 10,
  };
});

type MealSeed = Omit<Meal, "calories" | "protein" | "carbs" | "fat" | "fiber">;

export function calculateMealNutrition(basis: Meal["nutritionBasis"]) {
  const totals = basis.reduce((sum, ingredient) => {
    const food = nutritionItems.find((item) => item.id === ingredient.foodId);
    if (!food || !Number.isFinite(ingredient.amount) || ingredient.amount <= 0 || food.amount <= 0) {
      throw new Error(`Invalid meal ingredient: ${ingredient.foodId}`);
    }
    const scale = ingredient.amount / food.amount;
    return {
      calories: sum.calories + food.calories * scale,
      protein: sum.protein + food.protein * scale,
      carbs: sum.carbs + food.carbs * scale,
      fat: sum.fat + food.fat * scale,
      fiber: sum.fiber + food.fiber * scale,
    };
  }, { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  const rounded = (value: number) => Math.round(value * 10) / 10;
  return {
    calories: Math.round(totals.calories),
    protein: rounded(totals.protein),
    carbs: rounded(totals.carbs),
    fat: rounded(totals.fat),
    fiber: rounded(totals.fiber),
  };
}

const mealSeeds: MealSeed[] = [
  {
    id: "protein-brownies",
    name: "Fudgy banana protein brownies",
    serving: "¼ tray · about 3 squares",
    time: "35 min",
    totalMinutes: 35,
    tags: ["Vegetarian", "Dessert"],
    art: "brownie",
    description: "Dark cocoa, banana and oats keep these properly fudgy; whey and Greek yogurt lift the protein without butter or refined flour.",
    ingredients: ["2 medium bananas · 236 g", "Rolled oats · 80 g", "Biozyme whey · 2 scoops / 66 g", "Unsweetened cocoa · 30 g", "Non-fat Greek yogurt · 200 g", "Egg whites · 100 g"],
    nutritionBasis: [{ foodId: "banana", amount: 59 }, { foodId: "oats", amount: 20 }, { foodId: "muscleblaze-biozyme-whey", amount: 0.5 }, { foodId: "cocoa", amount: 7.5 }, { foodId: "greek-yogurt-nonfat", amount: 50 }, { foodId: "egg-whites", amount: 25 }],
    method: ["Blend everything until smooth.", "Bake in a lined 20 cm tin at 175°C for 20–24 minutes.", "Cool fully; divide into four equal servings."],
    sourceNote: "Calculated as one quarter of the weighed recipe using USDA FoodData Central plus the current whey label. No added sugar or butter.",
  },
  {
    id: "chia-cardamom-bowl",
    name: "Cardamom chia protein bowl",
    serving: "1 breakfast bowl",
    time: "10 min + chill",
    totalMinutes: 130,
    tags: ["Vegetarian", "No cook"],
    art: "chia",
    description: "Chia pudding meets Indian shrikhand notes: cardamom, thick yogurt, berries and half a scoop of whey.",
    ingredients: ["Chia seeds · 25 g", "Non-fat Greek yogurt · 200 g", "Nandini toned milk · 100 ml", "Strawberries · 100 g", "Biozyme whey · ½ scoop", "Cardamom + pinch of salt"],
    nutritionBasis: [{ foodId: "chia", amount: 25 }, { foodId: "greek-yogurt-nonfat", amount: 200 }, { foodId: "nandini-goodlife-toned", amount: 100 }, { foodId: "strawberries", amount: 100 }, { foodId: "muscleblaze-biozyme-whey", amount: 0.5 }],
    method: ["Whisk milk, yogurt, whey and cardamom.", "Stir in chia; chill at least 2 hours.", "Top with fruit immediately before eating."],
    sourceNote: "Ingredient-weight calculation from USDA reference foods and current product labels; fruit choice can shift totals slightly.",
  },
  {
    id: "cauli-chicken",
    name: "Pepper chicken cauliflower rice",
    serving: "1 large bowl",
    time: "30 min",
    totalMinutes: 30,
    tags: ["Gluten free"],
    art: "cauli",
    description: "A genuinely filling cauliflower-rice bowl with pepper chicken, peas, beans, ginger and a bright lime finish.",
    ingredients: ["Cooked chicken breast · 150 g", "Cauliflower · 250 g", "Green peas · 50 g", "Green beans · 50 g", "Capsicum · 50 g", "Oil · 2 g", "Ginger, pepper, lime, coriander"],
    nutritionBasis: [{ foodId: "chicken-breast", amount: 150 }, { foodId: "cauliflower", amount: 250 }, { foodId: "green-peas-cooked", amount: 50 }, { foodId: "green-beans", amount: 50 }, { foodId: "capsicum", amount: 50 }, { foodId: "oil", amount: 2 }],
    method: ["Pulse cauliflower into rice-sized pieces.", "Sear spiced chicken in a non-stick pan; set aside.", "Stir-fry vegetables and cauliflower, then fold chicken through."],
    sourceNote: "Calculated from weighed USDA reference ingredients. The 2 g oil quantity is included, not treated as a free food.",
  },
  {
    id: "paneer-quinoa-tikka",
    name: "High-protein paneer tikka quinoa bowl",
    serving: "1 generous bowl",
    time: "35 min",
    totalMinutes: 35,
    tags: ["Vegetarian"],
    art: "paneer",
    description: "Low-fat paneer, quinoa, charred vegetables and mint yogurt—tikka-shop satisfaction with every ingredient weighed.",
    ingredients: ["Amul High Protein Paneer · 150 g", "Cooked quinoa · 150 g", "Capsicum · 70 g", "Onion · 65 g", "Tomato · 65 g", "Non-fat mint yogurt · 100 g", "Tikka masala + lemon"],
    nutritionBasis: [{ foodId: "amul-high-protein-paneer", amount: 150 }, { foodId: "quinoa-cooked", amount: 150 }, { foodId: "capsicum", amount: 70 }, { foodId: "onion", amount: 65 }, { foodId: "tomato", amount: 65 }, { foodId: "greek-yogurt-nonfat", amount: 100 }],
    method: ["Marinate paneer and vegetables in half the yogurt and spices.", "Air-fry or grill until charred.", "Serve over quinoa with the remaining mint yogurt."],
    sourceNote: "Calculated from Amul’s official paneer label plus USDA reference ingredients.",
  },
  {
    id: "rajma-quinoa",
    name: "Rajma quinoa kachumber bowl",
    serving: "1 hearty bowl",
    time: "25 min with cooked beans",
    totalMinutes: 25,
    tags: ["Vegan", "Meal prep"],
    art: "rajma",
    description: "Rajma comfort with quinoa, a large kachumber and controlled oil; unusually high fibre without feeling worthy or austere.",
    ingredients: ["Cooked rajma · 150 g", "Cooked quinoa · 150 g", "Tomato · 50 g", "Cucumber · 50 g", "Onion · 50 g", "Oil · 5 g", "Rajma masala, lemon, coriander"],
    nutritionBasis: [{ foodId: "rajma-cooked", amount: 150 }, { foodId: "quinoa-cooked", amount: 150 }, { foodId: "tomato", amount: 50 }, { foodId: "cucumber", amount: 50 }, { foodId: "onion", amount: 50 }, { foodId: "oil", amount: 5 }],
    method: ["Warm rajma with masala and a splash of water.", "Season the chopped kachumber with lemon.", "Layer quinoa, rajma and salad; include the measured oil in cooking."],
    sourceNote: "Calculated from cooked USDA reference foods; bean variety and retained cooking liquid can shift totals.",
  },
  {
    id: "oats-egg-uttapam",
    name: "Oats egg-white uttapam plate",
    serving: "3 small uttapams + yogurt",
    time: "25 min",
    totalMinutes: 25,
    tags: ["Breakfast"],
    art: "uttapam",
    description: "A crisp-edged oats batter packed with egg whites and vegetables, with cool yogurt instead of an oil-heavy chutney.",
    ingredients: ["Rolled oats · 40 g", "Egg whites · 200 g", "Onion · 50 g", "Tomato · 50 g", "Carrot · 50 g", "Non-fat Greek yogurt · 100 g", "Oil · 5 g", "Chilli, curry leaves, cumin"],
    nutritionBasis: [{ foodId: "oats", amount: 40 }, { foodId: "egg-whites", amount: 200 }, { foodId: "onion", amount: 50 }, { foodId: "tomato", amount: 50 }, { foodId: "carrot", amount: 50 }, { foodId: "greek-yogurt-nonfat", amount: 100 }, { foodId: "oil", amount: 5 }],
    method: ["Blend oats, egg whites and spices into a pourable batter.", "Fold in chopped vegetables.", "Cook three uttapams using all 5 g measured oil; serve with yogurt."],
    sourceNote: "Calculated from USDA reference ingredients. The full cooking-oil allowance is included.",
  },
  {
    id: "cocoa-banana-chia",
    name: "Chocolate banana chia pudding",
    serving: "1 dessert bowl",
    time: "10 min + chill",
    totalMinutes: 130,
    tags: ["Vegetarian", "Dessert"],
    art: "cocoa",
    description: "The spoonable, deeply chocolate cousin of a protein shake—banana-sweetened and loaded with chia and cocoa fibre.",
    ingredients: ["Chia seeds · 25 g", "Non-fat Greek yogurt · 200 g", "Banana · 100 g", "Unsweetened cocoa · 10 g", "Biozyme whey · ½ scoop", "Water + pinch of salt"],
    nutritionBasis: [{ foodId: "chia", amount: 25 }, { foodId: "greek-yogurt-nonfat", amount: 200 }, { foodId: "banana", amount: 100 }, { foodId: "cocoa", amount: 10 }, { foodId: "muscleblaze-biozyme-whey", amount: 0.5 }],
    method: ["Blend banana, yogurt, whey, cocoa and water.", "Stir through chia.", "Chill for at least 2 hours; loosen with water if needed."],
    sourceNote: "Calculated from USDA reference ingredients and the current whey label.",
  },
  {
    id: "palak-paneer",
    name: "Lean palak paneer skillet",
    serving: "1 main bowl",
    time: "30 min",
    totalMinutes: 30,
    tags: ["Vegetarian", "Gluten free"],
    art: "palak",
    description: "A spinach-heavy palak paneer using high-protein paneer and yogurt for body instead of cream.",
    ingredients: ["Amul High Protein Paneer · 150 g", "Spinach · 200 g", "Onion · 75 g", "Tomato · 75 g", "Non-fat Greek yogurt · 100 g", "Oil · 2 g", "Ginger, garlic, garam masala"],
    nutritionBasis: [{ foodId: "amul-high-protein-paneer", amount: 150 }, { foodId: "spinach", amount: 200 }, { foodId: "onion", amount: 75 }, { foodId: "tomato", amount: 75 }, { foodId: "greek-yogurt-nonfat", amount: 100 }, { foodId: "oil", amount: 2 }],
    method: ["Wilt and blend spinach with ginger and chilli.", "Cook onion-tomato masala in measured oil.", "Fold in spinach, yogurt and paneer; warm gently."],
    sourceNote: "Calculated from Amul’s official paneer label plus USDA reference ingredients. Yogurt replaces cream.",
  },
  {
    id: "tandoori-quinoa",
    name: "Tandoori chicken quinoa kachumber",
    serving: "1 dinner plate",
    time: "40 min",
    totalMinutes: 40,
    tags: ["Meal prep"],
    art: "tandoori",
    description: "Charred yogurt-marinated chicken, quinoa and a mountain of kachumber—big dinner energy with a lean macro shape.",
    ingredients: ["Cooked chicken breast · 150 g", "Cooked quinoa · 150 g", "Cucumber · 70 g", "Tomato · 65 g", "Onion · 65 g", "Non-fat Greek yogurt · 100 g", "Tandoori spices, lemon, coriander"],
    nutritionBasis: [{ foodId: "chicken-breast", amount: 150 }, { foodId: "quinoa-cooked", amount: 150 }, { foodId: "cucumber", amount: 70 }, { foodId: "tomato", amount: 65 }, { foodId: "onion", amount: 65 }, { foodId: "greek-yogurt-nonfat", amount: 100 }],
    method: ["Marinate chicken in yogurt, lemon and spices.", "Grill or air-fry until cooked and lightly charred.", "Plate with quinoa and a large chopped kachumber."],
    sourceNote: "Calculated from USDA reference ingredients; no invisible oil is assumed.",
  },
  {
    id: "greek-yogurt-chaat",
    name: "Crunchy Greek-yogurt chana chaat",
    serving: "1 lunch bowl",
    time: "15 min",
    totalMinutes: 15,
    tags: ["Vegetarian", "No cook"],
    art: "chaat",
    description: "Creamy, tangy chaat built around yogurt and chickpeas, with chia for crunch and no fried sev hiding in the arithmetic.",
    ingredients: ["Natural Greek yogurt · 270 g", "Cooked chickpeas · 100 g", "Cucumber · 50 g", "Tomato · 50 g", "Onion · 50 g", "Chia seeds · 10 g", "Chaat masala, mint, lemon"],
    nutritionBasis: [{ foodId: "epigamia-natural-greek", amount: 270 }, { foodId: "chickpeas-cooked", amount: 100 }, { foodId: "cucumber", amount: 50 }, { foodId: "tomato", amount: 50 }, { foodId: "onion", amount: 50 }, { foodId: "chia", amount: 10 }],
    method: ["Season yogurt with mint and chaat masala.", "Fold through chickpeas and chopped vegetables.", "Finish with chia, lemon and coriander."],
    sourceNote: "Calculated from product-label yogurt and USDA reference ingredients; recheck the exact yogurt pack before production use.",
  },
];

const NUMERIC_TAGS = ["High protein", "Low fat", "High fibre"] as const;

/**
 * The three numeric badges are derived, never typed by hand, so a badge can never
 * disagree with the number printed beside it after an ingredient changes.
 */
export function numericTags(nutrition: { protein: number; fat: number; fiber: number }) {
  return [
    ...(nutrition.protein >= 25 ? ["High protein"] : []),
    ...(nutrition.fat <= 10 ? ["Low fat"] : []),
    ...(nutrition.fiber >= 8 ? ["High fibre"] : []),
  ];
}

export const meals: Meal[] = mealSeeds.map((seed) => {
  const nutrition = calculateMealNutrition(seed.nutritionBasis);
  return { ...seed, ...nutrition, tags: [...numericTags(nutrition), ...seed.tags.filter((tag) => !NUMERIC_TAGS.includes(tag as typeof NUMERIC_TAGS[number]))] };
});
