// REPLACE: set to a real image (for example '/images/hero.jpg' placed in client/public/images/)
export const HERO_IMAGE: string | null = null;

/**
 * REPLACE: meal photos, one per meal. The key is the meal "slug".
 * 1) Put the photo in client/public/images/meals/  (for example jollof-rice.jpg)
 * 2) Add a line below, for example:
 *      'jollof-rice': '/images/meals/jollof-rice.jpg',
 * Meals without a line here show a dashed "Image placeholder" box that names the exact key to add.
 */
export const MEAL_IMAGES: Record<string, string | undefined> = {
  // 'jollof-rice': '/images/meals/jollof-rice.jpg',
};
