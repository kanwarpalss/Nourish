import assert from "node:assert/strict";
import test from "node:test";
import { exactCardIqMatches, isCardIqFoodImport, isFoodLike, makeCardIqFoodImport, matchCardIqFood, referenceCardIqMatches, sanitizeCardIqFoodImport } from "../app/cardiq-food";

test("cardIQ food import keeps real grocery products and excludes obvious non-food purchases", () => {
  const snapshot = makeCardIqFoodImport([
    { source: "amazon", merchant_name: "Amazon", order_at: "2026-07-20T10:00:00Z", items: [{ name: "Nandini Good Life Toned Milk, 1L,Liquid", qty: 2 }, { name: "Pampers baby diapers", qty: 1 }] },
    { source: "generic", merchant_name: "Instamart", order_at: "2026-07-21T10:00:00Z", items: [{ name: "Carrot", qty: "3" }, { name: "Himalaya protein shampoo", qty: 1 }] },
  ], "2026-08-09T12:00:00Z", "2025-08-09");

  assert.equal(snapshot.orderCount, 2);
  assert.deepEqual(snapshot.items.map((item) => item.name), ["Carrot", "Nandini Good Life Toned Milk, 1L,Liquid"]);
  // A missing pack size is a certain identity match now (one record per formulation, pack
  // size is a logging shortcut) — but a DIFFERENT stated fat grade must still refuse, since
  // Full Cream / Skimmed are different formulations with different panels. See line ~104.
  assert.deepEqual(matchCardIqFood("Nandini GoodLife Toned Milk"), { matchedFoodId: "nandini-goodlife-toned", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Nandini Good Life Toned Milk, 1L,Liquid"), { matchedFoodId: "nandini-goodlife-toned", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Fresh Carrot 500g"), {}, "reference rules still require the recorded raw-item title, not a nearby free-text variant");
  assert.equal(isFoodLike("Pampers baby diapers", "Amazon"), false);
  assert.equal(isFoodLike("Fresh Bottle Gourd", "Amazon"), true);
  assert.equal(isFoodLike("दूध", "BigBasket"), true);
  // "garbage bag" (singular) never caught a title actually printed as "...Bags...", so these
  // reached the nutrition-research list as if they were food. Household items on Instamart
  // and BigBasket skip the foodTerms allowlist entirely, so only nonFoodTerms protects them.
  for (const name of [
    "Ezee Garbage Bags Medium",
    "Ezee Biodegradable Extra Large Garbage Bags Green",
    "Scotch Brite Chakra Stainless Steel Scrubber (Silver)",
    "Scotch Brite Super Hygienic Heavy Duty Scrub Dots Scrub Pad (Reusable)",
    "Rantac Rantac Syrup Mint 100 ml Oral Solution",
    "Vicks Medicated Throat Lozenges 16 pcs",
  ]) {
    assert.equal(isFoodLike(name, "Instamart"), false, name);
    assert.equal(isFoodLike(name, "BigBasket"), false, name);
  }
});

test("product matching refuses flavour words and stale matches that point at a different food", () => {
  for (const name of [
    // Note: this used to be an example of a flavour word withholding a match, back when
    // only the Unsweetened panel was confirmed. Barista now has its own retailer panel
    // (see tests/prototype-logic.test.ts), so it is deliberately not in this list any more.
    "Chicco Toothpaste Apple-Banana Flavour",
    "Unibic Snappers Cream Onion",
    "Aveeno Baby Moisture Cream with oat extract",
    "Benadryl Cough Formula Syrup",
    "Slurrp Farm Banana Oat Cookies",
  ]) assert.deepEqual(matchCardIqFood(name), {}, name);

  const sanitized = sanitizeCardIqFoodImport({
    schemaVersion: 1,
    generatedAt: "2026-08-09T12:00:00Z",
    windowStart: "2025-08-09",
    orderCount: 1,
    items: [
      // A stale matchedFoodId baked into an old snapshot is always discarded and
      // recomputed fresh, in both directions: a wrong prior match ("oats") is corrected
      // to the real, now-researched product, and a wrong prior match on something that
      // still has no evidence ("banana") is correctly wiped rather than trusted.
      { name: "So Good Oat Barista Edition Beverage 200ml", store: "Amazon", orderCount: 1, units: 1, lastOrdered: "2026-07-20", matchedFoodId: "oats", matchKind: "Reference ingredient" },
      { name: "Chicco Toothpaste Apple-Banana Flavour", store: "Amazon", orderCount: 1, units: 1, lastOrdered: "2026-07-20", matchedFoodId: "banana", matchKind: "Reference ingredient" },
      { name: "Fresh Banana Yelakki, 500 g", store: "Amazon", orderCount: 1, units: 1, lastOrdered: "2026-07-20" },
    ],
  });
  assert.deepEqual(sanitized.items, [
    { name: "So Good Oat Barista Edition Beverage 200ml", store: "Amazon", orderCount: 1, units: 1, lastOrdered: "2026-07-20", matchedFoodId: "so-good-oat-barista", matchKind: "Exact product" },
    { name: "Fresh Banana Yelakki, 500 g", store: "Amazon", orderCount: 1, units: 1, lastOrdered: "2026-07-20" },
  ]);
});

