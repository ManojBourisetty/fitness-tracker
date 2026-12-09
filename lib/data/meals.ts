import type { MealItem, MealSlot } from "@/lib/types";

export type Meal = {
  id: string;
  name: string;
  items: MealItem[];
  prep: string[];
  substitutions?: string[];
};

export const BREAKFAST: Meal = {
  id: "overnight-oats",
  name: "Overnight oats",
  items: [
    { foodId: "oats", grams: 40 }, // ½ cup
    { foodId: "skim-milk", grams: 184 }, // ¾ cup
    { foodId: "greek-yogurt", grams: 113 }, // ½ cup
    { foodId: "berries", grams: 74 }, // ½ cup
    { foodId: "cinnamon", grams: 1.3 }, // ½ tsp
    { foodId: "vanilla", grams: 2.1 }, // ½ tsp
  ],
  prep: [
    "In a jar, mix ½ cup oats, ¾ cup skim milk and ½ cup Greek yogurt.",
    "Stir in ½ tsp cinnamon and ½ tsp vanilla.",
    "Top with ½ cup berries (fresh or frozen — no added sugar).",
    "Cover and refrigerate overnight (at least 4 hours). Eat cold or warm for 60–90 seconds.",
  ],
  substitutions: ["Alcohol-free vanilla flavoring instead of extract", "Frozen unsweetened berries are fine", "Unsweetened soy milk instead of skim milk"],
};

const m = (id: string, name: string, items: [string, number][], prep: string[], substitutions?: string[]): Meal => ({
  id,
  name,
  items: items.map(([foodId, grams]) => ({ foodId, grams })),
  prep,
  substitutions,
});

/** Extra breakfasts that personalized plans rotate with the oats. */
export const EGG_BREAKFAST: Meal = m(
  "egg-bhurji-roti",
  "Masala egg bhurji with roti",
  [["egg", 100], ["veg", 100], ["roti", 40], ["oil", 4]],
  ["Whisk 2 eggs with a pinch of turmeric, chili and salt.", "Soften chopped onion, tomato and peppers in 1 tsp oil, add the eggs and stir until just set.", "Serve with 1 roti."],
  ["Tofu scramble for eggs", "Jowar roti for wheat roti"]
);
export const CHILLA_BREAKFAST: Meal = m(
  "moong-chilla",
  "Moong dal chilla with curd",
  [["moong-dal", 50], ["veg", 75], ["curd", 100], ["oil", 4]],
  ["Soak ¼ cup moong dal 4+ hours (or overnight), blend with ginger, chili, salt and a little water into a pourable batter.", "Stir in chopped onion, tomato and coriander; spread thin on a hot pan brushed with 1 tsp oil.", "Cook 2 min per side; serve with curd."],
  ["Plant yogurt for curd"]
);

