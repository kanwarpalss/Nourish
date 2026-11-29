export type CardIqOrderItem = { name?: unknown; qty?: unknown };

export type CardIqOrder = {
  source: string;
  merchant_name: string | null;
  order_at: string;
  items: CardIqOrderItem[];
};

export type CardIqFoodItem = {
  name: string;
  store: "Amazon" | "BigBasket" | "Instamart";
  orderCount: number;
  units: number;
  lastOrdered: string;
  matchedFoodId?: string;
  matchKind?: "Exact product" | "Reference ingredient";
};

export type CardIqFoodImport = {
  schemaVersion: 1;
  generatedAt: string;
  windowStart: string;
  orderCount: number;
  items: CardIqFoodItem[];
};

/**
 * Retailer-title matches are intentionally exact after punctuation and spacing
 * normalization. Product families, flavours and nearby pack sizes must remain
 * unmatched until their own panel has been checked.
 */
export const exactCardIqMatches: ReadonlyArray<readonly [string, string]> = [
  ["amul-lactose-free", "amul lactose free milk 250ml"],
  // A pack size in the retailer title is no longer required to match: the catalogue now
  // stores one record per formulation, so an unsized title is still a certain identity
  // match as long as the brand and product are unambiguous — see NUTRITION_SOURCES.md
  // "One product is one record". These three are the same milk/cheese sold without a
  // printed size on the purchase line.
  ["amul-lactose-free", "amul lactose free milk"],
  ["amul-processed-cheese-block", "amul processed cheese block"],
  ["nandini-goodlife-toned", "nandini goodlife toned milk"],
  ["milkymist-greek-yoghurt-700g", "milkymist greek yogurt plain 700 gm"],
  ["milkymist-uht-lactose-free-milk", "milky mist uht lactose free tonned milk"],
  ["parle-g-glucose", "parle parle g original glucose biscuits"],
  ["parle-g-glucose", "parle g glucose"],
  ["parle-g-glucose", "parle original gluco biscuits 800g"],
  ["pepsi-zero-sugar", "pepsi zero sugar soft drink 300ml"],
  ["pepsi-zero-sugar", "pepsi zero sugar soft drink 400ml cola"],
  ["so-good-oat-barista", "so good oat barista edition beverage 200ml"],
  ["so-good-oat-barista", "so good plant based oat barista edition beverage 1l no preservatives zero cholesterol dairy free rich creamy frothy for that perfect cup of coffee tea smoothies"],
  // These six already carried a real researched panel but stayed unmatched under the old
  // per-pack rule because the purchase title never stated a size. Each title fully names
  // brand + product + flavour, so identity is certain even without a pack size.
  ["lays-potato-chips", "lay s india s magic masala crunchy potato chips"],
  ["kurkure-masala-munch", "kurkure namkeen masala munch crunchy snacks"],
  ["cadbury-nutties", "cadbury nutties chocolate"],
  ["act2-popcorn-sour-cream-cheese", "act ii ready to eat popcorn sour cream cheese flavour on the go snacks"],
  // Slurrp Farm: only the pure Banana Oat 80g title is matched. The combo pack (Banana Oat
  // AND Choco Ragi together) and the standalone Choco Ragi title stay unmatched — different
  // flavour, different panel, not yet checked.
  ["slurrp-farm-cookies", "slurrp farm no maida no refined sugar banana oat cookies healthy cookies biscuit made with multigrains 80g"],
  ["getaway-choc-brownie-fudge-icecream", "get a way chocolate brownie fudge ice cream tub"],
  ["health-factory-pizza-base", "the health factory zero maida pizza base"],
  ["tang-orange-drink-mix", "tang instant drink mix orange"],
  ["cadbury-dairy-milk", "cadbury dairy milk chocolate bar cricket pack"],
  ["rawpop-citrus-burst", "raw pop citrus burst prebiotic soda low calorie no added sugar no artificial sweetners"],
  ["rawpop-ginger-ale", "raw pop ginger ale prebiotic soda low calorie low sugar no artificial sweetners"],
  ["noice-whole-wheat-bread", "noice whole wheat bread zero maida"],
  ["coca-cola-original", "coca cola 750ml"],
  ["nandini-paneer", "nandini paneer 200g pack"],
  // Every Coca-Cola Zero Sugar title lands on the one Zero Sugar record. The pack differs;
  // the liquid does not, so pack size is no longer a reason to leave a purchase unmatched.
  // Zero Sugar / Diet / Original remain separate ids because their panels genuinely differ.
  ["coca-cola-zero", "coca cola zerotm sugar no calories soft drink pet bottle 750ml"],
  ["coca-cola-zero", "coke zero zero cola sugar no calories soft drink pet bottle 250ml pack of 8"],
  ["coca-cola-zero", "coca cola zero sugar pet cola sparkling soft drink"],
  ["coca-cola-zero", "coke zero pet 8 mp"],
  ["diet-coke", "coca cola diet coke soft drink 300ml"],
  ["amul-processed-cheese-block", "amul cheese block 200g"],
  ["raw-pressery-coconut-water", "raw pressery coconut water 200ml"],
  ["yogabar-protein-shake-cold-coffee", "yogabar protein shake with 26g protein no added sugar pack of 1 250ml cold coffe"],
  ["epigamia-turbo-cookies-cream", "epigamia turbo 25g protein milkshake cookies cream 250ml"],
  ["akshayakalpa-amrutha-a2", "akshayakalpa organic amrutha a2 farm fresh organic cow milk 500ml"],
  ["nandini-goodlife-toned", "nandini good life toned milk 1l liquid"],
  ["kinley-soda", "kinley strong soda original 750ml"],
  ["diet-coke", "coca cola diet soft drink 300ml cola"],
  ["sids-farm-high-protein-milk", "sid s farm high protein milk no added whey made from tested milk no antibiotics no hormones no preservatives 250ml"],
  ["weikfield-custard-powder", "weikfield custard powder 100g pack vanilla flavor 2 minute preparation makes smooth creamy custard contains quality ingredients best for fruit salads puddings"],
  ["health-factory-protein-bread", "the health factory zero maida protein bread 250g clean label not brown"],
  ["so-good-oat-unsweetened", "so good plant based oat beverage unsweetened 200ml lactose free no added sugar no preservatives zero cholesterol dairy free source of calcium vitamins"],
  ["milkymist-greek-yogurt", "milky mist greek yogurt 7g protein 100 natural low fat probiotic rich creamy delicious 100g"],
  ["milkymist-greek-yogurt", "milky mist greek yogurt cup"],
  ["milkymist-greek-yogurt", "milkymist greek yogurt 225g"],
  ["noice-chocolate-chip-whey-protein-bar", "noice chocolate chip whey protein bar 10g protein 140 calories date sweetened"],
  ["noice-chocolate-fudge-whey-protein-bar", "noice chocolate fudge whey protein bar 10g protein zero added sugar 146 calories"],
  ["peping-strawberry-cream-prebiotic-fizz", "peping strawberry cream prebiotic fizz"],
  ["noice-greek-yogurt", "noice greek yogurt 6 6g protein per pack no preservatives"],
  ["noice-high-protein-paneer", "noice high protein paneer 50g protein per pack"],
  ["cosmix-nnpp-pro-kerala-vanilla-bean", "cosmix no nonsense pro plant protein kerala vanilla bean 26g protein"],
];