test("only exact researched products receive packaged-food macros", () => {
  assert.deepEqual(matchCardIqFood("Amul Lactose Free Milk, 250 Ml"), { matchedFoodId: "amul-lactose-free", matchKind: "Exact product" });
  // A bare title and a confirmed alternate quantity identify the same formulation: pack
  // size controls the logged amount, not the nutrition identity.
  assert.deepEqual(matchCardIqFood("Amul Lactose Free Milk"), { matchedFoodId: "amul-lactose-free", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Amul Slim 'N' Trim Skimmed Milk, 1 L"), { matchedFoodId: "amul-slim-n-trim", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Nandini Paneer, 500 g"), {});
  assert.deepEqual(matchCardIqFood("Amul Diced Cheese Blend Mozzeralla Cheddar"), { matchedFoodId: "amul-diced-cheese-blend", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Coca-Cola, 750ml"), { matchedFoodId: "coca-cola-original", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Coca-Cola Zero Sugar, No Calories Soft Drink PET Bottle, 750ml"), {}, "a title nobody has recorded still matches nothing");
  // Every recorded Zero Sugar title lands on the single Zero Sugar record. The pack differs,
  // the panel does not, so pack size is no longer a reason to withhold a match.
  for (const title of [
    "Coca-Cola® ZeroTM Sugar, No Calories Soft Drink PET Bottle, 750ml",
    "Coke Zero Zero Cola Sugar, No Calories Soft Drink Pet Bottle, 250 Ml (Pack of 8)",
    "Coca-Cola Zero Sugar PET - Cola Sparkling Soft Drink",
    "Coke Zero Pet*8 Mp",
  ]) {
    assert.deepEqual(matchCardIqFood(title), { matchedFoodId: "coca-cola-zero", matchKind: "Exact product" }, title);
  }
  assert.deepEqual(matchCardIqFood("Coke Zero Zero Cola Sugar, No Calories Soft Drink Pet Bottle, 250 Ml"), {}, "an unrecorded title still matches nothing, however close it reads");
  // Sharing a pack size is not sharing a formulation: Diet Coke keeps its own record.
  assert.deepEqual(matchCardIqFood("Coca Cola Diet Coke Soft Drink 300 ml"), { matchedFoodId: "diet-coke", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Sprite Zero PET| Lemon-Lime Sparkling Soft Drink (Zero Sugar) | The Coca-Cola Company"), { matchedFoodId: "sprite-zero", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Fresh Onion Spring Fresh, 100g Pack"), { matchedFoodId: "spring-onion", matchKind: "Reference ingredient" });
  assert.deepEqual(matchCardIqFood("Raw Pressery Coconut Water 200ml"), matchCardIqFood("Raw Pressery Coconut Water 200 ml"));
  assert.deepEqual(matchCardIqFood("Amul Cheese Block 200g"), matchCardIqFood("Amul Cheese Block 200 g"));
});

test("every recorded merchant title remains matchable after retailer unit formatting is normalized", () => {
  for (const [matchedFoodId, title] of exactCardIqMatches) {
    assert.deepEqual(matchCardIqFood(title), { matchedFoodId, matchKind: "Exact product" }, title);
  }
});