export const meals: Record<string, Meal> = {
  "chicken-curry-rice": m(
    "chicken-curry-rice",
    "Chicken curry with rice & vegetables",
    [["chicken", 170], ["curry-base", 100], ["rice", 180], ["veg", 150], ["oil", 7]],
    ["Warm 1½ tsp oil, add prepped curry base and spices (cumin, turmeric, garam masala).", "Add diced cooked chicken and simmer 5 min.", "Serve over measured rice with steamed vegetables."],
    ["Tofu or soya chunks for chicken", "Quinoa or brown rice for rice"]
  ),
  "tofu-stirfry-quinoa": m(
    "tofu-stirfry-quinoa",
    "Tofu & vegetable stir-fry with quinoa",
    [["tofu", 200], ["veg", 200], ["quinoa", 185], ["oil", 7]],
    ["Press tofu 10 min, cube.", "Sear in 1½ tsp oil until golden, add vegetables, garlic, ginger and low-sodium soy sauce.", "Serve over quinoa."],
    ["Chicken for tofu", "Rice for quinoa"]
  ),
  "soya-pulao-raita": m(
    "soya-pulao-raita",
    "Soya chunk pulao with raita",
    [["soya", 50], ["rice", 180], ["veg", 100], ["oil", 7], ["curd", 150], ["salad", 50]],
    ["Soak soya chunks in hot water 10 min, squeeze dry.", "Sauté whole spices in 1½ tsp oil, add soya and vegetables, then cooked rice; toss 3–4 min.", "Mix curd with grated cucumber, cumin and salt for raita."],
    ["Chicken or paneer for soya", "Quinoa for rice"]
  ),
  "chicken-dal-roti": m(
    "chicken-dal-roti",
    "Chicken, dal & roti",
    [["chicken", 120], ["lentils", 150], ["roti", 80], ["salad", 100], ["oil", 7]],
    ["Reheat batch-cooked dal; temper with ½ tsp oil, cumin and garlic.", "Pan-sear or reheat chicken with ½ tsp oil and spices.", "Serve with 2 roti and salad."],
    ["Tofu for chicken", "Rice (150 g) for 2 roti"]
  ),
  "paneer-bhurji-roti": m(
    "paneer-bhurji-roti",
    "Low-fat paneer bhurji with roti",
    [["paneer", 100], ["curry-base", 75], ["veg", 120], ["roti", 80], ["oil", 7]],
    ["Crumble paneer.", "Cook curry base and chopped peppers/spinach in 1½ tsp oil, add paneer, turmeric and chili; cook 3 min.", "Serve with 2 roti."],
    ["Tofu (scrambled) for paneer", "Quinoa for roti"]
  ),
  "chicken-quinoa-bowl": m(
    "chicken-quinoa-bowl",
    "Grilled chicken quinoa bowl",
    [["chicken", 150], ["quinoa", 185], ["veg", 150], ["curd", 100], ["oil", 7]],
    ["Grill or bake chicken (1½ tsp oil, lemon, spices).", "Layer quinoa, roasted vegetables and sliced chicken.", "Dressing: curd + lemon + mint + salt."],
    ["Tofu for chicken", "Rice for quinoa"]
  ),
  "rajma-rice": m(
    "rajma-rice",
    "Rajma (kidney beans) with rice & curd",
    [["kidney-beans", 200], ["curry-base", 100], ["rice", 150], ["salad", 100], ["curd", 150], ["oil", 7]],
    ["Simmer cooked beans in curry base with 1½ tsp oil and rajma masala for 10 min.", "Serve with measured rice, salad and curd."],
    ["Chickpeas for kidney beans", "Quinoa for rice"]
  ),
  "tofu-tikka-roti": m(
    "tofu-tikka-roti",
    "Tofu tikka with vegetables & roti",
    [["tofu", 250], ["curd", 60], ["veg", 150], ["roti", 80], ["oil", 7]],
    ["Marinate tofu cubes in curd, tikka spices and lemon (30 min+).", "Bake or air-fry at 425°F/220°C for 15–20 min with peppers and onions (brush 1½ tsp oil).", "Serve with 2 roti."],
    ["Chicken or paneer for tofu"]
  ),
  "chicken-lentil-soup": m(
    "chicken-lentil-soup",
    "Chicken & lentil soup with roti",
    [["chicken", 120], ["lentils", 150], ["veg", 150], ["roti", 80], ["oil", 7]],
    ["Sauté onion, garlic and carrots in 1½ tsp oil.", "Add cooked lentils, shredded chicken, vegetables, stock (low-sodium) and spices; simmer 10 min.", "Serve with 2 roti."],
    ["Tofu for chicken", "Quinoa for roti"]
  ),
  "soya-curry-quinoa": m(
    "soya-curry-quinoa",
    "Soya chunk curry with quinoa",
    [["soya", 50], ["curry-base", 125], ["veg", 100], ["quinoa", 185], ["oil", 7]],
    ["Soak soya chunks in hot water 10 min, squeeze dry.", "Simmer in curry base with 1½ tsp oil and spices for 10 min.", "Serve over quinoa with vegetables."],
    ["Chicken for soya", "Rice for quinoa"]
  ),
  "chickpea-quinoa-salad": m(
    "chickpea-quinoa-salad",
    "Chickpea & quinoa salad bowl",
    [["chickpeas", 150], ["quinoa", 150], ["salad", 150], ["greek-yogurt", 170], ["oil", 7]],
    ["Toss chickpeas, quinoa and chopped salad vegetables.", "Dress with 1½ tsp olive oil, lemon, salt, pepper and chaat masala.", "Serve with seasoned Greek yogurt on the side."],
    ["Kidney beans for chickpeas", "Add 100 g chicken for more protein"]
  ),
  "chicken-tikka-rice": m(
    "chicken-tikka-rice",
    "Chicken tikka with rice & vegetables",
    [["chicken", 150], ["curd", 50], ["rice", 150], ["veg", 150], ["oil", 7]],
    ["Marinate chicken in curd and tikka spices (overnight is best).", "Bake at 425°F/220°C for 18–22 min, until 165°F/74°C inside.", "Serve with measured rice and vegetables."],
    ["Tofu or paneer for chicken", "Quinoa for rice"]
  ),
  "dal-rice-veg": m(
    "dal-rice-veg",
    "Dal, rice, vegetables & curd",
    [["lentils", 200], ["tofu", 100], ["rice", 150], ["veg", 150], ["curd", 150], ["oil", 7]],
    ["Reheat dal; temper with 1½ tsp oil, cumin, mustard seeds and garlic. Pan-sear tofu cubes in the same pan.", "Serve with measured rice, a vegetable side and curd."],
    ["Quinoa for rice", "Paneer for tofu"]
  ),
  "paneer-veg-curry-roti": m(
    "paneer-veg-curry-roti",
    "Paneer & vegetable curry with roti",
    [["paneer", 125], ["curry-base", 125], ["veg", 150], ["roti", 80], ["oil", 7]],
    ["Cook curry base with 1½ tsp oil and spices.", "Add vegetables, cook until tender, then paneer cubes for 3 min.", "Serve with 2 roti."],
    ["Tofu for paneer", "Rice for roti"]
  ),

  // Snacks
  "snack-apple-curd": m("snack-apple-curd", "Apple + cinnamon curd", [["apple", 182], ["curd", 150], ["cinnamon", 1]], ["Slice apple, dust curd with cinnamon."]),
  "snack-raita-almonds": m("snack-raita-almonds", "Cucumber raita + 10 almonds", [["curd", 200], ["salad", 100], ["almonds", 12]], ["Mix curd with grated cucumber, roasted cumin and salt."]),
  "snack-orange-soya": m("snack-orange-soya", "Orange + roasted soya chunks + 10 almonds", [["orange", 140], ["soya", 25], ["almonds", 12]], ["Soak soya chunks, squeeze, dry-roast in a pan or air-fryer with spices (no oil) until crisp."]),
  "snack-yogurt-berries": m("snack-yogurt-berries", "Greek yogurt + berries + 10 almonds", [["greek-yogurt", 170], ["berries", 75], ["almonds", 12]], ["Top yogurt with berries. No honey or sugar."]),
  "snack-chickpea-chaat": m("snack-chickpea-chaat", "Chickpea chaat + 10 almonds", [["chickpeas", 100], ["salad", 100], ["almonds", 12]], ["Mix chickpeas with chopped onion, tomato, cucumber, lemon and chaat masala."]),
  "snack-carrot-curd": m("snack-carrot-curd", "Carrot sticks + curd dip + 10 almonds", [["carrot", 120], ["curd", 150], ["almonds", 12]], ["Season curd with garlic, salt and herbs as a dip."]),
};