const nonFoodTerms = [
  "diaper", "shampoo", "detergent", "toilet paper", "tissue", "garbage bag", "gift card", "fastag", "mobile bill",
  "book", "towel", "hanger", "glass", "pitcher", "spray", "handwash", "cleaning", "kitchen cloth", "mosquito",
  "car", "charger", "toothpaste", "lice comb", "antiseptic", "toilet cleaner", "floor cleaner", "agarbatti", "muslin cloth",
  "dishwash", "body wash", "body washes", "shower gel", "healing balm", "skin protectant", "moisture cream", "cough formula", "cough syrup",
  "infant formula", "psychological thriller", "face wash", "conditioner", "facial scrub",
  // "garbage bag" alone never matched the plural "garbage bags" — containsWholeTerm requires
  // the exact token, so every purchase actually titled "...Bags..." fell through the filter
  // and reached the research list as if it were food.
  "garbage bags", "scrubber", "scrub pad", "oral solution", "throat lozenges",
];
const foodTerms = ["milk", "yogurt", "yoghurt", "curd", "paneer", "cheese", "whey", "protein", "bread", "oat", "rice", "dal", "chana", "rajma", "besan", "peanut", "makhana", "fruit", "vegetable", "carrot", "potato", "gourd", "onion", "tomato", "capsicum", "spinach", "cucumber", "broccoli", "pumpkin", "banana", "avocado", "mango", "lemon", "egg", "sugar", "tea", "coffee", "cocoa", "cookie", "biscuit", "snack", "noodle", "popcorn", "soda", "cola", "kombucha", "juice", "drink", "beverage", "chilli", "coriander", "ginger", "tamarind", "oil", "ghee", "flour", "poha", "vermicelli", "lettuce", "sprout"];

function normalized(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function containsWholeTerm(value: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\ /g, "\\s+");
  return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(value);
}

function numberFromUnknown(value: unknown) {
  const result = typeof value === "number" ? value : Number(value);
  return Number.isFinite(result) && result > 0 ? Math.min(result, Number.MAX_SAFE_INTEGER) : 1;
}

