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
 * normalization. Product families and flavours must remain unmatched; a pack
 * size alone is never a different product when the exact formulation's panel
 * has been checked.
 */
export const exactCardIqMatches: ReadonlyArray<readonly [string, string]> = [
  // Sixth research pass: only products with an exact formulation and panel are auto-linked.
  ["amul-slim-n-trim", "amul slim n trim skimmed milk 1 litre"],
  ["amul-taaza-toned", "amul taaza homogenised toned milk 1l carton"],
  ["cosmix-indonesian-cacao", "cosmix no nonsense plant protein 24 protein serve 1kg pouch indonesian cacao chocolate plant based protein pea rice isolate clean easy to digest all essential amino acids"],
  ["country-delight-cow-milk", "country delight 100 pure and fresh cow milk 450ml pouch"],
  ["english-oven-sandwich-bread", "english oven sandwich bread 400g"],
  ["itc-farmland-frozen-green-peas", "farmland frozen green peas ready to cook frozen vegetable 1000g"],
  ["heritage-fresh-paneer", "heritage fresh paneer 200g"],
  ["milkymist-skyr", "milky mist skyr 700gm"],
  ["nandini-curd", "nandini curd 500g pouch"],
  ["nandini-toned-milk", "nandini pasteurised toned milk 500ml pack"],
  ["nandini-toned-milk", "nandini toned milk"],
  // Seventh research pass: retailer panel first. These titles may name a different
  // quantity from the evidence page, but retain the exact brand + formulation.
  ["catch-dal-makhani-masala", "catch dal makhani masala 100g"],
  ["only-earth-oats-shake-cold-coffee", "only earth cold coffee oats shake plant based lactose free no added preservatives colors cholesterol free guilt free with calcium vitamin d b1 b2 and b12 165ml"],
  ["organic-tattva-kala-chana", "organic tattva organic kala black chana 500g unpolished and gluten free"],
  ["parrys-white-label-sugar", "parry s white label sugar 1kg"],
  ["parrys-white-label-sugar", "parry s white label sugar"],
  ["sids-farm-skim-milk", "sid s farm skim milk 500ml"],
  ["sids-farm-high-protein-milk", "sid s farm high protein milk no added whey made from tested milk no antibiotics no hormones no preservatives"],
  ["protein-chef-5-super-foods-bread", "protein chef 5 super foods protein multigrain bread brown bread"],
  ["safe-harvest-seedless-tamarind", "safe harvest pesticide free seedless tamarind seedless emli soft delicious 500grams"],
  ["sids-farm-cow-milk", "sid s farm tested cow milk no antibiotics no hormones no preservatives"],
  ["sids-farm-cow-milk", "sid s farm tested cow milk no antibiotics no hormones no preservatives 500ml"],
  ["sids-farm-cow-milk", "sids farm cow milk 500ml"],
  ["so-good-oat-caramel", "so good plant based oat beverage caramel flavour 200ml lactose free no preservatives zero cholesterol dairy free source of calcium vitamins"],
  ["health-factory-whole-wheat-bread", "the health factory zero maida 100 whole wheat bread 350g clean label not brown"],
  ["health-factory-whole-wheat-bread", "the health factory zero maida whole wheat bread 350g"],
  ["unibic-snappers-cream-onion", "unibic snappers p c cream onion 24 x 280g"],
  ["soyarich-tofu-premium", "soyarich tofu premium 200gm l plant based soya paneer bean curd vegan paneer dairy alternative high protein"],
  ["weikfield-corn-starch", "weikfield corn starch powder 500g gluten free cornflour for baking sauces gravies and puddings perfect thickening makes smooth lump free paste"],
  ["aashirvaad-roasted-vermicelli", "aashirvaad roasted vermicelli made from wheat no maida 850g"],
  ["akshayakalpa-organic-cow-milk", "akshayakalpa organic cow milk pasteurized 500ml"],
  ["nandini-goodlife-slim", "nandini goodlife slim skimmed milk 500ml"],
  ["dlecta-natural-cheddar", "d lecta cheddar cheese block 200g"],
  ["dlecta-natural-cheddar", "d lecta natural cheddar cheese block"],
  ["health-on-plants-classic-tofu", "health on plants classic tofu japanese style tofu"],
  ["bakers-dozen-whole-wheat-bread", "the baker s dozen zero maida whole wheat bread zero preservatives"],
  ["bakers-dozen-garlic-bread", "the baker s dozen zero maida garlic bread zero preservatives"],
  ["veeba-salsa-dip", "veeba salsa dip"],
  ["modern-whole-wheat-bread", "modern whole wheat bread no trans fat"],
  ["amul-processed-cheese-block", "amul pure milk cheese cubes 200g"],
  ["amul-processed-cheese-block", "amul cheese cubes"],
  ["dlecta-natural-feta", "d lecta feta cheese 100g"],
  ["aashirvaad-organic-whole-wheat-atta", "aashirvaad organic whole wheat atta"],
  ["fortune-thick-poha", "fortune thick poha source of fibre and protein"],
  ["nandini-curd", "nandini curd"],
  ["milky-mist-uht-cream", "milky mist uht cream"],
  ["britannia-laughing-cow-cheese-slices", "britannia laughing cow cheese slices"],
  ["chhedas-bhel-mix", "chheda s bhel mix"],
  ["eat-better-co-coffee-almond-laddoo", "eat better co coffee almond laddoo no added sugar dry fruit laddoo healthy snacks"],
  ["slurrp-farm-choco-ragi-cookies", "slurrp farm no maida no refined sugar choco ragi cookies healthy cookies biscuit made with multigrains 80g"],
  ["sweet-karam-special-madras-mixture", "sweet karam coffee special madras mixture 200grams no palm oil or preservatives authentic south indian namkeen snack crispy fresh homemade taste perfect tea time savory"],
  ["britannia-good-day-cashew", "britannia good day cashew cookies"],
  ["chings-original-sriracha", "ching s secret original sriracha hot chilli sauce"],
  ["itc-master-chef-cheesy-corn-triangles", "itc master chef cheesy corn triangles"],
  ["bakers-dozen-chilli-garlic-breadsticks", "the baker s dozen chilli garlic breadsticks zero maida zero palm oil"],
  ["mtr-roasted-vermicelli", "mtr roasted vermicelli"],
  ["maggi-masala-noodles", "maggi 2 minute instant noodles favourite masala taste masala noodles with goodness of iron made with choicest quality spices 840 900g pouch pack of 12 70 75g each weight may vary"],
  ["amul-slim-n-trim", "amul slim n trim skimmed milk 1l"],
  // Eighth research pass: exact single products with compatible merchant or manufacturer panels.
  ["nandini-shubham-milk", "nandini shubham milk 500ml"],
  ["theobroma-whole-wheat-bread", "theobroma whole wheat bread 250g"],
  ["millets-more-ragi-kurmura", "millets more ragi kurmura 200g"],
  ["toyo-kombucha-exotic-peach", "toyo kombucha non alcoholic exotic peach fermented tea 330ml"],
  ["fortune-sonamasoori-supreme-rice", "fortune sona masoori supreme rice"],
  ["dlecta-dairy-cream", "d lecta dairy cream"],
  ["noice-5-seed-multigrain-bread", "noice 5 seed multigrain bread zero maida"],
  ["drix-better-cola", "drix prebiotic soda better cola"],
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
  ["cadbury-dairy-milk", "cadbury dairy milk cricket pack chocolate bar 20 2g"],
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
  ["sprite-zero", "sprite zero pet lemon lime sparkling soft drink zero sugar the coca cola company"],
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
  // Ninth research pass (2026-09-08): exact merchant titles with a compatible
  // merchant or manufacturer nutrition panel. Pack-size variants map to one
  // product record when the formulation is unchanged.
  ["24-mantra-organic-raw-peanut", "24 mantra organic raw peanut 500g"],
  ["mtr-chilli-powder", "mtr chilli powder quality red chilli powder for all your indian meals 250 grams"],
  ["tata-sampann-fine-besan", "tata sampann 100 chana dal fine besan gram flour 500g"],
  ["tata-sampann-moong-dal", "tata sampann unpolished moong dal split 500gm"],
  ["tata-sampann-moong-dal", "tata sampann unpolished moong dal 500 g"],
  ["tata-sampann-moong-dal", "tata sampann unpolished moong dal"],
  ["right-shift-navrattan", "right shift high protein roasted mix navrattan no palm oil 20g protein not fried 6g fibre 50 less sat fat no added flavours artificial flavours or trans fat 250g"],
  ["britannia-breakfast-slice-bread", "britannia bread breakfast slice 450 g"],
  ["brik-oven-sourdough-bread", "brik oven artisanal sourdough bread freshly baked"],
  ["catch-jeera-powder", "catch jeera powder"],
  ["catch-jeera-whole", "catch jeera whole"],
  ["supreme-harvest-rice-flour", "supreme harvest rice flour"],
  ["amul-diced-cheese-blend", "amul diced cheese blend mozzeralla cheddar"],
  ["organic-tattva-whole-wheat-flour", "organic tattva whole wheat flour chakki atta"],
  ["sids-farm-cow-curd", "sids farm cow curd 400 g"],
  ["sids-farm-cow-curd", "sid s farm pure cow curd"],
  ["sids-farm-toned-milk", "sid s farm tested toned milk no antibiotics no hormones no preservatives"],
  ["smoor-bakeshop-pav-buns", "smoor bakeshop pav buns"],
  ["noice-french-sourdough-bread", "noice french sourdough bread freshly made sliced small size loaf"],
  ["peping-lemon-breeze", "peping lemon breeze prebiotic digestive drink"],
  ["peping-watermelon-zing", "peping watermelon zing prebiotic digestive drink"],
  ["powerade-fruit-punch", "powerade fruit punch sports drink 500 ml"],
  ["toyo-kombucha-ginger-lemon", "toyo kombucha non alcoholic ginger lemon fermented tea 330 ml"],
  ["maggi-masala-noodles", "maggi 2 minute instant noodles made with quality spices"],
  ["tata-sampann-chhole-masala", "tata sampann chhole masala"],
  ["organic-tattva-moong-whole", "organic tattva moong dal 500 gm organic green sabut moong dal protein rich naturally grown green gram whole"],
  ["milkymist-greek-yogurt", "milky mist greek yoghurt"],
  ["milkymist-skyr", "milky mist skyr high protein plain yogurt probiotic 225 g"],
  ["hersheys-chocolate-syrup", "hershey s syrup"],
  ["nandus-chicken-breast-boneless", "nandus chicken breast boneless"],
  // Tenth research pass (2026-09-08): exact product titles with complete panels.
  ["amul-vanilla-royale", "amul vanilla royale ice cream 500 ml"],
  ["davidoff-espresso-57", "davidoff espresso 57 dark chocolatey instant coffee powder 100 g"],
  ["go-zero-raspberry-duet", "go zero raspberry duet guilt free ice cream stick 60 ml"],
  ["pluckk-frozen-mixed-berries", "pluckk frozen mixed berries 200 g"],
  ["sweet-karam-andhra-murukku", "sweet karam coffee andhra spicy murukku 95grams no palm oil or preservatives south indian chakli snack crispy spicy tea time namkeen festive special homemade crunchy treat"],
  ["tata-sampann-green-moong-whole", "tata sampann unpolished green moong dal whole 500gm"],
  ["everest-coriander-powder", "everest coriander powder"],
  ["hersheys-chocolate-syrup", "hershey s chocolate flavored syrup delicious chocolate flavor 180 200 g bottle may vary liquid"],
  ["zoff-tandoori-chicken-marinade", "zoff marinade mix tandoori chicken 20 g"],
  ["noice-mango-kombucha", "noice mango kombucha no artificial flavours"],
  ["noice-pineapple-kombucha", "noice pineapple kombucha no artificial flavours"],
  ["noice-kokum-jeera-soda", "noice kokum jeera soda with real kokum extract no artificial flavours"],
  ["noice-fresh-lime-soda", "noice fresh lime soda no preservatives"],
  ["society-tea-leaf", "society tea leaf tea"],
  ["fresh-export-eggs-30", "fresh eggs fresh export eggs pack of 30"],
  ["sweetmate-monk-fruit", "sweetmate monk fruit natural sweetener 200g 1 1 sugar substitute zero calorie keto diabetic friendly plant based sugar alternative for cooking baking beverages"],
  ["zeeero-monk-fruit", "zeeero monk fruit without erythritol monkfruit extract with allulose sweetener monk sugar monk fruit powder no preservatives 250g jar"],
  ["del-monte-thousand-island-dressing", "del monte thousand island dressing 280g"],
  ["noice-fresh-malai-paneer", "noice fresh malai paneer handmade daily"],
  ["noice-idli-dosa-batter", "noice idli dosa batter stoneground"],
  ["noice-punjabi-garlic-kulcha", "noice punjabi garlic kulcha freshly made"],
  ["noice-jeera-coriander-kulcha", "noice jeera coriander kulcha freshly made"],
  ["sweet-karam-kai-murukku", "sweet karam coffee kai murukku 150grams no palm oil preservatives authentic south indian hand twisted chakli crunchy delicious namkeen tea time snack festive special"],
  ["breadberry-berry-buns", "breadberry berry buns 360g"],
  ["tata-sampann-moong-chilka", "tata sampann unpolished moong dal chilka 500g"],
  ["zoff-green-cardamom", "zoff green cardamon whole 25g"],
  ["theobroma-cheese-crackers", "theobroma cheese crackers no preservatives no palm oil"],
];