test("newly researched purchase titles match only their complete name and variant", () => {
  const exact: Array<[string, string]> = [
    ["Sid's Farm High Protein Milk - No added Whey. Made from Tested Milk (No Antibiotics No Hormones No Preservatives),250 ml", "sids-farm-high-protein-milk"],
    ["Weikfield Custard Powder 100g Pack Vanilla Flavor 2 Minute Preparation Makes Smooth Creamy Custard Contains Quality Ingredients Best for Fruit Salads Puddings", "weikfield-custard-powder"],
    ["The Health Factory Zero Maida Protein Bread 250g Clean Label Not Brown", "health-factory-protein-bread"],
    ["So Good Plant Based Oat Beverage Unsweetened 200ml Lactose Free No Added Sugar No Preservatives Zero Cholesterol Dairy Free Source of Calcium Vitamins", "so-good-oat-unsweetened"],
    ["Milky Mist Greek Yogurt 7 g Protein 100% Natural Low Fat Probiotic Rich Creamy Delicious 100g", "milkymist-greek-yogurt"],
  ];
  for (const [title, matchedFoodId] of exact) {
    assert.deepEqual(matchCardIqFood(title), { matchedFoodId, matchKind: "Exact product" }, title);
  }

  for (const nearMiss of [
    "Sid's Farm High Protein Milk",
    "Sid's Farm High Protein Milk 1L",
    "Weikfield Custard Powder Strawberry 100g",
    "The Health Factory Zero Maida Protein Bread 350g Clean Label Not Brown",
    "So Good Plant Based Oat Beverage Barista 200ml",
    "Milky Mist Greek Yogurt 700g",
  ]) assert.deepEqual(matchCardIqFood(nearMiss), {}, nearMiss);
});

test("the first 50-row research batch links each proven panel, not a neighbouring formulation", () => {
  const exact: Array<[string, string]> = [
    ["Amul Slim 'N' Trim Skimmed Milk, 1 Litre", "amul-slim-n-trim"],
    ["Amul Taaza Homogenised Toned Milk 1 L Carton", "amul-taaza-toned"],
    ["Cosmix No-Nonsense Plant Protein | 24 Protein/Serve, 1Kg Pouch | Indonesian Cacao (Chocolate) | Plant Based Protein, Pea & Rice Isolate | Clean, Easy to Digest | All Essential Amino Acids", "cosmix-indonesian-cacao"],
    ["Country Delight 100% Pure and Fresh Cow Milk, 450 ml Pouch", "country-delight-cow-milk"],
    ["English Oven Sandwich Bread, 400 g", "english-oven-sandwich-bread"],
    ["Farmland Frozen Green Peas, Ready to Cook Frozen Vegetable, 1000g", "itc-farmland-frozen-green-peas"],
    ["Heritage Fresh Paneer - 200g", "heritage-fresh-paneer"],
    ["Milky Mist SKYR, 700gm", "milkymist-skyr"],
    ["Nandini Curd - 500g Pouch", "nandini-curd"],
    ["Nandini Pasteurised Toned Milk, 500ml Pack", "nandini-toned-milk"],
  ];
  for (const [title, matchedFoodId] of exact) {
    assert.deepEqual(matchCardIqFood(title), { matchedFoodId, matchKind: "Exact product" }, title);
  }

  for (const nearMiss of [
    "Amul Taaza Homogenised Toned Milk 500ml",
    "Cosmix No-Nonsense Plant Protein PRO Indonesian Cacao 1kg",
    "Country Delight High Protein Cow Milk 450ml",
    "English Oven Milk Bread 400g",
    "Farmland Frozen Sweet Corn 1000g",
    "Heritage Fresh Paneer 500g",
    "Milky Mist Greek Yoghurt 700g",
    "Nandini Homogenised Toned Milk 500ml",
  ]) assert.deepEqual(matchCardIqFood(nearMiss), {}, nearMiss);
});