/** Index = JS getDay() (0 = Sunday). */
export const mealRotation: { lunch: string; dinner: string; snack1: string; snack2: string }[] = [
  { lunch: "dal-rice-veg", dinner: "paneer-veg-curry-roti", snack1: "snack-yogurt-berries", snack2: "snack-carrot-curd" }, // Sun
  { lunch: "chicken-curry-rice", dinner: "tofu-stirfry-quinoa", snack1: "snack-apple-curd", snack2: "snack-orange-soya" }, // Mon
  { lunch: "soya-pulao-raita", dinner: "chicken-dal-roti", snack1: "snack-yogurt-berries", snack2: "snack-carrot-curd" }, // Tue
  { lunch: "paneer-bhurji-roti", dinner: "chicken-quinoa-bowl", snack1: "snack-chickpea-chaat", snack2: "snack-raita-almonds" }, // Wed
  { lunch: "rajma-rice", dinner: "tofu-tikka-roti", snack1: "snack-apple-curd", snack2: "snack-orange-soya" }, // Thu
  { lunch: "chicken-lentil-soup", dinner: "soya-curry-quinoa", snack1: "snack-yogurt-berries", snack2: "snack-raita-almonds" }, // Fri
  { lunch: "chickpea-quinoa-salad", dinner: "chicken-tikka-rice", snack1: "snack-apple-curd", snack2: "snack-carrot-curd" }, // Sat
];