/**
 * Raw/open-ingredient matches are intentionally separate from exact packaged
 * product matches. These titles identify an ingredient form (for example,
 * fresh carrot, whole egg, raw peanut, or dried whole chilli), so the catalogue
 * may attach a Reference-tier ingredient record. This is not a claim about a
 * branded package label, and processed, variable-form, or combo products stay
 * unresolved until their own panel is found.
 */
export const referenceCardIqMatches: ReadonlyArray<readonly [string, string]> = [
  // Amazon fresh/raw items and single-ingredient products.
  ["peanuts-raw", "amazon brand vedaka raw peanuts pink 1kg"],
  ["red-chilli-dried", "amazon brand vedaka red chilli lal mirch 200g"],
  ["tamarind-pulp", "conscious food tamarind 200g seedless tamarind rich source of magnesium calcium tetul chinch amli hunase chintapandu vaalanpuli"],
  ["avocado", "fresh avocado indian 1 piece approx 200 gm"],
  ["banana", "fresh banana yelakki ripened 500 g"],
  ["bottle-gourd", "fresh bottle gourd doodhi 1 piece approx 500 800g"],
  ["broccoli", "fresh broccoli 1pc approx 200g 300g"],
  ["capsicum", "fresh capsicum green 500g"],
  ["carrot", "fresh carrot orange 500g pack"],
  ["coriander-leaves", "fresh coriander leaves local nati 100 gm"],
  ["cucumber", "fresh cucumber european premuim 500g"],
  ["cucumber", "fresh cucumber 500g"],
  ["ginger", "fresh ginger adrak 250 g"],
  ["avocado", "fresh hass avocado premium 1 pc approx 200 250g"],
  ["lemongrass", "fresh lemon grass 100g"],
  ["lemon", "fresh lemon 250 g"],
  ["lemon", "fresh lemon 3pc deal"],
  ["spring-onion", "fresh onion spring fresh 100g pack"],
  ["onion", "fresh onion 1kg"],
  ["onion", "fresh onion 400 g deal"],
  ["carrot", "fresh ooty carrot gajar 250 g"],
  ["yellow-capsicum", "fresh organic capsicum yellow 250 g"],
  ["sweet-potato-raw", "fresh potato sweet 500 g"],
  ["potato", "fresh potato 1kg"],
  ["avocado", "fresh premium avocado 1 pc approx 200g 250 gram"],
  ["pumpkin", "fresh pumpkin disco 1 whole 500 g"],
  ["pumpkin", "fresh pumpkin pack of 1"],
  ["spinach", "fresh spinach 250g"],
  ["tomato", "fresh tomato hybrid 500g"],
  ["tomato", "fresh tomato local 250 g deal"],
  ["tomato", "fresh tomato local 500 g"],
  ["whole-egg", "fresh white eggs 30 piece"],
  ["makhana", "nuts about you fox nuts phool makhana 200 g"],

  // BigBasket/fresho fresh produce and raw animal products.
  ["apple", "fresho apple shimla small 500 g"],
  ["banana", "fresho banana robusta small 1 kg"],
  ["bottle-gourd", "fresho bottle gourd 1 pc"],
  ["broccoli", "fresho broccoli 1 pc"],
  ["capsicum", "fresho capsicum green 250 g"],
  ["carrot", "fresho carrot orange 500 g"],
  ["chicken-liver-raw", "fresho chicken liver 900 g"],
  ["chicken-thigh-boneless-raw", "fresho chicken thigh boneless without skin 250 g"],
  ["coconut-fresh", "fresho coconut medium 1 pc"],
  ["coriander-leaves", "fresho coriander leaves without roots 100 g"],
  ["cucumber", "fresho english cucumber 250 g"],
  ["lettuce", "fresho green lettuce approx 70 100 g"],
  ["green-beans", "fresho haricot beans 250 g"],
  ["okra", "fresho ladies fingers 500 g"],
  ["lemongrass", "fresho lemon grass 100 g"],
  ["orange", "fresho mini orange imported 500 g"],
  ["mushroom-button", "fresho mushroom button 1 pack"],
  ["pumpkin", "fresho pumpkin disco 1 pc"],
  ["red-capsicum", "fresho red capsicum 350 g"],
  ["sweet-corn", "fresho sweet corn 2 pcs"],
  ["sweet-potato-raw", "fresho sweet potato 500 g"],
  ["guava", "fresho thai guava pink centre 1 pc"],
  ["watermelon", "fresho watermelon medium 1 pc"],
  ["banana", "fresho yelakki banana 250 g"],

  // Instamart fresh/raw items.
  ["mango", "banganapalli safeda mango mavina hannu"],
  ["beetroot", "beetroot"],
  ["brinjal", "bharta purple brinjal badanekaayi"],
  ["pumpkin", "bhoomi farms organic yellow pumpkin portion"],
  ["bottle-gourd", "bottle gourd sorekaayi"],
  ["carrot", "carrot"],
  ["coriander-leaves", "coriander leaves kottambari soppu"],
  ["ginger", "ginger shunti"],
  ["cucumber", "green cucumber hasiru soutekaayi"],
  ["lettuce", "green lettuce"],
  ["mango", "gujarat kesar mango mavina hannu"],
  ["avocado", "imported avocado tanzania"],
  ["blueberries", "imported blueberry from peru"],
  ["papaya", "lady red papaya kappalanga omakka"],
  ["mint-leaves", "mint leaves pudina"],
  ["chicken-liver-raw", "nandus chicken liver"],
  ["broccoli", "nectr broccoli"],
  ["broccoli", "nectr broccoli chemical free"],
  ["lettuce", "nectr green lettuce"],
  ["onion", "onion value pack eerulli"],
  ["papaya", "papaya semi ripe papaya"],
  ["potato", "potato aloo gadde"],
  ["guava", "premium white guava seebe hannu"],
  ["pumpkin", "pumpkin portion cut by urban harvest"],
  ["red-chilli-dried", "supreme harvest chilli whole with stem"],
  ["sweet-potato-raw", "sweet potato sihi genasu"],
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

function normalizedRetailerTitle(value: string) {
  return normalized(value).replace(/(\d+)\s+(g|ml|l)\b/g, "$1$2");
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
  const value = normalizedRetailerTitle(name);
  // Apply the same unit-spacing normalization to the evidence title and the incoming
  // merchant title. “1 L” versus “1L” is formatting; a different flavour never is.
  const exactMatch = exactCardIqMatches.find(([, retailerTitle]) => value === normalizedRetailerTitle(retailerTitle));
  if (exactMatch) return { matchedFoodId: exactMatch[0], matchKind: "Exact product" };
  const referenceMatch = referenceCardIqMatches.find(([, retailerTitle]) => value === normalizedRetailerTitle(retailerTitle));
  if (referenceMatch) return { matchedFoodId: referenceMatch[0], matchKind: "Reference ingredient" };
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