test("merchant panels unlock exact products even when the purchase and panel state different pack quantities", () => {
  const exact: Array<[string, string]> = [
    ["Catch Dal Makhani Masala, 100g", "catch-dal-makhani-masala"],
    ["Only Earth Cold Coffee Oats Shake|Plant-based | Lactose-free | No Added Preservatives, Colors | Cholesterol-free | Guilt-free | With Calcium, Vitamin D, B1, B2 and B12 | 165ML", "only-earth-oats-shake-cold-coffee"],
    ["Organic Tattva, Organic Kala (Black) Chana, 500g | Unpolished and Gluten Free", "organic-tattva-kala-chana"],
    ["Parry's White Label Sugar, 1kg", "parrys-white-label-sugar"],
    ["Sid's Farm Skim Milk,500ml", "sids-farm-skim-milk"],
    ["Sid's Farm High Protein Milk - No added Whey. Made from Tested Milk (No Antibiotics No Hormones No Preservatives)", "sids-farm-high-protein-milk"],
    ["Protein Chef 5 Super Foods Protein Multigrain Bread (Brown Bread)", "protein-chef-5-super-foods-bread"],
    ["Safe Harvest Pesticide-Free Seedless Tamarind | Seedless Emli | Soft & Delicious - 500grams", "safe-harvest-seedless-tamarind"],
    ["Sid's Farm Tested Cow Milk (No Antibiotics No Hormones No Preservatives)", "sids-farm-cow-milk"],
    ["Sid's Farm Tested Cow Milk (No Antibiotics No Hormones No Preservatives),500 ml", "sids-farm-cow-milk"],
    ["Cadbury Dairy Milk Cricket Pack Chocolate Bar, 20.2 g", "cadbury-dairy-milk"],
    ["So Good Plant Based Oat Beverage Caramel Flavour 200 mL | Lactose Free | No Preservatives | Zero Cholesterol | Dairy Free| Source of Calcium & Vitamins", "so-good-oat-caramel"],
    ["The Health Factory Zero Maida 100% Whole Wheat Bread 350g | Clean Label, Not Brown", "health-factory-whole-wheat-bread"],
    ["UNIBIC SNAPPERS P C CREAM ONION 24 X 280 G", "unibic-snappers-cream-onion"],
    ["Soyarich - Tofu Premium - 200gm l Plant Based/Soya Paneer/Bean Curd/Vegan Paneer/Dairy Alternative/High Protein", "soyarich-tofu-premium"],
    ["Weikfield Corn Starch Powder 500 g | Gluten-Free Cornflour for Baking, Sauces, Gravies, and Puddings| Perfect Thickening| Makes Smooth, Lump-Free Paste", "weikfield-corn-starch"],
    ["Aashirvaad Roasted Vermicelli, Made From Wheat, No Maida 850 g", "aashirvaad-roasted-vermicelli"],
    ["Akshayakalpa Organic Cow Milk - Pasteurized 500 ml", "akshayakalpa-organic-cow-milk"],
    ["Nandini Goodlife Slim Skimmed Milk 500 ml", "nandini-goodlife-slim"],
    ["D'lecta Cheddar Cheese - Block 200 g", "dlecta-natural-cheddar"],
    ["Health on Plants Classic Tofu (Japanese-style tofu)", "health-on-plants-classic-tofu"],
    ["The Baker's Dozen Zero Maida Whole Wheat Bread, Zero Preservatives", "bakers-dozen-whole-wheat-bread"],
    ["The Baker's Dozen Zero Maida Garlic Bread, Zero Preservatives", "bakers-dozen-garlic-bread"],
    ["Veeba Salsa Dip", "veeba-salsa-dip"],
    ["Modern Whole Wheat Bread (No trans fat)", "modern-whole-wheat-bread"],
    ["Amul Pure Milk Cheese Cubes 200 g", "amul-processed-cheese-block"],
    ["Amul Cheese Cubes", "amul-processed-cheese-block"],
    ["D'lecta Feta Cheese 100 g", "dlecta-natural-feta"],
    ["Aashirvaad Organic Whole Wheat Atta", "aashirvaad-organic-whole-wheat-atta"],
    ["Fortune Thick Poha Source of Fibre and Protein", "fortune-thick-poha"],
    ["Nandini Curd", "nandini-curd"],
    ["Milky Mist Uht Cream", "milky-mist-uht-cream"],
    ["Nandini Toned Milk", "nandini-toned-milk"],
    ["Parry's White Label Sugar", "parrys-white-label-sugar"],
    ["Sids Farm Cow Milk 500 ml", "sids-farm-cow-milk"],
    ["The Health Factory Zero Maida Whole Wheat Bread 350 g", "health-factory-whole-wheat-bread"],
    ["Slurrp Farm No Maida No Refined Sugar Choco Ragi Cookies | Healthy Cookies Biscuit Made With Multigrains | 80g", "slurrp-farm-choco-ragi-cookies"],
    ["Sweet Karam Coffee Special Madras Mixture - 200grams | No Palm Oil or Preservatives | Authentic South Indian Namkeen Snack | Crispy & Fresh Homemade Taste | Perfect Tea-Time Savory", "sweet-karam-special-madras-mixture"],
    ["Britannia Good Day Cashew Cookies", "britannia-good-day-cashew"],
    ["Ching's Secret Original Sriracha Hot Chilli Sauce", "chings-original-sriracha"],
    ["Itc Master Chef Cheesy Corn Triangles", "itc-master-chef-cheesy-corn-triangles"],
    ["The Baker's Dozen Chilli Garlic Breadsticks Zero Maida, Zero Palm Oil", "bakers-dozen-chilli-garlic-breadsticks"],
    ["Mtr Roasted Vermicelli", "mtr-roasted-vermicelli"],
    ["Britannia Laughing Cow Cheese Slices", "britannia-laughing-cow-cheese-slices"],
    ["Chheda's Bhel Mix", "chhedas-bhel-mix"],
    ["Eat Better Co - Coffee Almond Laddoo - No Added Sugar - Dry Fruit Laddoo - Healthy Snacks", "eat-better-co-coffee-almond-laddoo"],
    ["MAGGI 2-Minute Instant Noodles, Favourite Masala Taste, Masala Noodles With Goodness Of Iron, Made With Choicest Quality Spices, 840/900g Pouch (Pack of 12, 70/75g each) (weight may vary)", "maggi-masala-noodles"],
  ];
  for (const [title, matchedFoodId] of exact) {
    assert.deepEqual(matchCardIqFood(title), { matchedFoodId, matchKind: "Exact product" }, title);
  }

  for (const nearMiss of [
    "Catch Rajma Masala 100g",
    "Only Earth Oats Shake Chocolate 165ml",
    "Organic Tattva Moong Dal 500g",
    "Organic Tattva Kabuli Chana 500g",
    "Parry's Gold Brown Sugar 500g",
    "Sid's Farm Toned Milk 500ml",
    "So Good Plant Based Oat Beverage Unsweetened 200ml",
    "The Health Factory Zero Maida Milk Bread 350g",
    "Unibic Snappers Potato Crackers Cheese 75g",
    "Soyarich Tofu Mint & Chilli 200g",
    "Weikfield Custard Powder Vanilla 500g",
    "Aashirvaad Millet Vermicelli 850g",
    "Akshayakalpa Organic Cow Milk UHT 500ml",
    "Nandini Goodlife Toned Milk 500ml",
    "D'lecta Processed Cheese Block 200g",
    "Health on Plants Smoked Tofu 200g",
    "The Baker's Dozen Zero Maida Multigrain Bread 375g",
    "The Baker's Dozen Zero Maida Chilli Garlic Breadsticks 80g",
    "Veeba Cheese & Jalapeno Dip 300g",
    "Modern Multigrain Bread 400g",
    "Amul Spicy Garlic Cheese Cubes 200g",
    "D'lecta Feta In Brine 200g",
    "Aashirvaad Shudh Chakki Atta 5kg",
    "Fortune Indori Poha 500g",
    "Nandini Probiotic Curd 500g",
    "Milky Mist Dairy Cream 200ml",
    "Britannia Laughing Cow Cheddar Cheese Slices 180g",
    "Chheda's Diet Bhel Mix 170g",
    "Eat Better Co Chocolate Almond Laddoo 70g",
    "Slurrp Farm Banana Oat Cookies 80g",
    "Sweet Karam Coffee Andhra Spicy Murukku 95g",
    "Sweet Karam Coffee Kai Murukku 150g",
    "Britannia Good Day Pista Badam Cookies",
    "Ching's Secret Green Chilli Sauce",
    "ITC Master Chef Veggie Fingers",
    "The Baker's Dozen Zero Maida Garlic Bread",
    "MTR Seviyan Vermicelli",
    "Protein Chef Double Protein Bread 270g",
    "Safe Harvest Seedless Tamarind Paste 500g",
    "MAGGI Double Masala Noodles 95g",
  ]) assert.deepEqual(matchCardIqFood(nearMiss), {}, nearMiss);
});

