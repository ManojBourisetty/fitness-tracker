/**
 * Per-100 g nutrition ESTIMATES based on typical USDA FoodData Central
 * (fdc.nal.usda.gov) values for the generic food. Brands differ — especially
 * low-fat paneer, soya chunks and roti — so check your package labels.
 * The UI always labels these as estimates.
 */
export type Food = {
  id: string;
  name: string;
  category: "Protein" | "Grains & carbs" | "Dairy" | "Legumes" | "Produce" | "Pantry";
  per100: { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
  /** Household unit for display, e.g. 1 cup cooked = 158 g. */
  unit: { name: string; grams: number };
  state?: "cooked" | "dry" | "raw";
  /** For the grocery list: cooked weight ÷ factor ≈ dry weight to buy. */
  dryFactor?: number;
  varianceNote?: string;
};

export const foods: Food[] = [
  { id: "oats", name: "Rolled oats", category: "Grains & carbs", per100: { kcal: 379, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1 }, unit: { name: "cup", grams: 80 }, state: "dry" },
  { id: "skim-milk", name: "Skim milk", category: "Dairy", per100: { kcal: 34, protein: 3.4, carbs: 5.0, fat: 0.1, fiber: 0 }, unit: { name: "cup", grams: 245 } },
  { id: "greek-yogurt", name: "Nonfat Greek yogurt, plain", category: "Dairy", per100: { kcal: 59, protein: 10.3, carbs: 3.6, fat: 0.4, fiber: 0 }, unit: { name: "cup", grams: 227 } },
  { id: "berries", name: "Mixed berries", category: "Produce", per100: { kcal: 45, protein: 0.7, carbs: 11, fat: 0.3, fiber: 2.2 }, unit: { name: "cup", grams: 148 } },
  { id: "cinnamon", name: "Ground cinnamon", category: "Pantry", per100: { kcal: 247, protein: 4, carbs: 81, fat: 1.2, fiber: 53 }, unit: { name: "tsp", grams: 2.6 } },
  { id: "vanilla", name: "Vanilla extract", category: "Pantry", per100: { kcal: 288, protein: 0.1, carbs: 12.7, fat: 0.1, fiber: 0 }, unit: { name: "tsp", grams: 4.2 } },
  { id: "chicken", name: "Chicken breast, skinless (cooked weight)", category: "Protein", per100: { kcal: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 }, unit: { name: "oz", grams: 28.35 }, state: "cooked", dryFactor: 0.75 },
  { id: "soya", name: "Soya chunks (dry weight)", category: "Protein", per100: { kcal: 345, protein: 52, carbs: 33, fat: 0.5, fiber: 13 }, unit: { name: "cup dry", grams: 45 }, state: "dry", varianceNote: "Brands vary; check the label." },
  { id: "tofu", name: "Firm tofu", category: "Protein", per100: { kcal: 144, protein: 17.3, carbs: 2.8, fat: 8.7, fiber: 2.3 }, unit: { name: "cup", grams: 252 } },
  { id: "paneer", name: "Low-fat paneer", category: "Protein", per100: { kcal: 200, protein: 20, carbs: 5, fat: 11, fiber: 0 }, unit: { name: "oz", grams: 28.35 }, varianceNote: "Fat content of 'low-fat' paneer varies a lot by brand — use your label." },
  { id: "rice", name: "Basmati rice (cooked)", category: "Grains & carbs", per100: { kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4 }, unit: { name: "cup", grams: 158 }, state: "cooked", dryFactor: 3 },
  { id: "brown-rice", name: "Brown rice (cooked)", category: "Grains & carbs", per100: { kcal: 123, protein: 2.7, carbs: 25.6, fat: 1.0, fiber: 1.6 }, unit: { name: "cup", grams: 195 }, state: "cooked", dryFactor: 2.6 },
  { id: "quinoa", name: "Quinoa (cooked)", category: "Grains & carbs", per100: { kcal: 120, protein: 4.4, carbs: 21.3, fat: 1.9, fiber: 2.8 }, unit: { name: "cup", grams: 185 }, state: "cooked", dryFactor: 2.7 },
  { id: "roti", name: "Whole-wheat roti (no ghee)", category: "Grains & carbs", per100: { kcal: 270, protein: 9.6, carbs: 50, fat: 3.7, fiber: 7.7 }, unit: { name: "roti (6-in)", grams: 40 }, varianceNote: "Estimate for a dry-cooked roti; ghee/oil adds ~40 kcal per tsp." },
  { id: "curd", name: "Nonfat curd / plain yogurt", category: "Dairy", per100: { kcal: 56, protein: 5.7, carbs: 7.7, fat: 0.2, fiber: 0 }, unit: { name: "cup", grams: 245 } },
  { id: "lentils", name: "Lentils / dal (cooked)", category: "Legumes", per100: { kcal: 116, protein: 9.0, carbs: 20.1, fat: 0.4, fiber: 7.9 }, unit: { name: "cup", grams: 198 }, state: "cooked", dryFactor: 2.5 },
  { id: "chickpeas", name: "Chickpeas (cooked)", category: "Legumes", per100: { kcal: 164, protein: 8.9, carbs: 27.4, fat: 2.6, fiber: 7.6 }, unit: { name: "cup", grams: 164 }, state: "cooked", dryFactor: 2.2 },
  { id: "kidney-beans", name: "Kidney beans / rajma (cooked)", category: "Legumes", per100: { kcal: 127, protein: 8.7, carbs: 22.8, fat: 0.5, fiber: 6.4 }, unit: { name: "cup", grams: 177 }, state: "cooked", dryFactor: 2.4 },
  { id: "veg", name: "Mixed non-starchy vegetables", category: "Produce", per100: { kcal: 35, protein: 2.4, carbs: 6.5, fat: 0.3, fiber: 3.0 }, unit: { name: "cup", grams: 150 } },
  { id: "salad", name: "Cucumber, tomato & onion salad", category: "Produce", per100: { kcal: 18, protein: 0.8, carbs: 3.9, fat: 0.2, fiber: 1.1 }, unit: { name: "cup", grams: 120 } },
  { id: "curry-base", name: "Onion-tomato curry base (no oil)", category: "Produce", per100: { kcal: 35, protein: 1.2, carbs: 7.5, fat: 0.2, fiber: 1.6 }, unit: { name: "cup", grams: 240 } },
  { id: "oil", name: "Cooking oil (canola/olive), measured", category: "Pantry", per100: { kcal: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 }, unit: { name: "tsp", grams: 4.5 } },
  { id: "apple", name: "Apple", category: "Produce", per100: { kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fiber: 2.4 }, unit: { name: "medium", grams: 182 } },
  { id: "orange", name: "Orange", category: "Produce", per100: { kcal: 47, protein: 0.9, carbs: 11.8, fat: 0.1, fiber: 2.4 }, unit: { name: "medium", grams: 140 } },
  { id: "carrot", name: "Carrot sticks", category: "Produce", per100: { kcal: 41, protein: 0.9, carbs: 9.6, fat: 0.2, fiber: 2.8 }, unit: { name: "medium", grams: 61 } },
  { id: "almonds", name: "Almonds", category: "Pantry", per100: { kcal: 579, protein: 21.2, carbs: 21.6, fat: 49.9, fiber: 12.5 }, unit: { name: "almonds (10)", grams: 12 } },

  // Used by personalized plans (diet type and foods to avoid).
  { id: "egg", name: "Whole egg", category: "Protein", per100: { kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5, fiber: 0 }, unit: { name: "large egg", grams: 50 } },
  { id: "fish", name: "White fish fillet, e.g. tilapia/cod (cooked weight)", category: "Protein", per100: { kcal: 128, protein: 26.2, carbs: 0, fat: 2.7, fiber: 0 }, unit: { name: "oz", grams: 28.35 }, state: "cooked", dryFactor: 0.8 },
  { id: "moong-dal", name: "Split moong dal (dry)", category: "Legumes", per100: { kcal: 347, protein: 24, carbs: 63, fat: 1.2, fiber: 16 }, unit: { name: "cup dry", grams: 207 }, state: "dry" },
  { id: "soy-milk", name: "Soy milk, unsweetened", category: "Dairy", per100: { kcal: 33, protein: 2.9, carbs: 1.7, fat: 1.6, fiber: 0.4 }, unit: { name: "cup", grams: 243 } },
  { id: "oat-milk", name: "Oat milk, unsweetened", category: "Dairy", per100: { kcal: 45, protein: 1, carbs: 7, fat: 1.5, fiber: 0.8 }, unit: { name: "cup", grams: 240 } },
  { id: "plant-yogurt", name: "Unsweetened plant yogurt (soy or pea)", category: "Dairy", per100: { kcal: 60, protein: 5, carbs: 4, fat: 2.7, fiber: 0.6 }, unit: { name: "cup", grams: 245 }, varianceNote: "Protein varies a lot between plant yogurts — pick one with 5 g+ per 100 g." },
  { id: "pumpkin-seeds", name: "Pumpkin seeds", category: "Pantry", per100: { kcal: 559, protein: 30.2, carbs: 10.7, fat: 49, fiber: 6 }, unit: { name: "tbsp", grams: 9 } },
  { id: "jowar-roti", name: "Jowar (sorghum) roti, gluten-free", category: "Grains & carbs", per100: { kcal: 280, protein: 8.6, carbs: 57, fat: 2.5, fiber: 6.5 }, unit: { name: "roti", grams: 45 } },
];

export const foodById: Record<string, Food> = Object.fromEntries(foods.map((f) => [f.id, f]));