function isDateValue(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 && Number.isFinite(Date.parse(value));
}

function isPositiveFinite(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function storeFor(order: CardIqOrder): CardIqFoodItem["store"] | null {
  const merchant = normalized(order.merchant_name ?? "");
  if (merchant.includes("instamart")) return "Instamart";
  if (order.source === "bigbasket" || merchant.includes("bigbasket") || merchant.includes("bbnow")) return "BigBasket";
  if (order.source === "amazon" || merchant.includes("amazon")) return "Amazon";
  return null;
}

export function isFoodLike(name: string, store: CardIqFoodItem["store"]) {
  const value = normalized(name);
  if (!value || nonFoodTerms.some((term) => containsWholeTerm(value, term))) return false;
  return store === "Instamart" || store === "BigBasket" || foodTerms.some((term) => value.includes(term));
}

export function matchCardIqFood(name: string): Pick<CardIqFoodItem, "matchedFoodId" | "matchKind"> {
  const value = normalized(name);
  const compactUnits = value.replace(/(\d+)\s+(g|ml|l)\b/g, "$1$2");
  const exactMatch = exactCardIqMatches.find(([, retailerTitle]) => compactUnits === retailerTitle);
  if (exactMatch) return { matchedFoodId: exactMatch[0], matchKind: "Exact product" };
  return {};
}

export function sanitizeCardIqFoodImport(snapshot: CardIqFoodImport): CardIqFoodImport {
  return {
    ...snapshot,
    items: snapshot.items
      .filter((item) => item && typeof item.name === "string" && isFoodLike(item.name, item.store))
      .map((item) => {
        const purchase = { ...item };
        delete purchase.matchedFoodId;
        delete purchase.matchKind;
        return { ...purchase, ...matchCardIqFood(item.name) };
      }),
  };
}

export function makeCardIqFoodImport(orders: CardIqOrder[], generatedAt: string, windowStart: string): CardIqFoodImport {
  const grouped = new Map<string, CardIqFoodItem>();
  let orderCount = 0;
  const rangeStart = Date.parse(`${windowStart}T00:00:00Z`);
  const rangeEnd = Date.parse(generatedAt);
  for (const order of orders) {
    const store = storeFor(order);
    const orderedAt = Date.parse(order.order_at);
    if (!store || !Array.isArray(order.items) || !Number.isFinite(orderedAt) || !Number.isFinite(rangeStart) || !Number.isFinite(rangeEnd) || orderedAt < rangeStart || orderedAt > rangeEnd) continue;
    orderCount += 1;
    const seenInOrder = new Set<string>();
    for (const item of order.items) {
      const name = typeof item.name === "string" ? item.name.trim() : "";
      if (!isFoodLike(name, store)) continue;
      const key = `${store}:${normalized(name)}`;
      const previous = grouped.get(key);
      const latest = previous ? (previous.lastOrdered > order.order_at ? previous.lastOrdered : order.order_at) : order.order_at;
      const firstLineInOrder = !seenInOrder.has(key);
      seenInOrder.add(key);
      grouped.set(key, {
        name,
        store,
        orderCount: (previous?.orderCount ?? 0) + (firstLineInOrder ? 1 : 0),
        units: Math.min(Number.MAX_SAFE_INTEGER, (previous?.units ?? 0) + numberFromUnknown(item.qty)),
        lastOrdered: latest.slice(0, 10),
        ...matchCardIqFood(name),
      });
    }
  }
  return {
    schemaVersion: 1,
    generatedAt,
    windowStart,
    orderCount,
    items: [...grouped.values()].sort((a, b) => b.lastOrdered.localeCompare(a.lastOrdered) || b.orderCount - a.orderCount || a.name.localeCompare(b.name)),
  };
}

export function isCardIqFoodImport(value: unknown): value is CardIqFoodImport {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<CardIqFoodImport>;
  return candidate.schemaVersion === 1
    && Array.isArray(candidate.items)
    && candidate.items.length <= 10_000
    && candidate.items.every((item) => item !== null
      && typeof item === "object"
      && typeof item.name === "string"
      && item.name.trim().length > 0
      && item.name.length <= 1_000
      && ["Amazon", "BigBasket", "Instamart"].includes(item.store)
      && isPositiveFinite(item.orderCount)
      && isPositiveFinite(item.units)
      && isDateValue(item.lastOrdered))
    && isPositiveFinite(candidate.orderCount)
    && isDateValue(candidate.generatedAt)
    && isDateValue(candidate.windowStart);
}

/** Backwards-compatible name used by the diary UI. */
export const refineCardIqImport = sanitizeCardIqFoodImport;