test("the eighth research batch links only exact single-product titles", () => {
  const exact: Array<[string, string]> = [
    ["Nandini Shubham Milk 500 ml", "nandini-shubham-milk"],
    ["Theobroma Whole Wheat Bread 250 g", "theobroma-whole-wheat-bread"],
    ["Millets & More Ragi Kurmura 200 g", "millets-more-ragi-kurmura"],
    ["Toyo Kombucha Non-Alcoholic Exotic Peach Fermented Tea 330 ml", "toyo-kombucha-exotic-peach"],
    ["Fortune Sona Masoori Supreme Rice", "fortune-sonamasoori-supreme-rice"],
    ["D'lecta Dairy Cream", "dlecta-dairy-cream"],
    ["NOICE 5 Seed Multigrain Bread (Zero Maida)", "noice-5-seed-multigrain-bread"],
    ["DRIX Prebiotic Soda - Better Cola", "drix-better-cola"],
  ];
  for (const [title, matchedFoodId] of exact) {
    assert.deepEqual(matchCardIqFood(title), { matchedFoodId, matchKind: "Exact product" }, title);
  }

  for (const nearMiss of [
    "Nandini Shubham Gold Milk 500 ml",
    "Theobroma Multigrain Bread 250 g",
    "Millets & More Jowar Kurmura 200 g",
    "Toyo Kombucha Ginger Lemon Fermented Tea 330 ml",
    "Fortune Sona Masoori Regular Rice",
    "D'lecta Whipping Cream",
    "NOICE 5 Seed Multigrain Bread with Chocolate Chips",
    "DRIX Prebiotic Soda - Peaches & Cream",
  ]) assert.deepEqual(matchCardIqFood(nearMiss), {}, nearMiss);
});