export const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  snack1: "Snack 1",
  dinner: "Dinner",
  snack2: "Snack 2",
};

export const SLOTS: MealSlot[] = ["breakfast", "lunch", "snack1", "dinner", "snack2"];

export const prepTasks: { id: string; day: string; task: string }[] = [
  { id: "plan", day: "Sunday", task: "Check this week's grocery list and shop." },
  { id: "chicken-1", day: "Sunday", task: "Marinate and bake chicken for Mon–Wed (≈420 g cooked). Cool, portion, refrigerate (eat within 3–4 days)." },
  { id: "grains-1", day: "Sunday", task: "Cook a batch of rice and quinoa for Mon–Wed; portion into containers by weight." },
  { id: "dal", day: "Sunday", task: "Cook dal (lentils) for Tue and Fri; freeze half." },
  { id: "base", day: "Sunday", task: "Make a big batch of onion-tomato curry base (no oil); refrigerate 4 days or freeze in portions." },
  { id: "veg-1", day: "Sunday", task: "Wash and chop vegetables and salad for 3 days." },
  { id: "snacks", day: "Sunday", task: "Portion almonds (10 per bag) and roast soya chunks for snacks." },
  { id: "chicken-2", day: "Wednesday", task: "Bake chicken for Fri–Sat; marinate Saturday's tikka." },
  { id: "grains-2", day: "Wednesday", task: "Cook second batch of rice and quinoa for Thu–Sat." },
  { id: "beans", day: "Wednesday", task: "Soak and cook (or rinse canned) kidney beans for Thu and chickpeas for Wed/Sat." },
  { id: "veg-2", day: "Wednesday", task: "Chop vegetables for Thu–Sat." },
  { id: "oats", day: "Every night", task: "Make tomorrow's overnight oats jar." },
];

export const substitutionGuide: { from: string; options: string }[] = [
  { from: "150 g cooked chicken (~46 g protein)", options: "200 g firm tofu + 50 g extra lentils, or 50 g dry soya chunks + 50 g tofu, or 120 g low-fat paneer (higher fat — check label)" },
  { from: "1 cup cooked rice", options: "1 cup cooked quinoa, 1 cup brown rice, or 1½ whole-wheat roti" },
  { from: "2 whole-wheat roti", options: "1 cup cooked rice or quinoa" },
  { from: "Lentils / dal", options: "Equal cooked weight of chickpeas, kidney beans or other beans" },
  { from: "Nonfat curd", options: "Nonfat plain Greek yogurt (more protein)" },
  { from: "Mixed vegetables", options: "Any non-starchy vegetable: spinach, broccoli, cauliflower, beans, peppers, okra, zucchini" },
];

export const nutritionPrinciples = [
  "No alcohol (it can raise triglycerides).",
  "Low added sugar: no sugary drinks, juices, sweets or sweetened yogurt. Whole fruit is fine in the planned portions.",
  "Measure cooking oil with a teaspoon (1 tsp per meal in this plan). Avoid deep-fried foods and ghee-heavy dishes.",
  "Choose whole grains and legumes; keep rice/roti to the measured portions.",
  "Fill half the plate with vegetables.",
  "Targets are starting estimates — adjust them after your medical review.",
];
