import { USE_REAL_API } from '../api/api-mode';

/**
 * The one rule for "no photo yet" (decision D236).
 * The database seed stores a stand-in path such as /images/meals/PLACEHOLDER-jollof-rice.jpg for
 * every meal. That file does not exist, so the screens treat it exactly like an empty path and
 * show the "Photo coming soon" tile, without asking the browser to fetch a missing file.
 */
export function toDisplayImageUrl(imageUrl: string): string {
  return imageUrl.includes('/PLACEHOLDER-') ? '' : imageUrl;
}

/** Shown to developers only (npm run dev), under a missing photo: where to add it */
export function mealPhotoHint(slug: string): string {
  return USE_REAL_API
    ? 'Add a photo: Admin, Menu, Edit this meal, Photo'
    : `mocks/images.ts: add MEAL_IMAGES['${slug}']`;
}