test("the ninth research batch adds at least thirty exact product-level titles", () => {
  const exact: Array<[string, string]> = [
    ["24 Mantra Organic Raw Peanut, 500g", "24-mantra-organic-raw-peanut"],
    ["MTR Chilli Powder | Quality Red Chilli Powder | For all your Indian Meals | 250 Grams", "mtr-chilli-powder"],
    ["Tata Sampann 100% Chana Dal Fine Besan, Gram Flour, 500g", "tata-sampann-fine-besan"],
    ["Tata Sampann Unpolished Moong Dal (Split), 500gm", "tata-sampann-moong-dal"],
    ["Tata Sampann Unpolished Moong Dal 500 g", "tata-sampann-moong-dal"],
    ["TATA Sampann Unpolished Moong Dal", "tata-sampann-moong-dal"],
    ["Right Shift High Protein Roasted Mix, Navrattan, No Palm Oil, 20g Protein, Not Fried, 6g Fibre, 50% Less Sat Fat, No Added Flavours, Artificial Flavours or Trans Fat, 250g", "right-shift-navrattan"],
    ["Britannia Bread - Breakfast slice 450 g", "britannia-breakfast-slice-bread"],
    ["Brik Oven Artisanal Sourdough Bread (Freshly Baked)", "brik-oven-sourdough-bread"],
    ["Catch Jeera Powder", "catch-jeera-powder"],
    ["Catch Jeera Whole", "catch-jeera-whole"],
    ["Supreme Harvest Rice Flour", "supreme-harvest-rice-flour"],
    ["Amul Diced Cheese Blend Mozzeralla Cheddar", "amul-diced-cheese-blend"],
    ["organic tattva Whole Wheat Flour Chakki Atta", "organic-tattva-whole-wheat-flour"],
    ["Sids Farm Cow Curd 400 g", "sids-farm-cow-curd"],
    ["Sid's Farm Pure Cow Curd", "sids-farm-cow-curd"],
    ["Sid's Farm Tested Toned Milk (No Antibiotics, No Hormones, No Preservatives)", "sids-farm-toned-milk"],
    ["SMOOR Bakeshop Pav Buns", "smoor-bakeshop-pav-buns"],
    ["NOICE French Sourdough Bread (Freshly made) (Sliced Small Size Loaf)", "noice-french-sourdough-bread"],
    ["Peping Lemon Breeze | Prebiotic Digestive Drink", "peping-lemon-breeze"],
    ["Peping Watermelon Zing | Prebiotic Digestive Drink", "peping-watermelon-zing"],
    ["Powerade Fruit Punch Sports Drink 500 ml", "powerade-fruit-punch"],
    ["Toyo Kombucha Non-Alcoholic Ginger Lemon Fermented Tea 330 ml", "toyo-kombucha-ginger-lemon"],
    ["MAGGI 2-Minute Instant Noodles, Made With Quality Spices", "maggi-masala-noodles"],
    ["Tata Sampann Chhole Masala", "tata-sampann-chhole-masala"],
    ["Organic Tattva Moong Dal 500 gm | Organic Green Sabut Moong Dal | Protein Rich & Naturally Grown Green Gram Whole", "organic-tattva-moong-whole"],
    ["Milky Mist Greek Yoghurt", "milkymist-greek-yogurt"],
    ["Milky Mist Skyr High Protein Plain Yogurt - Probiotic 225 g", "milkymist-skyr"],
    ["HERSHEY'S syrup", "hersheys-chocolate-syrup"],
    ["Nandus Chicken Breast Boneless", "nandus-chicken-breast-boneless"],
  ];
  assert.equal(exact.length, 30);
  for (const [title, matchedFoodId] of exact) {
    assert.deepEqual(matchCardIqFood(title), { matchedFoodId, matchKind: "Exact product" }, title);
  }

  for (const nearMiss of [
    "MTR Coriander Powder 250 Grams",
    "Tata Sampann Green Moong Dal Chilka 500 g",
    "Right Shift High Protein Roasted Mix Kerala",
    "Britannia Brown Bread 450 g",
    "Catch Garam Masala",
    "Peping Lemon Breeze Watermelon",
    "Toyo Kombucha Exotic Peach 330 ml",
    "MAGGI Double Masala Noodles",
    "HERSHEY'S Strawberry Syrup",
  ]) assert.deepEqual(matchCardIqFood(nearMiss), {}, nearMiss);
});

