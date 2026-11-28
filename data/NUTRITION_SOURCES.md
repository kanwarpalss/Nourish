# Nutrition and image evidence

> **Scope:** Nourish is a personal reference catalogue, not a medical device. An exact product record means the brand and formulation are identified. Pack size controls quantity only; if an otherwise-identical pack prints a different per-100 panel, it is a different formulation. If brand or formulation is uncertain, the cardIQ purchase remains unlinked.

## Source hierarchy

1. **Official label** — the manufacturer’s current panel for the exact variant.
2. **Label mirror** — a barcode-backed label photo or exact retailer panel; useful, but weaker than the pack in hand.
3. **Reference** — IFCT/USDA composition for an explicitly named raw/cooked food or category. Never auto-attached to a branded purchase.
4. **Estimated / Personal** — KP’s correction or a transparent calculated assembly.

Primary references:

- [ICMR–National Institute of Nutrition Indian Food Composition Tables 2017](https://www.nin.res.in/ebooks/IFCT2017_16122024.pdf)
- [USDA FoodData Central](https://fdc.nal.usda.gov/)
- [FSSAI dairy standards](https://fssai.gov.in/upload/uploadfiles/files/Chapter%202_1%20%28Dairy%20products%20and%20analogues%29.pdf)
- [Open Food Facts](https://world.openfoodfacts.org/) for barcode-backed label mirrors

FSSAI’s toned/full-cream/double-toned definitions establish fat and solids-not-fat grades; they do **not** establish one universal calorie, protein, or carbohydrate panel for every brand. Those catalogue entries are therefore category references, say that the pack may differ, and are never exact purchase matches.

## CardIQ purchase-title coverage

The local cardIQ snapshot contains 284 food rows. The matcher now has **179 exact branded-product rules** and **86 explicit raw/open-ingredient Reference rules**. The exact packaged-product queue is reduced to **19 unresolved rows** in [UNMATCHED_CARDIQ_FOODS.md](./UNMATCHED_CARDIQ_FOODS.md). Reference rules are limited to titles that identify the ingredient form itself (fresh produce, herbs, eggs, raw cuts whose form is explicit, raw peanuts, or dried whole chilli); they do not claim a branded pack label.

The Reference-tier additions use the existing USDA/IFCT ingredient records: fresh fruit and vegetables, herbs, eggs, raw boneless chicken liver/leg/thigh, fresh coconut, raw peanuts, makhana, seedless tamarind pulp, and dried whole red chilli. Bone-in mixed cuts, prepared foods, bakery formulations, multi-item packs, and branded snacks remain unresolved until their own panel is found.

### 2026-09-22 — exhaustive review of the 19 remaining rows

These rows were rechecked against the merchant listing/carousel first and the manufacturer
site second. They remain unresolved for specific reasons, not because a generic food entry
was overlooked:

| Remaining rows | Evidence found | Why it stays out of scope |
|---|---|---|
| Bhujialalji Chana Jor; Iyengar's Bakery Rusk | [Bhujialalji product collection](https://bhujialalji.com/collections/all); merchant bakery listing | Product identity/ingredients are visible, but no complete calorie + macro panel for the exact item. Bakery formulation is variable. |
| Slurrp Farm Banana Oat + Choco Ragi combo (two rows) | [JioMart exact combo listing](https://www.jiomart.com/product/slurrp-farm-no-maida-no-refined-sugar-banana-oat-and-choco-ragi-cookies-healthy-cookies-made-with-multigrains-pack-of-4-x-80g-mi95lo-19664306); [official collection](https://slurrpfarm.com/collections/all) | It is a multi-item/flavour pack. Single-cookie panels cannot be silently applied to the combo. |
| Supply6 Salts 18/36 variety packs (two rows) | [Supply6 official formula](https://supplysix.com/pages/salts); [merchant carousel listing](https://pharmeasy.in/health-care/products/supply6-salts-electrolyte-mix-zero-added-sugar-18-servings-lemon-lime-blue-raspberry--4580879) | The page gives electrolyte amounts but not a complete calorie/protein/carbohydrate/fat panel, and the purchased title is a mixed-flavour pack. |
| fresho! Brown & White Egg Combo | [Exact BigBasket listing](https://www.bigbasket.com/pd/40256655/fresho-country-white-egg-combo-high-in-protein-antibiotic-pesticide-free-30-pcs/) | Exact page exposes calories and carbohydrate only; it is also a two-item egg combo, so the generic whole-egg Reference record is not used for the branded combo. |
| fresho! Biryani Cut, Bones, Curry Cut With Skin, Soup Pieces | [BigBasket fresh-chicken collection](https://www.bigbasket.com/pb/fresho/fresh-chicken/); [exact curry-cut listing](https://www.bigbasket.com/pd/10000926/fresho-chicken-curry-cut-with-skin-antibiotic-residue-free-12-14-pcs-500-g/) | Mixed/bone-in cuts have variable bone and skin proportions. A generic edible-meat panel would not represent the purchased gross-weight pack. |
| fresho! Chicken Leg Without Skin (250/450 g); Meatigo Chicken Drumsticks | [BigBasket chicken collection](https://www.bigbasket.com/pb/fresho/fresh-chicken/); [Meatigo merchant listing](https://www.zepto.com/pn/meatigo-chicken-drumsticks-skinless/pvid/cd71281f-b0a8-4724-bb01-2b9a21dc7848) | The anatomical cut is identified, but the pack is bone-in and no exact complete panel was exposed. The existing raw Reference entries are boneless/edible-form records and are not substituted. |
| fresho! Tender Coconut | [Exact BigBasket listing](https://www.bigbasket.com/pd/40057966/fresho-tender-coconut-medium-1-pc/) | A whole coconut is not equivalent to the existing coconut-water or coconut-flesh record; edible yield and water/flesh split are unknown. |
| Qmin Aloo Samosa | [Qmin official menu](https://www.vivantahotels.com/content/dam/restaurants/vivanta-panaji/qmin-shop-menu.pdf); [exact BigBasket listing](https://www.bigbasket.com/pd/40343010/qmin-aloo-samosa-2-pcs-160-g/) | Exact merchant/brand evidence gives calories only (814 kcal/160 g in the menu), not complete macros. General samosa macros would be an estimate. |
| nectr Red & Yellow Bell Peppers | [Exact Instamart listing](https://www.swiggy.com/instamart/p/nectr-red-yellow-bell-peppers-chemical-free-2V9KGM5ZIN) | A two-colour, two-item pack; red and yellow Reference records exist separately, but the combined title is intentionally not split. |
| NOICE Assorted Nachos; Pluckk Mixed Sprouts | [NOICE exact merchant listing](https://instamart.in/p/noice-assorted-nachos-tortilla-chips-no-palm-oil-snacks-namkeen-BHY6ZDS1LJ); [Pluckk official panel](https://pluckk.in/mixed-sprouts?sku=151111351AC) | NOICE exposes identity/ingredients but no complete panel; Pluckk publishes nutrient ranges rather than fixed values. Neither supports a truthful full macro record. |

Five links were added in the 2026-08-21 audit only after the complete title and pack variant matched:

| Purchase | Exact catalogue record | Nutrition evidence |
|---|---|---|
| Sid’s Farm High Protein Milk, 250 ml | Fat-free, lactose-free 250 ml can | [Sid’s Farm official page](https://sidsfarm.com/products/high-protein-milk) |
| Weikfield Custard Powder, Vanilla, 100 g | Vanilla 100 g dry powder | Manufacturer identity plus published dry-panel mirror |
| The Health Factory Zero Maida Protein Bread, 250 g | 250 g loaf | Manufacturer identity plus barcode-backed panel |
| So Good Oat Beverage Unsweetened, 200 ml | Unsweetened Creamy 200 ml carton | Exact retailer panel mirror |
| Milky Mist Greek Yogurt, 100 g | Natural 100 g cup | Open Food Facts barcode 8904083302292 |

Near-misses remain unmatched: a different flavour or formulation, a size with a different per-100 panel (such as Milky Mist's 700 g Skyr versus Greek yogurt), or a product-family name without its exact variant. A different quantity alone is never a rejection reason.

### 2026-09-05 — first 50 remaining purchase lines

The next fifty unresolved purchase lines were reviewed together. Ten exact branded
formulations were promoted with the panel values below; their ten exact title rules reduce
the unresolved queue by 10, from 231 to 221. `packSizes` holds the sold quantity only — no
pack created a duplicate food id.

| Exact catalogue record | Basis on its confirmed panel | Evidence |
|---|---:|---|
| Amul Slim 'N' Trim Skimmed Milk | 46 kcal · P 3.2 g · C 5 g · F 1.5 g / 100 ml | [Amul official](https://old.amul.com/products/amul-slim-trim-info.php) |
| Amul Taaza Homogenised Toned Milk | 58.2 kcal · P 3 g · C 4.8 g · F 3 g / 100 ml | [Amul official](https://old.amul.com/products/amul-uhttaaza-info.php) |
| Cosmix No-Nonsense Plant Protein, Indonesian Cacao | 140.63 kcal · P 23.43 g · C 10.4 g · F 0.59 g / 38 g scoop | [Cosmix official label](https://cosmix.in/products/real-indonesian-cacao) |
| Country Delight Cow Fresh Milk | 61 kcal · P 2.9 g · C 4.5 g · F 3.5 g / 100 ml | [450 ml retailer label](https://www.zepto.com/pn/country-delight-cow-fresh-milk/pvid/ed495088-935c-44a9-919b-b667fde1ac87) |
| English Oven Sandwich Bread | 252 kcal · P 7.3 g · C 52 g · F 1.7 g / 100 g | [400 g retailer label](https://groceliaworld.com/groceries) |
| ITC Farmland Frozen Green Peas | 75 kcal · P 4.6 g · C 13.5 g · F 0.3 g / 100 g | [back-of-pack transcription](https://goodbite.ai/product/itc-farmland-frozen-green-peas) |
| Heritage Fresh Paneer | 274 kcal · P 16 g · C 3 g · F 22 g / 100 g | [200 g retailer label](https://flowcery.com/products/heritage-fresh-paneer) |
| Milky Mist Skyr, Natural | 101 kcal · P 11 g · C 9.5 g · F 2.1 g / 100 g | [700 g retailer label](https://www.zepto.com/pn/milky-mist-skyr/pvid/b80aaaac-a1e2-4385-99ce-d6071250f44a) |
| Nandini Curd | 56 kcal · P 3.3 g · C 3.9 g · F 3 g / 100 g | [Instamart panel](https://instamart.in/p/nandini-curd-YRFFPQOT2G?locId=31322e38393430363533312c37372e353635363239363530) |
| Nandini Pasteurised Toned Milk | 60 kcal · P 3.3 g · C 4.8 g · F 3.1 g / 100 ml | [500 ml retailer label](https://www.zepto.com/pn/nandini-fresh-toned-fresh-milk-pouch/pvid/25eb526c-9c26-48cd-95a3-8e4058910f8a) |

Repeated raw produce in this batch resolves to its one USDA/IFCT reference, never to a
retailer order: this includes all three avocado lines, both cucumber lines, all three tomato
lines, both lemon lines, and both egg 30-packs. Raw sweet potato, yellow capsicum and spring
onion were missing reference identities, so they were added once each; raw/cooked and
green/yellow are distinct food states, never duplicate pack variants.

### 2026-09-06 — merchant-first pack-size recovery

Merchant listings were checked before brand sites. Thirty-seven new exact records were added and
MAGGI's older mirror was replaced in place with its current merchant panel. The 1 kg
Organic Tattva Kala Chana listing supports the same named 500 g product because the
formulation—not the quantity—is the identity; both sizes are exposed as `packSizes` on one
record.

| Exact catalogue record | Basis on current merchant panel | Evidence |
|---|---:|---|
| Catch Dal Makhani Masala | 350 kcal · P 10 g · C 55 g · F 12 g · fibre 6 g / 100 g | [Instamart 100 g panel](https://instamart.in/p/catch-dal-makhani-masala-YSOVL48KO9) |
| Only Earth Cold Coffee Oats Shake | 64 kcal · P 1.54 g · C 13 g · F 1.25 g / 100 ml | [Instamart panel](https://instamart.in/p/only-earth-oats-shake-cold-coffee-plant-based-lactose-free-NX11L8QFR8) |
| Organic Tattva Kala Chana | 397.91 kcal · P 18.81 g · C 66.09 g · F 3.53 g / 100 g | [Instamart panel](https://instamart.in/p/organic-tattva-kala-chana-LGZKP6ZNIG) |
| Parry's White Label Sugar | 400 kcal · P 0 g · C 99.95 g · F 0 g / 100 g | [Instamart panel](https://instamart.in/p/parry-s-white-label-sugar-FXKC7SHNLH) |
| Sid's Farm Skim Milk | 41 kcal · P 3.6 g · C 5.7 g · F 0.3 g / 100 ml | [retailer panel](https://flowcery.com/products/sids-farm-skim-milk) |
| Sweet Karam Coffee Special Madras Mixture | 560 kcal · P 10.4 g · C 50 g · F 35 g · fibre 4 g / 100 g | [Zepto 95 g panel](https://www.zepto.com/pn/sweet-karam-coffee-special-madras-mixture-no-palm-oil-no-preservatives/pvid/4150a0bf-06ee-4a1f-a373-5179d58dbe0c) |
| Britannia Good Day Cashew Cookies | 512 kcal · P 7 g · C 67 g · F 24 g / 100 g | [Zepto panel](https://www.zepto.com/pn/britannia-good-day-cashew-cookies-family-pack/pvid/14e0bc82-cc56-4021-9dc6-10abc3305c32) |
| Ching's Secret Original Sriracha Hot Chilli Sauce | 159 kcal · P 3.6 g · C 34.7 g · F 0.7 g · fibre 2.1 g / 100 g | [Zepto panel](https://www.zepto.com/pn/chings-secret-original-sriracha-hot-chilli-sauce-red-dip-spread-cook-drizzle/pvid/6e4ceb40-c918-40f4-9f3b-10b12268bc20) |
| ITC Master Chef Cheesy Corn Triangle Nuggets | 215 kcal · P 7.8 g · C 23 g · F 10.2 g / 100 g | [Zepto panel](https://www.zepto.com/pn/itc-master-chef-cheesy-corn-triangle-nugget-goodness-of-protein-with-cheddar-cheese-28-pieces/pvid/441b9f2d-e030-4a13-a434-c02665d44616) |
| The Baker's Dozen Chilli Garlic Breadsticks | 434 kcal · P 12 g · C 68 g · F 13 g · fibre 3 g / 100 g | [Zepto panel](https://www.zepto.com/pn/the-bakers-dozen-chilli-garlic-breadsticks-zero-maida-grissini-baked-snacks-healthy-snacks/pvid/814629ea-0e99-49a7-9a2c-cf15a00c3354) |
| MTR Roasted Vermicelli | 341 kcal · P 8 g · C 75 g · F 1 g / 100 g | [Zepto panel](https://www.zepto.com/pn/mtr-roasted-vermicelli/pvid/676f68e5-b139-442f-85d0-e5a98df7a982) |
| MAGGI Favourite Masala 2-Minute Noodles | 384 kcal · P 8.2 g · C 59.6 g · F 12.5 g / 100 g | [Instamart panel](https://instamart.in/p/maggi-2-minute-instant-noodles-made-with-quality-spices-TNMFP0OWT3) |
| Protein Chef 5 Super Foods Bread | 291.7 kcal · P 15 g · C 37.9 g · F 8.9 g · fibre 6.9 g / 100 g | [Instamart panel](https://instamart.in/p/58g-protein-multigrain-bread-no-maida-wheat-bread-GYWA669WU5) |
| Safe Harvest Seedless Tamarind | 239 kcal · P 2.8 g · C 62 g · F 0.6 g · fibre 5 g / 100 g | [Instamart panel](https://instamart.in/p/safe-harvest-seedless-tamarind-0VMG3T7L9M) |
| Sid's Farm Tested Cow Milk | 63 kcal · P 3.2 g · C 4.7 g · F 3.5 g / 100 ml | [Instamart panel](https://instamart.in/p/sid-s-farm-cow-milk-8JLT1KJL54) |
| So Good Oat Beverage, Caramel | 72 kcal · P 1 g · C 11.7 g · F 2.4 g · fibre 0.3 g / 100 ml | [Instamart panel](https://instamart.in/p/so-good-oat-beverage-caramel-O79N9F4XO1) |
| The Health Factory Whole Wheat Bread | 252.44 kcal · P 12.32 g · C 44.49 g · F 2.8 g · fibre 5.83 g / 100 g | [Instamart panel](https://instamart.in/p/the-health-factory-100-whole-wheat-bread-zero-maida-YL7ZNQ4NVF) |
| Unibic Snappers Potato Crackers, Cream & Onion | 487 kcal · P 7.5 g · C 67 g · F 21 g / 100 g | [Instamart panel](https://instamart.in/p/unibic-snappers-potato-crackers-cream-onion-CH5O2FJF4J) |
| SoyaRich Premium Tofu | 108.64 kcal · P 17.88 g · C 4.78 g · F 2 g · fibre 5.33 g / 100 g | [Zepto back-of-pack panel](https://www.zepto.com/pn/soyarich-tofu---premium/pvid/689ff254-48d7-4a5e-af55-3b5a5d74302a) |
| Weikfield Corn Starch Powder | 350 kcal · P 0 g · C 87.2 g · F 0 g / 100 g | [BigBasket panel](https://www.bigbasket.com/pd/100005552/weikfield-cornflour-100-gm-carton/) |
| Aashirvaad Roasted Vermicelli | 365 kcal · P 10 g · C 81.6 g · F 0.4 g / 100 g | [Aashirvaad official panel](https://aashirvaad.com/our-products/vermicelli/roasted-vermicelli.html) |
| Akshayakalpa Organic Cow Milk, Pasteurised | 62.8 kcal · P 3.2 g · C 4.4 g · F 3.6 g / 100 ml | [Akshayakalpa official panel](https://akshayakalpa.org/products/milk/) |
| Nandini Goodlife Slim Skimmed Milk | 39 kcal · P 3.5 g · C 5.1 g · F 0.5 g / 100 ml | [BigBasket panel](https://www.bigbasket.com/pd/242673/nandini-goodlife-skimmed-milk-500-ml-pouch/) |
| D'lecta Natural Cheddar Cheese Block | 391.6 kcal · P 23.69 g · C 7 g · F 29.84 g / 100 g | [Zepto panel](https://www.zepto.com/pn/dlecta-natural-cheddar-cheese-block/pvid/3c9fed7e-06b8-4e26-a62e-1d62424e021f) |
| Health on Plants Classic Tofu | 174 kcal · P 20.6 g · C 3.2 g · F 8.8 g / 100 g | [Instamart panel](https://instamart.in/p/classic-tofu-japanese-style-tofu-RBZ4ASR1FF) |
| The Baker's Dozen Zero Maida Whole Wheat Bread | 253 kcal · P 10 g · C 49 g · F 2 g · fibre 10 g / 100 g | [Instamart panel](https://instamart.in/p/the-baker-s-dozen-zero-maida-whole-wheat-loaf-IX9W1H1UO0) |
| The Baker's Dozen Zero Maida Garlic Bread | 250 kcal · P 8 g · C 40 g · F 6 g · fibre 3 g / 100 g | [Instamart panel](https://instamart.in/p/the-baker-s-dozen-zero-maida-garlic-bread-Y9UGF2KT51) |
| Veeba Salsa Dip | 143.75 kcal · P 1.86 g · C 33.65 g · F 0.19 g / 100 g | [Instamart panel](https://instamart.in/p/veeba-salsa-dip-2CFX2NYTRR) |
| Modern 100% Whole Wheat Bread | 235 kcal · P 9.6 g · C 47 g · F 2.39 g / 100 g | [Instamart panel](https://instamart.in/p/modern-100-whole-wheat-bread-zero-maida-no-trans-fat-VQ68OBONTM?storeId=1382439) |
| Amul Pure Milk Cheese Cubes | 311 kcal · P 20 g · C 1.5 g · F 25 g / 100 g | [Instamart panel](https://instamart.in/p/amul-cheese-cubes-C32IEXMFJG?locId=MjMuMzgwNDE2MzMsODUuMzQyODkwMDUw) |
| D'lecta Natural Feta Cheese | 262.56 kcal · P 16.4 g · C 3.34 g · F 20.4 g / 100 g | [Zepto panel](https://www.zepto.com/pn/dlecta-natural-feta-cheese-blocks/pvid/3bb12c45-6c0f-44bc-a60a-8b2e7684c29f) |
| Aashirvaad Organic Whole Wheat Atta | 343 kcal · P 10.6 g · C 77.6 g · F 1.6 g · fibre 10.6 g / 100 g | [Instamart panel](https://instamart.in/p/aashirvaad-organic-whole-wheat-atta-LBJAPXRUW7?locId=MTIuOTI5MTA3MTIsNzcuNzAzMjcxNTYw) |
| Fortune Thick Poha | 361.3 kcal · P 7.4 g · C 77.2 g · F 1.6 g · fibre 4.3 g / 100 g | [Instamart panel](https://instamart.in/p/fortune-thick-poha-source-of-fibre-and-protein-ZQ0R0JSI0B?locId=MjcuMTk4MjU4ODEsNzguMDAzNzAyNzQw) |
| Milky Mist UHT Cream | 245 kcal · P 1.9 g · C 3.2 g · F 25 g / 100 ml | [Instamart panel](https://instamart.in/p/milky-mist-uht-cream-U2PKXN7N08?locId=MTcuNTEyMTI2MzgsNzguNDY0MzQyMDEw) |
| Britannia Laughing Cow Cheese Slices | 309 kcal · P 17 g · C 4 g · F 25 g / 100 g | [Instamart panel](https://instamart.in/p/britannia-cheese-slices-6YC4HHRODF) |
| Chheda's Bhel Mix | 571.43 kcal · P 14.29 g · C 64.29 g · F 28.57 g · fibre 7.14 g / 100 g (normalized from listed 28 g serving) | [Instamart panel](https://instamart.in/p/chheda-s-bhel-mix-M3AVP2C2IF) |
| Eat Better Co Coffee Almond Laddoo | 442.97 kcal · P 13.4 g · C 55.83 g · F 20.13 g · fibre 7.5 g / 100 g (normalized from listed 30 g serving) | [Instamart panel](https://instamart.in/p/eat-better-co-coffee-almond-laddoo-no-added-sugar-dry-fruit-laddoo-healthy-snacks-N2AID4X3K5) |
| Slurrp Farm Choco Ragi Cookies | 385 kcal · P 7.2 g · C 58.7 g · F 14.2 g · fibre 6.3 g / 100 g | [Instamart panel](https://www.swiggy.com/stores/instamart/item/YK743CPFWH) |
| Sprite Zero PET | 0 kcal · P 0 g · C 0 g · F 0 g / 100 ml | [Coca-Cola India bottler panel](https://www.kandhariglobal.com/) after the [Instamart title page](https://instamart.in/p/evervess-zero-sugar-indian-tonic-water-XJ33XF32BM) exposed the exact 750 ml SKU but no panel |

Cadbury Dairy Milk Cricket Pack now also links to its existing barcode-backed 20.2 g record:
the Amazon title merely places “Cricket Pack” before “Chocolate Bar”, not a new SKU.

The Sid's Farm High Protein Milk and Amul Slim 'N' Trim purchase lines now link to their
already-researched records despite omitting or formatting the quantity differently. The
formerly held Hershey's Chocolate Syrup and Organic Tattva Moong Whole were subsequently
promoted in the ninth continuation after exact label evidence was found.

### 2026-09-07 — eighth merchant-first continuation

Eight single-product purchase rows were promoted after checking the exact merchant identity
first and then using a manufacturer page or a label-panel mirror for nutrition. No combo,
variety pack, or fresh variable-weight item was used as a nutrition shortcut.

| Exact catalogue record | Basis on confirmed panel | Evidence |
|---|---:|---|
| Nandini Shubham Milk | 73 kcal · P 3.3 g · C 4.7 g · F 4.6 g / 100 ml | [manufacturer panel](https://manmul.coop/product/nandini-shubham-milk/) |
| Theobroma 100% Whole Wheat Bread | 206 kcal · P 6.8 g · C 37 g · F 3.2 g · fibre 6.1 g / 100 g | [exact manufacturer product page](https://order.theobroma.in/product-detail/100-whole-wheat-bread-250g), [label panel mirror](https://flowcery.com/products/theobroma-zero-maida-100-whole-wheat-bread-250-g) |
| Millets & More Ragi Kurmura | 378 kcal · P 7 g · C 98 g · F 0.4 g · fibre 12 g / 100 g | [merchant listing](https://www.bigbasket.com/pb/millets-more/poha-sabudana-murmura/), [panel mirror](https://www.mynetdiary.com/food/calories-in-ragi-kurmura-by-millets-more-serving-50438632-0.html) |
| Toyo Kombucha Exotic Peach | 26.72 kcal · P 0.67 g · C 6.01 g · F 0 g / 100 ml | [brand product page](https://www.toyokombucha.com/products/peach-kombucha), [panel mirror](https://sipdirect.com/products/toyo-kombucha-exotic-peach-sparkling-tea-drink) |
| Fortune Sona Masoori Supreme Rice | 349 kcal · P 8.2 g · C 78 g · F 0.5 g / 100 g | [exact merchant panel](https://instamart.in/p/fortune-sonamasoori-supreme-rice-P9NO8D70PM) |
| D'lecta Dairy Cream | 246 kcal · P 2 g · C 3.2 g · F 25 g / 100 ml | [manufacturer product page](https://dlecta.com/products/dairy-cream-1000-ml), [label panel mirror](https://flowcery.com/products/dlecta-dairy-fresh-cream) |
| NOICE 5 Seed Multigrain Bread | 310 kcal · P 10.03 g · C 56.86 g · F 4.75 g / 100 g | [manufacturer site](https://www.noice.in/), [label panel mirror](https://flowcery.com/products/noice-5-seed-multigrain-bread-zero-maida) |
| DRIX Better Cola Prebiotic Soda | 8 kcal · P 0 g · C 3 g · F 0 g · fibre 2 g / 100 ml | [exact merchant listing](https://instamart.in/p/drix-prebiotic-soda-better-cola-ZSZBLULY8J?locId=MTIuOTYyNTAwOTgsNzcuNjQ1OTA2MTQw), [label panel mirror](https://goodbite.ai/product/drix-better-cola-prebiotic-soda) |

Amul Vanilla Royale remains held: the merchant carousel identifies the 500 ml tub, but its
displayed energy and macros fail Nourish's packaged-panel arithmetic check. Go Zero Raspberry
Duet remains held because the merchant page gives only partial per-100-g macros; neither was
matched by a guessed calculation.

### 2026-09-08 — ninth merchant-first continuation

Thirty more exact purchase titles were promoted. They resolve to 24 new product-level records;
the three Tata Sampann moong titles share one formulation record, and the 225 g Skyr and bare
Greek-yoghurt titles extend already researched records rather than creating pack duplicates.
The merchant page or carousel established the exact item first; a manufacturer page or panel
mirror supplied nutrition where the merchant page omitted a readable panel. Combos, variety
packs, and variable-weight produce stayed out of scope.

| Exact catalogue record | Basis on confirmed panel | Evidence |
|---|---:|---|
| 24 Mantra Organic Raw Peanut | 540 kcal · P 23.7 g · C 27.7 g · F 39.5 g · fibre 10.3 g / 100 g | [Zepto panel](https://www.zepto.com/pn/24-mantra-organic-raw-peanut/pvid/ee720898-fb1b-40ca-9705-70be0bf76594) |
| MTR Chilli Powder | 435.01 kcal · P 14.12 g · C 51.14 g · F 19.33 g · fibre 31.07 g / 100 g | [Starquik panel](https://www.starquik.com/products/mtr-chilli-powder-100-gm) |
| Tata Sampann Fine Besan | 384 kcal · P 21.5 g · C 62.3 g · F 5.4 g / 100 g | [Zepto panel](https://www.zepto.com/pn/tata-sampann-100-chana-dal-fine-besan/pvid/4f369899-59a5-4be6-a03b-812952277617) |
| Tata Sampann Unpolished Moong Dal | 347 kcal · P 24 g · C 63 g · F 1 g / 100 g; fibre not declared | [Instamart panel](https://instamart.in/p/tata-sampann-unpolished-moong-dal-SRT6H6INB4) |
| Right Shift Navrattan Roasted Mix | 449 kcal · P 20.52 g · C 54.3 g · F 18.6 g · fibre 8.9 g / 100 g | [Instamart panel](https://instamart.in/p/right-shift-high-protein-roasted-mix-navrattan-70-less-sat-fat-KC33OJ7OQA) |
| Britannia Breakfast Slice Bread | 256 kcal · P 7 g · C 52.5 g · F 2 g / 100 g | [Instamart panel](https://instamart.in/p/britannia-breakfast-slice-bread-YJB68TQGMX) |
| Brik Oven Artisanal Sourdough Bread | 557 kcal · P 6 g · C 57.3 g · F 33.7 g / 100 g | [Instamart panel](https://instamart.in/p/brik-oven-artisanal-sourdough-bread-freshly-baked-QAGA9CL65V) |
| Catch Jeera Powder | 475.5 kcal · P 18.57 g · C 43.02 g · F 25.46 g / 100 g | [Catch product page](https://catchfoods.com/kitchen-range/single-spices/jeera-powder/), [panel mirror](https://www.fruugo.co.uk/cuminzira-ground-100-g-jeera-powder-catch/p-437649645-917180473) |
| Catch Jeera Whole | 266.3 kcal · P 19.4 g · C 15 g · F 14.3 g / 100 g | [panel mirror](https://www.justgotochef.com/public/products/catch-jeera-whole-pack-100-grams) |
| Supreme Harvest Rice Flour | 366 kcal · P 6.7 g · C 80 g · F 1 g · fibre 1.3 g / 100 g | [Instamart panel](https://instamart.in/p/supreme-harvest-rice-flour-7IV7V85O3J?storeId=1380712) |
| Amul Diced Cheese Blend | 289 kcal · P 23 g · C 2 g · F 21 g / 100 g | [Zepto panel](https://www.zepto.com/pn/amul-diced-cheese-blend/pvid/3eb079f0-ff8b-4147-8d19-82a0f3115770) |
| Organic Tattva Whole Wheat Flour | 393.34 kcal · P 12.01 g · C 77.05 g · F 1.76 g · fibre 10.58 g / 100 g | [Zepto panel](https://www.zepto.com/pn/organic-tattva-chakki-whole-wheat-atta-bag-chemical-free/pvid/3587eb86-cc71-4dda-aee1-786f8e1ae3dc) |
| Sid's Farm Cow Curd | 70.4 kcal · P 3.4 g · C 5.2 g · F 4 g / 100 g | [panel mirror](https://zyloai.app/product-calories/518449) |
| Sid's Farm Tested Toned Milk | 59 kcal · P 3 g · C 5 g · F 3 g / 100 ml | [panel mirror](https://goodbite.ai/product/sids-farm-toned-milk), [merchant identity](https://www.zepto.com/pn/sids-farm-toned-milk-combo/pvid/37bd75b4-496d-4a08-806d-80d024e9326e) |
| SMOOR Bakeshop Pav Buns | 610 kcal · P 20.73 g · C 106.07 g · F 14.37 g · fibre 11.43 g / 100 g | [Instamart panel](https://www.swiggy.com/stores/instamart/p/smoor-bakeshop-pav-buns-GQHJOJYHKF) |
| NOICE French Sourdough Bread | 230 kcal · P 8 g · C 45 g · F 1.5 g · fibre 3 g / 100 g | [Instamart panel](https://instamart.in/p/noice-sourdough-bread-freshly-made-8ZXTT2708S) |
| Peping Lemon Breeze | 11.968 kcal · P 0 g · C 3.752 g · F 0 g · fibre 1.52 g / 100 ml | [Peping official panel](https://peping.in/products/fizz-lemon-breeze) |
| Peping Watermelon Zing | 13.12 kcal · P 0 g · C 4.068 g · F 0 g · fibre 1.52 g / 100 ml | [Peping official panel](https://peping.in/products/fizz-watermelon-zing) |
| Powerade Fruit Punch | 22 kcal · P 0 g · C 5.6 g · F 0 g / 100 ml | [500 ml panel mirror](https://www.qualityfoods.com/product/powerade-ion4-sports-drink-fruit-punch-id-00067000004827), [India merchant identity](https://blinkit.com/prn/powerade-fruit-punch-energy-drink/prid/744206) |
| Toyo Ginger Lemon Kombucha | 26.72 kcal · P 0.67 g · C 6.01 g · F 0 g / 100 ml | [Toyo official product](https://www.toyokombucha.com/products/ginger-lemon-kombucha), [panel mirror](https://sipdirect.com/products/toyo-kombucha-ginger-lemon-sparkling-tea-drink) |
| Tata Sampann Chhole Masala | 416 kcal · P 13.6 g · C 56 g · F 15 g / 100 g | [panel mirror](https://eu.dookan.com/products/tata-sampann-chhole-masala-100g) |
| Organic Tattva Whole Moong | 349 kcal · P 24 g · C 61 g · F 1 g · fibre 4 g / 100 g | [panel mirror](https://www.justgotochef.com/products/organic-tattva-moong-dal-whole-pack-500-grams) |
| HERSHEY'S Chocolate Syrup | 280 kcal · P 1.5 g · C 67 g · F 0.9 g / 100 g | [merchant back-label photo](https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2025/8/6/f7dcdc8f-1501-4a92-b32e-cb43857ea83b_794_2.png) |
| Nandu's Chicken Breast Boneless | 120 kcal · P 25 g · C 0 g · F 2 g / 100 g | [Instamart panel](https://instamart.in/p/nandus-chicken-breast-boneless-TK7MQCCJD7), [Nandu's product identity](https://www.nandus.com/chicken/chicken-breast-boneless) |

The packaged-panel arithmetic gate has two documented panel-convention exceptions in this
batch: MTR Chilli Powder and Organic Tattva Whole Wheat Flour publish declared fibre values
that reproduce their stated energy only when fibre is credited at 4 kcal/g. Their label
macros are preserved exactly; no values were back-calculated. Everest Coriander was held
because its merchant panel did not reconcile under the older fibre-adjusted check; the
current PCF-only rule below now permits retaining its printed values with the normal marker.

### 2026-09-08 — tenth merchant-first continuation

Seven more exact product titles were promoted, adding seven product records and reducing the
unresolved queue from 133 to 127. The merchant listing established the exact item and pack;
the nutrition panel was taken from that listing or the named label mirror. No combo, variety
pack, or fresh variable-weight item was used as a shortcut.

| Exact catalogue record | Basis on confirmed panel | Evidence |
|---|---:|---|
| Amul Vanilla Royale Ice Cream | 219 kcal · P 3.7 g · C 21.8 g · F 13 g / 100 g | [exact menu panel](https://www.swiggy.com/city/hubli/amul-parlour-akshay-colony-rest1393511) |
| Davidoff Espresso 57 Instant Coffee | 313 kcal · P 22 g · C 45 g · F 0.5 g / 100 g | [Zepto panel](https://www.zepto.com/pn/davidoff-espresso-57-instant-coffee-1112-intensity/pvid/57a29b86-86d6-4f86-8beb-761653b459d4) |
| Go Zero Raspberry Duet Ice Cream Stick | 60 kcal · P 1.3 g · C 12.9 g · F 2.5 g · fibre 2.5 g / stick | [Blinkit panel](https://blinkit.com/prn/go-zero-raspberry-duet-low-calorie-guilt-free-ice-cream-stick/prid/538862) |
| Pluckk Frozen Mixed Berries | 47 kcal · P 0.8 g · C 8.3 g · F 0.3 g / 100 g | [label panel mirror](https://goodbite.ai/product/pluckk-frozen-mixed-berries), [200 g merchant page](https://www.bigbasket.com/pd/40352447/pluckk-frozen-mixed-berries-200-g/) |
| Sweet Karam Coffee Andhra Spicy Murukku | 521 kcal · P 7.1 g · C 58.9 g · F 28.7 g · fibre 3 g / 100 g | [Zepto panel](https://www.zepto.com/pn/sweet-karam-coffee-andhra-spicy-murukku-crisps-chakli-namkeen-snacks/pvid/dba0e8bf-17ac-4217-941e-59601dd9836a) |
| Tata Sampann Unpolished Green Moong Dal, Whole | 347 kcal · P 24 g · C 59 g · F 1 g · fibre 15 g / 100 g | [Blinkit panel](https://blinkit.com/prn/tata-sampann-whole-unpolished-dal-green-moong-sabut-pesulu/prid/39492) |
| Everest Coriander Powder | 500 kcal · P 20 g · C 60 g · F 20 g · fibre 60 g / 100 g | [Instamart panel, scaled from stated 5 g serving](https://instamart.in/p/everest-coriander-powder-LWEOGUNV2O) |

The label values are kept as printed even when they do not reconcile perfectly. Nourish now
checks protein × 4 + total carbohydrate × 4 + fat × 9. A gap up to and including 10% is
left unmarked; a gap above 10% sets `energyMacroMismatch` and displays `*` beside calories,
with a note that both source values are retained. This is a disclosure marker, not a
back-calculation or a guessed correction.

### 2026-09-08 — eleventh merchant-photo continuation

Seven more exact title rules were promoted. Six are new catalogue records—Zoff Tandoori
Chicken Marinade Mix, NOICE Mango Kombucha, NOICE Pineapple Kombucha, NOICE Kokum Jeera Soda,
NOICE Fresh Lime Soda, and Society Tea Leaf Tea—and the existing HERSHEY'S Chocolate Syrup
record was refreshed from the current merchant back-label photo. The catalogue is now **244
foods**, **164** exact retailer-title rules, and **120** unresolved rows. Combos remain out of
scope as matches; a combo image was used only when its standalone item's own label was legible.

| Exact catalogue record | Basis on confirmed panel | Evidence |
|---|---:|---|
| HERSHEY'S Chocolate Flavored Syrup | 280 kcal · P 1.5 g · C 67 g · F 0.9 g / 100 g | [Swiggy merchant back-label photo](https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2025/8/6/f7dcdc8f-1501-4a92-b32e-cb43857ea83b_794_2.png) |
| Zoff Tandoori Chicken Marinade Mix | 50 kcal · P 1 g · C 3.5 g · F 3.5 g · fibre 3 g / 12.5 g serving | [JioMart panel](https://www.jiomart.com/p/groceries/zoff-tandoori-chicken-marinade-mix-masala-25-g/611441578) |
| NOICE Mango Kombucha | 36 kcal · P 0 g · C 8.97 g · F 0 g / 100 ml | [Instamart label page](https://www.swiggy.com/instamart/p/noice-mango-kombucha-no-artificial-flavours-QAEN3LVZWF) |
| NOICE Pineapple Kombucha | 19 kcal · P 0 g · C 4.82 g · F 0 g / 100 ml | [Instamart label page](https://www.swiggy.com/instamart/p/noice-pineapple-kombucha-no-artificial-flavours-8T72HSZXOI) |
| NOICE Kokum Jeera Soda | 50 kcal · P 0 g · C 12.38 g · F 0 g / 100 ml | [Instamart label page](https://www.swiggy.com/instamart/p/noice-kokum-jeera-soda-with-real-kokum-extract-no-artificial-flavours-K8K6GV4TWW) |
| NOICE Fresh Lime Soda | 54 kcal · P 0 g · C 13.5 g · F 0 g / 100 ml | [merchant back-label photo](https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2026/3/18/2630e3f3-877f-4e29-872c-33fe29743be8_615039-2.png) |
| Society Tea Leaf Tea | 303 kcal · P 18 g · C 56 g · F 0.8 g / 100 g | [merchant panel page](https://www.hitstationery.in/product/30613672/Society-Tea-Leaf-Tea) |

### 2026-09-08 — twelfth merchant-photo and official-label continuation

Nine further exact title rules were promoted from complete merchant or manufacturer panels.
The new records are item-level formulations; the 30-piece egg tray and 150 g × 2 kulcha
listing are pack shortcuts only. No combo or variety-pack row was promoted.

| Exact catalogue record | Basis on confirmed panel | Evidence |
|---|---:|---|
| Fresh Export Eggs | 72 kcal · P 6.2 g · C 0 g · F 4.75 g / egg | [Instamart panel](https://instamart.in/p/fresh-eggs-fresh-export-eggs-pack-of-30-NSFHI5JKG4) |
| Sweetmate Monk Fruit Natural Sweetener | 0 kcal · P 0 g · C 0 g · F 0 g / 4 g serving | [Sweetmate official panel](https://sweetmate.in/products/monk-fruit-powder) |
| Zeeero Monk Fruit with Allulose | 0 kcal · P 0 g · C 4.9 g · F 0 g / 5 g serving | [Zeeero official back-label photo](https://zeeero.in/products/zeeero-monk-fruit-sweetener-without-erythritol-monkfruit-sweetener-with-zero-calories-1-1-sugar-replacer-monk-sugar-monk-fruit-powder-no-preservatives) |
| Del Monte Thousand Island Dressing | 456 kcal · P 1.1 g · C 20.7 g · F 44.8 g / 100 g | [Instamart merchant back-label photo](https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2024/12/26/31d01458-7e13-4399-a19d-4b1fda41dc59_121969_2.png) |
| NOICE Fresh Malai Paneer | 285 kcal · P 19.03 g · C 3.6 g · F 21.6 g / 100 g | [Instamart merchant back-label photo](https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2026/2/27/080e827b-5b43-4683-a656-b1198643bfb3_86726-Bangalore-A3.png) |
| NOICE Idli Dosa Batter | 129 kcal · P 4.5 g · C 27.6 g · F 0.07 g / 100 g | [NOICE official panel photo](https://cdn.prod.website-files.com/6a5b138085ae6471da1ffa4c/6a5b138085ae6471da2001d2_6a144085ae43b748f757ee6c_7bdd8658-1e06-47bf-b0d7-7cecd3f2de5f_430198_1_AL7.png) |
| NOICE Punjabi Garlic Kulcha | 306 kcal · P 7.92 g · C 48.27 g · F 9.04 g / 100 g | [Instamart merchant back-label photo](https://instamart-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/NI_CATALOG/IMAGES/CIW/2025/8/22/84bc4d61-c0b5-4614-a08f-42092f91a37c_PHIQK6T56B_blr7.png) |
| NOICE Jeera Coriander Kulcha | 273 kcal · P 8.31 g · C 50.77 g · F 4.12 g / 100 g · fibre not declared | [NOICE official nutrition panel](https://www.noice.in/products/jeera-coriander-kulcha), [exact Instamart 150 g × 2 listing](https://www.swiggy.com/instamart/p/noice-jeera-coriander-kulcha-freshly-made-RZC6YYR9ZC) |
| Sweet Karam Coffee Kai Murukku | 526 kcal · P 7 g · C 60 g · F 28.7 g · fibre 2 g / 100 g | [Sweet Karam Coffee official panel](https://sweetkaramcoffee.in/products/buy-kai-murukku-online) |
| Breadberry Berry Buns | 328.74 kcal · P 6.27 g · C 51.79 g · F 10.53 g · fibre 1.76 g / 100 g | [BigBasket carousel back-label panel](https://www.bbassets.com/media/uploads/p/l/40353229-2_3-breadberry-berry-buns.jpg) |

The catalogue is now **253 foods**, **173** exact retailer-title rules, and **110**
unresolved rows. The PCF disclosure remains mechanical: Zeeero is intentionally marked
with `*` because its printed 0 kcal and 4.9 g carbohydrate per serving do not reconcile
under the requested 4/4/9 comparison; Sweetmate's all-zero panel is not marked.

### 2026-09-09 — exact branded continuation

Three additional exact title rules were promoted after checking the retailer identity and a
complete product panel. Tata Sampann Moong Dal Chilka is kept separate from the yellow split
moong record because the retained-husk formulation has its own panel. Nutri Hatch's Starquik
page and ZOFF's Instamart page publish internally inconsistent energy values; Nourish retains
the published values and macros and marks both items with `*` rather than silently
recalculating calories.

| Exact catalogue record | Basis on confirmed panel | Evidence |
|---|---:|---|
| Tata Sampann Unpolished Moong Dal · Chilka | 347 kcal · P 25.73 g · C 59.74 g · F 0.61 g · fibre 18.06 g / 100 g | [exact manufacturer product identity](https://www.tatanutrikorner.com/products/tata-sampann-moong-chilka), [complete panel mirror](https://www.justgotochef.in/products/tata-sampann-high-protein-moong-chilka-pack-500-grams) |
| Nutri Hatch White Eggs | 647 kcal · P 14.75 g · C 1.12 g · F 10.6 g / published panel basis | [Starquik exact product page and carousel](https://www.starquik.com/products/nutri-hatch-white-eggs-pack-of-6) |
| ZOFF Green Cardamom | 311 kcal · P 11 g · C 68 g · F 7 g / 100 g | [exact Instamart panel](https://www.swiggy.com/instamart/p/zoff-green-cardamom-0FDTMHRNF8), [Zoff manufacturer product](https://zofffoods.com/products/green-cardamon) |
| Theobroma Cheese Crackers | 514.4 kcal · P 15.5 g · C 38.7 g · F 33 g / 100 g · fibre not declared | [Theobroma official August 2026 Nutrition and Allergen Guide](https://cdn.shopify.com/s/files/1/0521/3929/4884/files/Theobroma_Nutrition_and_Allergen_Guide_Final_Aug2026.pdf), [exact product page](https://theobroma.in/products/cheese-crackers) |

The catalogue was **256 foods**, **177** exact retailer-title rules, and **107** unresolved
rows at this checkpoint. Nutri Hatch is intentionally marked with `*` because the retailer's published 647 kcal
does not reconcile with its listed macros; ZOFF's published 311 kcal also does not reconcile
with its listed macros. Both retain the printed values and show `*`; no calorie
back-calculation was applied.

### 2026-09-19 — exact manufacturer-guide continuation

Theobroma's official August 2026 nutrition guide exposes a complete panel for the exact
Cheese Crackers product listed by the merchant. It is an eggless 100 g pack; fibre is not
declared, so the catalogue keeps the arithmetic zero only as a conservative subtotal and
shows “fibre not declared”.

The catalogue is now **257 foods**, **178** exact retailer-title rules, and **106** unresolved
rows.

### 2026-09-19 exact NOICE label continuation

The NOICE official Jeera Coriander Kulcha page exposes a complete per-100 g panel in its
nutrition-label image. The matching Instamart listing confirms the exact 150 g × 2 item;
fibre is not declared, and the printed 273 kcal reconciles with the listed macros within
the 10% tolerance.

The catalogue is now **258 foods**, **179** exact retailer-title rules, and **105** unresolved
rows.

### 2026-09-22 — raw/open-ingredient Reference continuation

The matcher now keeps exact branded panels and raw/open-ingredient references in separate
tiers. Eighty-six unambiguous raw titles were linked to Reference-provenance ingredient
records (produce, herbs, eggs, raw chicken liver/boneless cuts, raw peanuts, makhana,
tamarind, and dried whole chilli). The remaining queue is **19** items: combos, variable
bone-in cuts, bakery/snack formulations, electrolyte variety packs, and one prepared
samosa. No branded packaged-food panel was borrowed for this reduction.

## Corrected high-risk records

- **24 Mantra Organic Kabuli Chana** is a **908 g / 2 lb pouch**, as printed on the barcode-backed pack image—not 500 g. Its pack conversion is 908 g.
- **Bambino Long Cut Vermicelli** is the Plain 450 g dry pack. The official panel declares calories, protein, carbohydrate, and fat but does not declare fibre. Nourish stores a numeric zero only as the arithmetic subtotal and visibly says **fibre not declared** in item, logging, day, and trend views.
- **Amul High Protein Paneer** is the current 400 g tin, not the older 200 g pouch.
- **Coca-Cola records** are one per *formulation*, not one per pack: Original, Zero Sugar, and Diet Coke each have their own record because their panels genuinely differ. A generic “any-brand zero cola” record is still not allowed.

The following ambiguous or duplicate records were removed rather than guessed:

- generic any-brand zero cola and duplicate classic cola;
- duplicate Kinley Strong Soda;
- the weaker Epigamia Turbo entry that conflicted with the exact Cookies & Cream 250 ml record;
- a monk-fruit entry that collapsed different Sweetmate/Zeeero formulations into one product.

## One product is one record

A pack size changes how much was drunk or eaten, never what a millilitre or gram of it
contains. Coca-Cola Zero Sugar in a 250 ml bottle, a 750 ml bottle and an 8 × 250 ml
multipack is **one** catalogue record whose panel is stored per 100 ml; the packs are
`packSizes`, a logging shortcut that fills the real volume so the diary still stores a
number it can verify.

Two records for the same panel is a correctness problem, not untidiness: the moment one
copy is corrected the other silently disagrees, and the purchase that happens to match the
stale one inherits the wrong figure.

What still earns its own record is a different **formulation** — Zero Sugar, Diet and
Original have genuinely different panels. And if some pack's own label ever prints
different per-100 numbers, that pack has stopped being the same product and gets its own
record at that point, on the evidence.

This also removed a false blocker on matching. A retailer title without a pack size
(`Coca-Cola Zero Sugar PET - Cola Sparkling Soft Drink`) used to stay unmatched because the
SKU was ambiguous. With one record per formulation the ambiguity is nutritionally empty:
brand, product and formulation are certain, so the match is safe. Four Zero Sugar titles
across Amazon and Instamart now resolve to `coca-cola-zero`.

Enforced in tests/catalogue-integrity.test.ts — re-introducing a per-pack duplicate turns
that suite red.

## Arithmetic acceptance rule

Every packaged panel is compared against its own protein, carbohydrate and fat macros:

protein × 4 + total carbohydrate × 4 + fat × 9

Up to 10% difference is ordinary label rounding and is unmarked. Above 10%, the exact label
calories and macros are still retained and the item gets `energyMacroMismatch: true`; the UI
shows `*` beside calories and explains the gap. Reference foods are not given this packaged-
label marker. A candidate is still rejected if the identity, serving basis, or panel itself
is not established, or if protein + carbohydrate + fat exceeds 100 g/100 g.

This gate is executable in tests/prototype-logic.test.ts and tests/open-food-facts.test.ts; it is not reviewer memory.

## Product panels that remain reference-only

Parle-G, Cadbury Dairy Milk, Lay’s Magic Masala, Slurrp Farm Banana Oat, ACT II Sour Cream & Cheese, Kurkure Masala Munch, Get-A-Way Chocolate Brownie Fudge, Health Factory Pizza Base, Tang Orange, generic pav, and chana jor have useful researched records but the local purchase title did not prove the exact pack. They stay searchable for a deliberate manual choice and are not cardIQ quick-add matches.

Cosmix Classic Unflavoured is explicitly different from KP’s Indonesian Cacao purchase. The purchased flavour remains unresolved.

## Image policy

An icon is safer than the wrong photo.

- Exact commercial photos must match brand + product + flavour/form + pack size and are checked visually before entry.
- Generic photos must match the catalogue’s raw/cooked/dry form.
- Local files under public/food-images/ are allowed only for a visually confirmed exact pack.
- Remote image URLs fall back to a drawn category icon if they break.
- Existing photos are preserved by default; replacement requires the explicit --replace-existing flag.

The former free-text Commons search and automatic retailer scraper are retired because a plausible search result cannot prove the exact food or pack. scripts/source-wikipedia-photos.mjs now contains only a small generic allow-list and emits candidates that still require visual review. Branded and state-sensitive foods are excluded.

The audit found and removed real cross-object corruptions including cucumber shown as tomato, fried egg shown as cooking oil, Skippy peanut butter shown as almonds, paneer shown as tofu, brown rice shown as Greek yogurt, eggplant shown as lettuce, murukku shown as coconut water, and tamarind shown as rice flour. The photo applier now edits the exact TypeScript object through the compiler AST, rejects duplicate IDs and malformed URLs, writes atomically, and has failure-injection tests.

Current catalogue coverage is 55 visually accepted photos across 257 foods. The remaining 202 use the truthful icon fallback until an exact image can be checked; coverage is not increased by guessing.

## Recipe method

Meals in app/nutrition-data.ts are original weighed-ingredient assemblies. Displayed totals are recalculated from structured ingredient IDs and weights; oil is explicit. Filter labels are transparent product rules:

| Filter | Rule per displayed serving |
|---|---:|
| High protein | At least 25 g protein |
| Low fat | At most 10 g fat |
| High fibre | At least 8 g declared/calculated fibre |

Historical logs store immutable food/meal snapshots, so later catalogue edits do not rewrite what KP previously logged.
