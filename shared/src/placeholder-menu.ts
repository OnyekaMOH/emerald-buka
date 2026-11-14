// ╔══════════════════════════════════════════════════════════════════════╗
// ║ TODO(REAL-CONTENT): every name, price and description below is FAKE.  ║
// ║ Replace with the restaurant's real menu before deployment.            ║
// ║ Also verify the spicy / vegetarian flags: customers rely on them.     ║
// ╚══════════════════════════════════════════════════════════════════════╝

export interface PlaceholderCategory {
  slug: string;
  name: string;
  sortOrder: number;
}

export interface PlaceholderMeal {
  slug: string;
  name: string;
  categorySlug: string;
  price: number; // naira
  description: string;
  isSpicy: boolean;
  isVegetarian: boolean;
}

export const PLACEHOLDER_CATEGORIES: PlaceholderCategory[] = [
  { slug: 'rice-dishes', name: 'Rice Dishes', sortOrder: 1 },
  { slug: 'soups-swallows', name: 'Soups & Swallows', sortOrder: 2 },
  { slug: 'grills-proteins', name: 'Grills & Proteins', sortOrder: 3 },
  { slug: 'snacks-sides', name: 'Snacks & Sides', sortOrder: 4 },
  { slug: 'drinks', name: 'Drinks', sortOrder: 5 },
];

// Small helper so each meal is one readable line. The slug is made from the name.
const meal = (
  categorySlug: string,
  name: string,
  price: number,
  description: string,
  flags: { spicy?: boolean; veg?: boolean } = {},
): PlaceholderMeal => ({
  slug: name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, ''),
  name,
  categorySlug,
  price,
  description,
  isSpicy: flags.spicy ?? false,
  isVegetarian: flags.veg ?? false,
});

export const PLACEHOLDER_MEALS: PlaceholderMeal[] = [
  // Rice Dishes
  meal('rice-dishes', 'Jollof Rice', 2500, 'Placeholder: smoky party-style tomato rice.', {
    spicy: true,
  }),
  meal('rice-dishes', 'Fried Rice', 2500, 'Placeholder: rice stir-fried with mixed vegetables.'),
  meal('rice-dishes', 'Coconut Rice', 2800, 'Placeholder: fragrant rice cooked in coconut milk.'),
  meal(
    'rice-dishes',
    'Ofada Rice & Sauce',
    3200,
    'Placeholder: local rice with spicy pepper sauce.',
    { spicy: true },
  ),
  // Soups & Swallows
  meal(
    'soups-swallows',
    'Egusi Soup & Pounded Yam',
    3500,
    'Placeholder: melon-seed soup with pounded yam.',
  ),
  meal('soups-swallows', 'Okra Soup & Eba', 3000, 'Placeholder: okra soup served with eba.'),
  meal('soups-swallows', 'Ogbono Soup & Fufu', 3200, 'Placeholder: draw soup served with fufu.'),
  meal('soups-swallows', 'Afang Soup & Semo', 3500, 'Placeholder: leafy soup served with semo.'),
  // Grills & Proteins
  meal('grills-proteins', 'Grilled Chicken', 3500, 'Placeholder: flame-grilled chicken quarter.'),
  meal('grills-proteins', 'Suya', 2500, 'Placeholder: spiced skewered beef with onions.', {
    spicy: true,
  }),
  meal('grills-proteins', 'Peppered Turkey', 4000, 'Placeholder: turkey tossed in pepper sauce.', {
    spicy: true,
  }),
  meal(
    'grills-proteins',
    'Asun (Spicy Goat Meat)',
    3500,
    'Placeholder: smoky peppered goat meat.',
    { spicy: true },
  ),
  // Snacks & Sides
  meal('snacks-sides', 'Moi Moi', 800, 'Placeholder: steamed bean pudding.', { veg: true }),
  meal('snacks-sides', 'Fried Plantain (Dodo)', 700, 'Placeholder: sweet fried plantain slices.', {
    veg: true,
  }),
  meal('snacks-sides', 'Puff-Puff', 600, 'Placeholder: soft, sweet fried dough balls.', {
    veg: true,
  }),
  meal('snacks-sides', 'Meat Pie', 900, 'Placeholder: flaky pastry with minced meat filling.'),
  // Drinks
  meal('drinks', 'Chapman', 1200, 'Placeholder: fruity non-alcoholic cocktail.', { veg: true }),
  meal('drinks', 'Zobo', 800, 'Placeholder: chilled hibiscus drink.', { veg: true }),
  meal('drinks', 'Fresh Fruit Smoothie', 1500, 'Placeholder: blended seasonal fruit.', {
    veg: true,
  }),
  meal('drinks', 'Bottled Water', 300, 'Placeholder: 75cl bottled water.', { veg: true }),
];

// Add-ons are attached per CATEGORY here to keep the file short. Every meal in the category gets them.
export const ADDON_TEMPLATES: Record<string, { name: string; price: number }[]> = {
  'rice-dishes': [
    { name: 'Extra chicken', price: 1500 },
    { name: 'Fried plantain', price: 500 },
    { name: 'Coleslaw', price: 400 },
  ],
  'soups-swallows': [
    { name: 'Extra meat', price: 1000 },
    { name: 'Extra fish', price: 1000 },
    { name: 'Extra swallow', price: 500 },
  ],
  'grills-proteins': [
    { name: 'Extra pepper sauce', price: 300 },
    { name: 'Add chips', price: 800 },
  ],
  'snacks-sides': [{ name: 'Dip sauce', price: 200 }],
  drinks: [
    { name: 'Extra ice', price: 0 },
    { name: 'Large size', price: 500 },
  ],
};

// Placeholder images live in client/public/images/meals/. The file does not need to exist yet;
// the UI will show a styled fallback when it is missing (we build that in Phase 4).
export const placeholderImageUrl = (slug: string): string =>
  `/images/meals/PLACEHOLDER-${slug}.jpg`;

/**
 * Sample meals that DO have a picture in client/public/images/meals/ (key = the meal slug).
 * REPLACE: add a line here when you add a picture for another sample meal, so re-running the seed
 * keeps it. Pictures added through Admin, Menu, Edit are stored in the database, not here.
 */
export const SEED_MEAL_IMAGES: Readonly<Record<string, string>> = {
  'jollof-rice': '/images/meals/jollof-rice.svg',
  'fried-rice': '/images/meals/fried-rice.svg',
};

/** The picture path the seed stores for a sample meal: the real picture if there is one */
export const seedImageUrl = (slug: string): string =>
  SEED_MEAL_IMAGES[slug] ?? placeholderImageUrl(slug);