test("reference-tier raw titles resolve only to their explicitly identified ingredient form", () => {
  assert.equal(referenceCardIqMatches.length, 83);
  const exactTitles = new Set(exactCardIqMatches.map(([, title]) => title));
  for (const [foodId, title] of referenceCardIqMatches) {
    assert.equal(exactTitles.has(title), false, `${title}: exact and reference rules must stay separate`);
    assert.deepEqual(matchCardIqFood(title), { matchedFoodId: foodId, matchKind: "Reference ingredient" }, title);
  }
  assert.deepEqual(matchCardIqFood("Nandus Chicken Liver"), { matchedFoodId: "chicken-liver-raw", matchKind: "Reference ingredient" });
  assert.deepEqual(matchCardIqFood("Fresho Chicken Curry Cut With Skin 450 g"), {}, "variable bone-in cuts stay unresolved");
  assert.deepEqual(matchCardIqFood("Slurrp Farm Banana Oat and Choco Ragi Cookies"), {}, "a combo flavour pack cannot borrow either single-cookie panel");
});

test("unproven skin and lettuce cultivar never acquire a Reference panel", () => {
  assert.deepEqual(matchCardIqFood("Fresho Chicken Leg Boneless 450 g"), {}, "boneless does not establish skinless");
  assert.deepEqual(matchCardIqFood("nectr Romaine Lettuce Chemical Free"), {}, "generic lettuce is not a proven romaine composition");
  assert.deepEqual(matchCardIqFood("Romaine Lettuce"), {});
  assert.deepEqual(matchCardIqFood("Fresho Chicken Thigh Boneless Without Skin 250 g"), {
    matchedFoodId: "chicken-thigh-boneless-raw", matchKind: "Reference ingredient",
  }, "the explicitly skinless, boneless cut stays usable");
});

test("the next label continuation links only products with a usable panel", () => {
  assert.deepEqual(matchCardIqFood("Tata Sampann Unpolished Moong Dal Chilka, 500 g"), { matchedFoodId: "tata-sampann-moong-chilka", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("NUTRI HATCH WHITE EGGS PACK OF 30"), {}, "the unresolved energy/basis panel is quarantined");
  assert.deepEqual(matchCardIqFood("Zoff Green Cardamon Whole 25 g"), { matchedFoodId: "zoff-green-cardamom", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Theobroma cheese crackers (No Preservatives , No Palm Oil)"), { matchedFoodId: "theobroma-cheese-crackers", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("NOICE Jeera Coriander Kulcha (Freshly made)"), { matchedFoodId: "noice-jeera-coriander-kulcha", matchKind: "Exact product" });
  assert.deepEqual(matchCardIqFood("Tata Sampann Unpolished Green Moong Dal Whole 500 g"), {});
  assert.deepEqual(matchCardIqFood("Fresh White Eggs 30 Piece"), { matchedFoodId: "whole-egg", matchKind: "Reference ingredient" });
  assert.deepEqual(matchCardIqFood("Supreme Harvest Green Cardamom Whole 25 g"), {}, "a different brand must not borrow Zoff's panel");
});

test("collision words cannot override the exact variant or raw-food form", () => {
  assert.deepEqual(matchCardIqFood("Coca-Cola 750ml Zero Sugar Soft Drink"), {});
  assert.deepEqual(matchCardIqFood("Coca-Cola 750ml Diet Soft Drink"), {}, "the researched Diet Coke entry is specifically 300 ml");
  assert.deepEqual(matchCardIqFood("Nandini GoodLife Full Cream Milk"), {});
  assert.deepEqual(matchCardIqFood("Nandini GoodLife Skimmed Milk"), {});
  assert.deepEqual(matchCardIqFood("Nandini GoodLifeish Milk"), {});
  assert.deepEqual(matchCardIqFood("MyNandini GoodLife Milk"), {});
  for (const name of ["Fresh Tomato Ketchup", "Organic Yellow Pumpkin Seeds", "Fresh Onion Powder", "Bottle Gourd Hair Oil"]) {
    assert.deepEqual(matchCardIqFood(name), {}, name);
  }
  for (const name of ["Amul Lactose Free Milk Chocolate Bar", "Britannia Laughing Cow Cheese Slices Crackers", "Coca-Cola 750ml Bottle Opener"]) {
    assert.deepEqual(matchCardIqFood(name), {}, name);
  }
  for (const name of [
    "Amul Lactose Free Milk 1L with 250ml free",
    "Nandini Paneer 500g plus 200g free",
    "Combo Nandini Paneer 200g and Amul Cheese Block 200g",
    "Nandini GoodLife Toned Milk 1L and 500ml combo",
    "Raw Pressery Coconut Water Mango 200ml",
    "Nandini Paneer Masala 200g",
    "Coca Cola Zero Sugar 750ml pack of 8",
  ]) assert.deepEqual(matchCardIqFood(name), {}, name);
  for (const name of ["Fresh Carrot Face Wash", "Banana Conditioner", "Tomato Facial Scrub"]) {
    assert.equal(isFoodLike(name, "Amazon"), false, name);
  }
});

test("the snapshot guard rejects malformed item records before sanitizing", () => {
  const base = { schemaVersion: 1, generatedAt: "2026-08-09", windowStart: "2025-08-09", orderCount: 1 };
  assert.equal(isCardIqFoodImport({ ...base, items: [null] }), false);
  assert.equal(isCardIqFoodImport({ ...base, items: [{ name: "Milk", store: "Pharmacy" }] }), false);
  assert.equal(isCardIqFoodImport({ ...base, generatedAt: "", items: [] }), false);
  assert.equal(isCardIqFoodImport({ ...base, orderCount: Number.NaN, items: [] }), false);
});

test("cardIQ import groups repeat purchases and preserves the latest order date", () => {
  const snapshot = makeCardIqFoodImport([
    { source: "amazon", merchant_name: "Amazon", order_at: "2026-06-01T10:00:00Z", items: [{ name: "Fresh Carrot 500g", qty: 1 }] },
    { source: "amazon", merchant_name: "Amazon", order_at: "2026-07-01T10:00:00Z", items: [{ name: "Fresh Carrot 500g", qty: 2 }] },
  ], "2026-08-09T12:00:00Z", "2025-08-09");
  assert.deepEqual(snapshot.items[0], { name: "Fresh Carrot 500g", store: "Amazon", orderCount: 2, units: 3, lastOrdered: "2026-07-01" });
});

test("cardIQ import respects its dates, combines duplicate lines, and caps numeric overflow", () => {
  const snapshot = makeCardIqFoodImport([
    { source: "amazon", merchant_name: "Amazon", order_at: "2025-08-08T23:59:59Z", items: [{ name: "Fresh Carrot 500g", qty: 10 }] },
    { source: "amazon", merchant_name: "Amazon", order_at: "2026-07-01T10:00:00Z", items: [{ name: "Fresh Carrot 500g", qty: Number.MAX_VALUE }, { name: "Fresh Carrot 500g", qty: Number.MAX_VALUE }] },
    { source: "amazon", merchant_name: "Amazon", order_at: "2026-08-09T12:00:01Z", items: [{ name: "Fresh Carrot 500g", qty: 10 }] },
  ], "2026-08-09T12:00:00Z", "2025-08-09");
  assert.equal(snapshot.orderCount, 1);
  assert.equal(snapshot.items[0].orderCount, 1);
  assert.equal(snapshot.items[0].units, Number.MAX_SAFE_INTEGER);
});
